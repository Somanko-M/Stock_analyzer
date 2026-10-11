import { stockFixtures } from '../data/marketFixtures.js';

const getDatabase = async () => (await import('../db/index.js')).db;

const TWELVE_DATA_BASE_URL = 'https://api.twelvedata.com';
const FIFTEEN_MINUTES = 15 * 60 * 1000;

const formatTicker = (ticker) => ticker.trim().toUpperCase();

function mapQuote(stock, quote) {
  const close = Number(quote.close);
  const percentChange = Number(quote.percent_change);
  if (!Number.isFinite(close) || !Number.isFinite(percentChange)) return stock;
  return { ...stock, price: close, changePercent: percentChange, asOf: quote.datetime || null, dataSource: 'twelve-data', delayed: true };
}

function makeDemoCandles(ticker, basePrice) {
  // Stable synthetic daily history so local development can exercise the full
  // ML path without presenting sample prices as live market data.
  const seed = [...ticker].reduce((total, char) => total + char.charCodeAt(0), 0);
  const candles = [];
  let close = basePrice * 0.82;
  const today = new Date('2026-10-09T00:00:00Z');
  for (let i = 0; candles.length < 320; i += 1) {
    const date = new Date(today);
    date.setUTCDate(date.getUTCDate() - i);
    if (date.getUTCDay() === 0 || date.getUTCDay() === 6) continue;
    const wave = 0.0003 + 0.014 * Math.sin((i + seed) * 0.15) + 0.003 * Math.cos((i + seed) * 0.047);
    const open = close;
    close = Math.max(1, close * (1 + wave));
    const spread = 0.004 + 0.002 * (1 + Math.sin(i * 0.31));
    candles.push({
      date: date.toISOString().slice(0, 10),
      open: Number(open.toFixed(2)),
      high: Number((Math.max(open, close) * (1 + spread)).toFixed(2)),
      low: Number((Math.min(open, close) * (1 - spread)).toFixed(2)),
      close: Number(close.toFixed(2)),
      volume: Math.round(750000 + (seed * 311) + 260000 * (1 + Math.sin(i * 0.19))),
    });
  }
  const ascending = candles.reverse();
  const scale = basePrice / ascending.at(-1).close;
  return ascending.map((candle) => ({
    ...candle,
    open: Number((candle.open * scale).toFixed(2)),
    high: Number((candle.high * scale).toFixed(2)),
    low: Number((candle.low * scale).toFixed(2)),
    close: Number((candle.close * scale).toFixed(2)),
  }));
}

/**
 * Temporary development provider. Replace this class with the licensed NSE
 * provider integration; route handlers and the frontend contract stay intact.
 */
export class MockMarketDataProvider {
  async listStocks() { return stockFixtures; }

  async getPriceHistory(ticker) {
    const stock = stockFixtures.find((item) => item.ticker === ticker);
    if (!stock) return null;
    return { ticker, interval: '1d', delayed: true, asOf: '2026-10-09', candles: makeDemoCandles(ticker, stock.price), dataSource: 'synthetic-demo' };
  }

  async getMarketStatus() {
    return { state: 'closed', delayed: true, asOf: '2026-08-30T15:30:00+05:30' };
  }
}

/**
 * Server-only Twelve Data client. The API key is loaded from .env.local and
 * deliberately never reaches a VITE_* variable or any browser request.
 */
export class TwelveDataProvider extends MockMarketDataProvider {
  constructor(apiKey) {
    super();
    if (!apiKey) throw new Error('TWELVE_DATA_API_KEY is required when MARKET_DATA_PROVIDER=twelve');
    this.apiKey = apiKey;
    this.quoteCache = new Map();
    this.historyCache = new Map();
  }

  async request(endpoint, params) {
    const url = new URL(`${TWELVE_DATA_BASE_URL}${endpoint}`);
    for (const [key, value] of Object.entries({ ...params, apikey: this.apiKey })) url.searchParams.set(key, value);
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Twelve Data returned HTTP ${response.status}`);
    const payload = await response.json();
    if (payload.status === 'error' || payload.code) throw new Error(payload.message || 'Twelve Data request failed');
    return payload;
  }

  async getQuote(ticker) {
    const normalizedTicker = formatTicker(ticker);
    const cached = this.quoteCache.get(normalizedTicker);
    if (cached && Date.now() - cached.createdAt < FIFTEEN_MINUTES) return cached.value;
    // Twelve Data's API exchange field uses the display code `NSE`; `XNSE` is
    // the MIC returned by its reference-data endpoint.
    const quote = await this.request('/quote', { symbol: normalizedTicker, exchange: 'NSE' });
    this.quoteCache.set(normalizedTicker, { createdAt: Date.now(), value: quote });
    return quote;
  }

  async listStocks() {
    // Six requests on a cold start stay below the free plan's 8 requests/minute
    // cap. When the approved universe grows, replace this with provider-supported
    // batch quotes plus a durable cache/queue.
    return Promise.all(stockFixtures.map(async (stock) => {
      try { return mapQuote(stock, await this.getQuote(stock.ticker)); }
      catch (error) { return { ...stock, dataSource: 'mock-fallback', dataWarning: error.message, delayed: true }; }
    }));
  }

  async getPriceHistory(ticker) {
    const normalizedTicker = formatTicker(ticker);
    const cached = this.historyCache.get(normalizedTicker);
    if (cached && Date.now() - cached.createdAt < FIFTEEN_MINUTES) return cached.value;
    try {
      const payload = await this.request('/time_series', { symbol: normalizedTicker, exchange: 'NSE', interval: '1day', outputsize: '300', order: 'ASC' });
      const value = {
        ticker: normalizedTicker,
        interval: '1day',
        delayed: true,
        asOf: payload.values?.at(-1)?.datetime || null,
        candles: (payload.values || []).map((item) => ({ date: item.datetime, open: Number(item.open), high: Number(item.high), low: Number(item.low), close: Number(item.close), volume: Number(item.volume) })),
        dataSource: 'twelve-data',
      };
      if (!value.candles.length) throw new Error('No price history returned');
      this.historyCache.set(normalizedTicker, { createdAt: Date.now(), value });
      return value;
    } catch (error) {
      const stock = stockFixtures.find((item) => item.ticker === normalizedTicker);
      if (!stock) return null;
      return { ticker: normalizedTicker, interval: '1d', delayed: true, asOf: null, candles, dataSource: 'mock-fallback', dataWarning: error.message };
    }
  }
}

/**
 * SQLite-backed provider. Reads from the local database instead of
 * in-memory fixtures, so watchlists and prices persist across restarts.
 */
export class DbMarketDataProvider {
  async listStocks() {
    const db = await getDatabase();
    const rows = db.prepare('SELECT * FROM stocks').all();
    return rows.map(this.mapStockRow);
  }

  async getPriceHistory(ticker) {
    const db = await getDatabase();
    const normalizedTicker = formatTicker(ticker);
    const stock = db.prepare('SELECT * FROM stocks WHERE ticker = ?').get(normalizedTicker);
    if (!stock) return null;

    const rows = db
      .prepare('SELECT date, open, high, low, close, volume FROM candles WHERE stock_ticker = ? ORDER BY date ASC')
      .all(normalizedTicker);

    return {
      ticker: normalizedTicker,
      interval: '1d',
      delayed: true,
      asOf: rows.at(-1)?.date || null,
      candles: rows,
      dataSource: 'sqlite',
    };
  }

  async getMarketStatus() {
    return { state: 'closed', delayed: true, asOf: new Date().toISOString() };
  }

  mapStockRow(row) {
    return {
      ticker: row.ticker,
      name: row.name,
      price: row.price,
      changePercent: row.change_percent,
      condition: row.condition,
      setupQualityBand: row.setup_quality_band,
      setupQualityLabel: row.setup_quality_label,
      riskLevel: row.risk_level,
      volatility: row.volatility,
      alert: row.alert,
      dataSource: 'sqlite',
    };
  }
}
