import { upstoxService } from '../services/upstoxService.js';
import { env } from '../config/env.js';

export async function searchStocks(req, res) {
  const { q, limit } = res.locals.valid.query;
  const { data, cached } = await upstoxService.searchSymbols(q, { limit });
  res.json({ data, meta: { count: data.length, cached } });
}

export async function getQuote(req, res) {
  const { symbol } = res.locals.valid.params;
  const exchange = res.locals.valid.query.exchange ?? env.defaultExchange;
  const { data, cached } = await upstoxService.getQuote(symbol, { exchange });
  res.json({ data, meta: { cached } });
}

export async function getTimeSeries(req, res) {
  const { symbol } = res.locals.valid.params;
  const { interval, outputsize, order, exchange: requested } = res.locals.valid.query;
  const exchange = requested ?? env.defaultExchange;
  const { data, cached } = await upstoxService.getTimeSeries(symbol, { interval, outputsize, order, exchange });
  res.json({ data, meta: { count: data.values ? data.values.length : 0, cached } });
}