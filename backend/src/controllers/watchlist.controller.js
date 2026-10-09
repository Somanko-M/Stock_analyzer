import { AppError } from '../utils/AppError.js';
import { watchlistService } from '../services/watchlistService.js';

export async function getWatchlist(req, res) {
  const items = await watchlistService.list(req.user.id);
  res.json({ data: items, meta: { count: items.length } });
}

export async function addToWatchlist(req, res) {
  const { symbol } = res.locals.valid.body;
  const { item, created } = await watchlistService.add(req.user.id, symbol);
  res.status(created ? 201 : 200).json({ data: item, meta: { created } });
}

export async function removeFromWatchlist(req, res) {
  const { symbol } = res.locals.valid.params;
  const removed = await watchlistService.remove(req.user.id, symbol);
  if (!removed) throw new AppError(404, `${symbol} is not in your watchlist.`, { code: 'NOT_IN_WATCHLIST' });
  res.json({ data: { symbol, removed: true } });
}
