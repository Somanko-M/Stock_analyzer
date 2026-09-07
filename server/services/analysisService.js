import { stockFixtures } from '../data/marketFixtures.js';

const conditions = [
  { label: 'Price trend', state: 'Above recent averages', detail: 'Price is above its 20-day and 50-day averages, which can indicate an upward trend.' },
  { label: 'Momentum', state: 'Improving', detail: 'MACD is above its signal line. RSI is neutral, meaning it is not in an extreme zone.' },
  { label: 'Volatility', state: 'Within normal range', detail: 'Recent price swings are close to this stock’s usual level.' },
  { label: 'Volume', state: 'Above recent average', detail: 'More shares traded today than the 20-day average.' },
];

export function getIndicators(ticker) {
  if (!stockFixtures.some((stock) => stock.ticker === ticker)) return null;
  return { ticker, asOf: '2026-08-30T15:30:00+05:30', values: { sma20: 1458.2, sma50: 1424.8, ema20: 1463.7, rsi14: 57.4, macd: 11.8, macdSignal: 8.6, macdHistogram: 3.2, bollingerUpper: 1526.1, bollingerMiddle: 1458.2, bollingerLower: 1390.3, atr14: 27.4, vwap: 1478.3 }, conditions };
}

export function getAnalysis(ticker) {
  const stock = stockFixtures.find((item) => item.ticker === ticker);
  if (!stock) return null;
  // This is intentionally a mock response until the Python ML service arrives.
  return {
    ticker,
    asOfDate: '2026-08-30',
    setupQualityScore: stock.setupQualityBand === 'high' ? 74 : stock.setupQualityBand === 'medium' ? 58 : 36,
    setupQualityBand: stock.setupQualityBand,
    marketRegime: stock.condition === 'Range-bound' ? 'range_bound' : 'trending',
    riskLevel: stock.riskLevel,
    topFactors: ['MACD is above its signal line.', 'Price is above its 20-day and 50-day moving averages.', 'Volume is above its recent average.', 'Volatility remains within the normal range.'],
    historicalStats: { similarPeriods: 38, winRate: 57, averageReturn: 3.8, maximumDrawdown: -6.2, profitFactor: 1.34, averageHoldingPeriodDays: 12 },
    disclaimer: 'Analytical research information only. This is not investment advice.',
    source: 'mock-until-ml-integration',
  };
}
