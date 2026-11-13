import { upstoxService } from '../services/upstoxService.js';
import { env } from '../config/env.js';
import { marketDataService } from '../services/marketData.service.js';
import { mlAnalysisService } from '../services/mlAnalysis.service.js';
import { AppError } from '../utils/AppError.js';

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

export async function getApprovedStocks(req, res) {
  const data = await marketDataService.listApprovedStocks();
  res.json({ data, meta: { count: data.length, delayed: true } });
}

export async function getPriceHistory(req, res) {
  const history = await marketDataService.getPriceHistory(req.params.symbol);
  if (!history) throw new AppError(404, 'Stock is not in the approved research universe.', { code: 'SYMBOL_NOT_FOUND' });
  res.json(history);
}

export async function getAnalysis(req, res) {
  const history = await marketDataService.getPriceHistory(req.params.symbol);
  if (!history) throw new AppError(404, 'Stock is not in the approved research universe.', { code: 'SYMBOL_NOT_FOUND' });
  res.json(await mlAnalysisService.analyze(req.params.symbol, history));
}

export async function getIndicators(req, res) {
  const history = await marketDataService.getPriceHistory(req.params.symbol);
  if (!history) throw new AppError(404, 'Stock is not in the approved research universe.', { code: 'SYMBOL_NOT_FOUND' });
  const analysis = await mlAnalysisService.analyze(req.params.symbol, history);
  const readings = analysis.ml?.indicator_summary || [];
  res.json({
    ticker: analysis.ticker, asOf: analysis.asOfDate,
    values: Object.fromEntries(readings.map(({ indicator, value }) => [indicator, value])),
    conditions: readings.map(({ indicator, value, interpretation }) => ({ label: indicator, state: value, detail: interpretation })),
    source: analysis.source, dataSource: analysis.dataSource,
  });
}
