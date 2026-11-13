import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const cache = new Map();
const CACHE_MS = 5 * 60 * 1000;

function mapAnalysis(ticker, ml, dataSource) {
  const probabilities = ml.historical_pattern?.probabilities || {};
  const topProbability = Math.max(0, ...Object.values(probabilities).map(Number).filter(Number.isFinite));
  return {
    ticker,
    asOfDate: ml.as_of,
    setupQualityScore: Math.round(topProbability * 100),
    setupQualityBand: topProbability >= 0.6 ? 'high' : topProbability >= 0.4 ? 'medium' : 'low',
    marketRegime: ml.market_regime?.label || 'Unavailable',
    riskLevel: ml.market_regime?.label === 'High Volatility' ? 'high' : 'medium',
    topFactors: (ml.model_drivers || []).map((driver) => `${driver.feature}: ${driver.interpretation}`),
    historicalStats: null,
    disclaimer: ml.disclaimer,
    source: ml.source || 'research-ml',
    dataSource,
    ml,
  };
}

export const mlAnalysisService = {
  async analyze(ticker, history) {
    const cacheKey = `${ticker}:${history.asOf}`;
    const cached = cache.get(cacheKey);
    if (cached && Date.now() - cached.createdAt < CACHE_MS) return cached.value;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), env.ML_SERVICE_TIMEOUT_MS);
    try {
      const response = await fetch(`${env.ML_SERVICE_URL}/v1/analysis`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: controller.signal,
        body: JSON.stringify({ ticker, candles: history.candles.map(({ date, ...candle }) => ({ datetime: date, ...candle })) }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new AppError(response.status === 422 ? 422 : 502, payload.detail || 'The ML service could not analyze this market history.', { code: 'ML_ANALYSIS_FAILED' });
      const value = mapAnalysis(ticker, payload, history.dataSource);
      cache.set(cacheKey, { createdAt: Date.now(), value });
      return value;
    } catch (error) {
      if (error instanceof AppError) throw error;
      const message = error.name === 'AbortError' ? 'The ML service timed out.' : 'The ML service is unavailable.';
      throw new AppError(503, message, { code: 'ML_SERVICE_UNAVAILABLE' });
    } finally { clearTimeout(timeout); }
  },
};
