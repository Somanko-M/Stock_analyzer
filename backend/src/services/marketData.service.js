import { approvedStocks } from '../data/marketFixtures.js';
import { env } from '../config/env.js';
import { upstoxService } from './upstoxService.js';

const normalizeTicker = (ticker) => ticker.trim().toUpperCase();

function makeDemoCandles(ticker, basePrice) {
  const seed = [...ticker].reduce((total, char) => total + char.charCodeAt(0), 0);
  const candles = [];
  let close = basePrice * 0.82;
  const end = new Date('2026-10-09T00:00:00Z');
  for (let i = 0; candles.length < 320; i += 1) {
    const date = new Date(end);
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
      volume: Math.round(750000 + seed * 311 + 260000 * (1 + Math.sin(i * 0.19))),
    });
  }
  const ascending = candles.reverse();
  const scale = basePrice / ascending.at(-1).close;
  return ascending.map((candle) => ({
    ...candle,
    open: Number((candle.open * scale).toFixed(2)), high: Number((candle.high * scale).toFixed(2)),
    low: Number((candle.low * scale).toFixed(2)), close: Number((candle.close * scale).toFixed(2)),
  }));
}

function fallbackHistory(ticker) {
  const stock = approvedStocks.find((item) => item.ticker === ticker);
  if (!stock) return null;
  return { ticker, interval: '1day', delayed: true, asOf: '2026-10-09', candles: makeDemoCandles(ticker, stock.price), dataSource: 'synthetic-demo' };
}

export const marketDataService = {
  async listApprovedStocks() {
    // The approved stock universe is intentionally constrained until a licensed
    // NSE provider is configured. Prices remain clearly labelled demo data when
    // UPSTOX_ACCESS_TOKEN is absent.
    if (!env.UPSTOX_ACCESS_TOKEN) return approvedStocks.map((item) => ({ ...item, dataSource: 'synthetic-demo' }));
    return Promise.all(approvedStocks.map(async (stock) => {
      try {
        const { data } = await upstoxService.getQuote(stock.ticker, { exchange: env.defaultExchange });
        return { ...stock, price: data.close, changePercent: Number(data.percent_change), dataSource: 'upstox', asOf: new Date().toISOString(), delayed: true };
      } catch {
        return { ...stock, dataSource: 'synthetic-demo' };
      }
    }));
  },

  async getPriceHistory(ticker) {
    const normalized = normalizeTicker(ticker);
    if (!approvedStocks.some((stock) => stock.ticker === normalized)) return null;
    if (!env.UPSTOX_ACCESS_TOKEN) return fallbackHistory(normalized);
    try {
      const { data } = await upstoxService.getTimeSeries(normalized, { interval: '1day', outputsize: 320, order: 'asc', exchange: env.defaultExchange });
      const candles = (data.values || []).map((item) => ({ date: item.datetime, open: Number(item.open), high: Number(item.high), low: Number(item.low), close: Number(item.close), volume: Number(item.volume) }));
      if (candles.length < 150) return fallbackHistory(normalized);
      return { ticker: normalized, interval: '1day', delayed: true, asOf: candles.at(-1)?.date, candles, dataSource: 'upstox' };
    } catch {
      return fallbackHistory(normalized);
    }
  },
};
