// import http from 'node:http';
// import { config } from './config.js';
// import { MockMarketDataProvider, TwelveDataProvider, DbMarketDataProvider } from './services/marketDataProvider.js';
// import { getAnalysis, getIndicators } from './services/analysisService.js';

// const port = config.port;
// const provider =
//   config.marketDataProvider === 'twelve' ? new TwelveDataProvider(config.twelveDataApiKey) :
//   config.marketDataProvider === 'db' ? new DbMarketDataProvider() :
//   new MockMarketDataProvider();
// const watchlist = new Set(['RELIANCE', 'TCS', 'HDFCBANK']);
// const json = (response, status, body) => {
//   response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS' });
//   response.end(JSON.stringify(body));
// };
// const readBody = (request) => new Promise((resolve, reject) => { let body = ''; request.on('data', (chunk) => { body += chunk; }); request.on('end', () => { try { resolve(body ? JSON.parse(body) : {}); } catch { reject(new Error('Invalid JSON')); } }); });
// const notFound = (response) => json(response, 404, { error: 'Not found' });

// const server = http.createServer(async (request, response) => {
//   if (request.method === 'OPTIONS') return json(response, 204, {});
//   const url = new URL(request.url, `http://${request.headers.host}`);
//   const parts = url.pathname.split('/').filter(Boolean);
//   try {
//     if (request.method === 'GET' && url.pathname === '/health') return json(response, 200, { ok: true, marketDataProvider: config.marketDataProvider });
//     if (request.method === 'GET' && url.pathname === '/api/me') return json(response, 200, { id: 'prototype-user', name: 'Arjun Sharma', email: 'arjun@example.com', role: 'Researcher', preferences: { plainEnglishExplanations: true, researchAlerts: true, defaultView: 'dashboard' } });
//     if (request.method === 'GET' && url.pathname === '/api/stocks') return json(response, 200, { data: await provider.listStocks(), meta: { source: config.marketDataProvider, delayed: true } });
//     if (request.method === 'GET' && parts[0] === 'api' && parts[1] === 'stocks' && parts[3] === 'price-history') { const history = await provider.getPriceHistory(parts[2]); return history ? json(response, 200, history) : notFound(response); }
//     if (request.method === 'GET' && parts[0] === 'api' && parts[1] === 'stocks' && parts[3] === 'indicators') { const indicators = getIndicators(parts[2]); return indicators ? json(response, 200, indicators) : notFound(response); }
//     if (request.method === 'GET' && parts[0] === 'api' && parts[1] === 'stocks' && parts[3] === 'analysis') { const analysis = getAnalysis(parts[2]); return analysis ? json(response, 200, analysis) : notFound(response); }
//     if (request.method === 'GET' && url.pathname === '/api/watchlist') { const all = await provider.listStocks(); return json(response, 200, { tickers: [...watchlist], data: all.filter((stock) => watchlist.has(stock.ticker)) }); }
//     if (request.method === 'POST' && url.pathname === '/api/watchlist') { const { ticker } = await readBody(request); const all = await provider.listStocks(); if (!all.some((stock) => stock.ticker === ticker)) return json(response, 400, { error: 'Unknown ticker' }); watchlist.add(ticker); return json(response, 201, { tickers: [...watchlist] }); }
//     if (request.method === 'DELETE' && parts[0] === 'api' && parts[1] === 'watchlist' && parts[2]) { watchlist.delete(parts[2]); return json(response, 200, { tickers: [...watchlist] }); }
//     return notFound(response);
//   } catch (error) { return json(response, 500, { error: error.message || 'Internal server error' }); }
// });

// server.listen(port, () => console.log(`Market Lens API listening on http://127.0.0.1:${port}`));

import http from 'node:http';
import { config } from './config.js';
import { MockMarketDataProvider, TwelveDataProvider, DbMarketDataProvider } from './services/marketDataProvider.js';
import { getAnalysis } from './services/analysisService.js';

const db = config.marketDataProvider === 'mock' ? null : (await import('./db/index.js')).db;

const port = config.port;
const provider =
  config.marketDataProvider === 'twelve' ? new TwelveDataProvider(config.twelveDataApiKey) :
  config.marketDataProvider === 'db' ? new DbMarketDataProvider() :
  new MockMarketDataProvider();

const DEFAULT_USER_ID = 1;
const mockWatchlist = new Set(['RELIANCE', 'TCS', 'HDFCBANK']);

const json = (response, status, body) => {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS' });
  response.end(JSON.stringify(body));
};
const readBody = (request) => new Promise((resolve, reject) => { let body = ''; request.on('data', (chunk) => { body += chunk; }); request.on('end', () => { try { resolve(body ? JSON.parse(body) : {}); } catch { reject(new Error('Invalid JSON')); } }); });
const notFound = (response) => json(response, 404, { error: 'Not found' });

async function analyzeStock(ticker) {
  const baseline = getAnalysis(ticker);
  if (!baseline) return null;

  const history = await provider.getPriceHistory(ticker);
  if (!history) return null;
  if (history.candles.length < 150) {
    return jsonAnalysisFailure('Not enough daily price history for the ML model.', 422, { availableCandles: history.candles.length, requiredCandles: 150 });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.mlServiceTimeoutMs);
  try {
    const mlResponse = await fetch(`${config.mlServiceUrl}/v1/analysis`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        ticker,
        candles: history.candles.map(({ date, ...candle }) => ({ datetime: date, ...candle })),
      }),
    });
    const ml = await mlResponse.json();
    if (!mlResponse.ok) {
      const detail = typeof ml.detail === 'string' ? ml.detail : 'The ML service rejected the market history.';
      return jsonAnalysisFailure(detail, mlResponse.status === 422 ? 422 : 502, { mlStatus: mlResponse.status });
    }

    const probabilities = ml.historical_pattern?.probabilities || {};
    const topProbability = Math.max(0, ...Object.values(probabilities).map(Number).filter(Number.isFinite));
    const setupQualityBand = topProbability >= 0.6 ? 'high' : topProbability >= 0.4 ? 'medium' : 'low';
    return {
      ...baseline,
      ticker,
      asOfDate: ml.as_of,
      setupQualityScore: Math.round(topProbability * 100),
      setupQualityBand,
      marketRegime: ml.market_regime?.label || 'Unavailable',
      riskLevel: ml.market_regime?.label === 'High Volatility' ? 'high' : baseline.riskLevel,
      topFactors: (ml.model_drivers || []).map((driver) => `${driver.feature}: ${driver.interpretation}`),
      historicalStats: null,
      ml,
      dataSource: history.dataSource || 'market-data',
      source: ml.source,
    };
  } catch (error) {
    const reason = error.name === 'AbortError' ? 'The ML service timed out.' : 'The ML service is unavailable.';
    return jsonAnalysisFailure(reason, 503, { service: config.mlServiceUrl });
  } finally {
    clearTimeout(timeout);
  }
}

// An internal response envelope lets route handlers forward service failures
// without confusing them with analysis objects.
function jsonAnalysisFailure(error, status, details = {}) {
  return { failure: true, status, body: { error, ...details } };
}

function getWatchlistTickers() {
  if (!db) return [...mockWatchlist];
  const rows = db.prepare('SELECT stock_ticker FROM watchlist_items WHERE user_id = ?').all(DEFAULT_USER_ID);
  return rows.map((row) => row.stock_ticker);
}

const server = http.createServer(async (request, response) => {
  if (request.method === 'OPTIONS') return json(response, 204, {});
  const url = new URL(request.url, `http://${request.headers.host}`);
  const parts = url.pathname.split('/').filter(Boolean);
  try {
    if (request.method === 'GET' && url.pathname === '/health') return json(response, 200, { ok: true, marketDataProvider: config.marketDataProvider });
    if (request.method === 'GET' && url.pathname === '/api/me') return json(response, 200, { id: 'prototype-user', name: 'Arjun Sharma', email: 'arjun@example.com', role: 'Researcher', preferences: { plainEnglishExplanations: true, researchAlerts: true, defaultView: 'dashboard' } });
    if (request.method === 'GET' && url.pathname === '/api/stocks') return json(response, 200, { data: await provider.listStocks(), meta: { source: config.marketDataProvider, delayed: true } });
    if (request.method === 'GET' && parts[0] === 'api' && parts[1] === 'stocks' && parts[3] === 'price-history') { const history = await provider.getPriceHistory(parts[2]); return history ? json(response, 200, history) : notFound(response); }
    if (request.method === 'GET' && parts[0] === 'api' && parts[1] === 'stocks' && parts[3] === 'indicators') {
      const analysis = await analyzeStock(parts[2]);
      if (!analysis) return notFound(response);
      if (analysis.failure) return json(response, analysis.status, analysis.body);
      const readings = analysis.ml.indicator_summary || [];
      return json(response, 200, {
        ticker: analysis.ticker,
        asOf: analysis.asOfDate,
        values: Object.fromEntries(readings.map(({ indicator, value }) => [indicator, value])),
        conditions: readings.map(({ indicator, value, interpretation }) => ({ label: indicator, state: value, detail: interpretation })),
        source: analysis.source,
        dataSource: analysis.dataSource,
      });
    }
    if (request.method === 'GET' && parts[0] === 'api' && parts[1] === 'stocks' && parts[3] === 'analysis') {
      const analysis = await analyzeStock(parts[2]);
      if (!analysis) return notFound(response);
      if (analysis.failure) return json(response, analysis.status, analysis.body);
      return json(response, 200, analysis);
    }

    if (request.method === 'GET' && url.pathname === '/api/watchlist') {
      const tickers = getWatchlistTickers();
      const all = await provider.listStocks();
      return json(response, 200, { tickers, data: all.filter((stock) => tickers.includes(stock.ticker)) });
    }

    if (request.method === 'POST' && url.pathname === '/api/watchlist') {
      const { ticker } = await readBody(request);
      const all = await provider.listStocks();
      if (!all.some((stock) => stock.ticker === ticker)) return json(response, 400, { error: 'Unknown ticker' });
      if (db) {
        db.prepare('INSERT INTO watchlist_items (user_id, stock_ticker) VALUES (?, ?) ON CONFLICT(user_id, stock_ticker) DO NOTHING').run(DEFAULT_USER_ID, ticker);
      } else {
        mockWatchlist.add(ticker);
      }
      return json(response, 201, { tickers: getWatchlistTickers() });
    }

    if (request.method === 'DELETE' && parts[0] === 'api' && parts[1] === 'watchlist' && parts[2]) {
      if (db) db.prepare('DELETE FROM watchlist_items WHERE user_id = ? AND stock_ticker = ?').run(DEFAULT_USER_ID, parts[2]);
      else mockWatchlist.delete(parts[2]);
      return json(response, 200, { tickers: getWatchlistTickers() });
    }

    return notFound(response);
  } catch (error) { return json(response, 500, { error: error.message || 'Internal server error' }); }
});

server.listen(port, () => console.log(`Market Lens API listening on http://127.0.0.1:${port}`));
