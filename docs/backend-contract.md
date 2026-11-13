# Unified backend contract

The Express/Prisma service in `backend/` is the sole application API. The
browser reaches it through Vite's `/api` development proxy and never contacts
PostgreSQL, a market provider, or the Python service directly.

## UI endpoints

- `GET /api/v1/stocks` — approved initial stock universe.
- `GET /api/v1/stocks/:symbol/price-history` — daily OHLCV history.
- `GET /api/v1/stocks/:symbol/analysis` — research-only ML analysis.
- `GET /api/v1/stocks/:symbol/indicators` — ML-derived indicator summaries.
- `GET /api/v1/watchlist` — placeholder user's persisted watchlist.
- `POST /api/v1/watchlist` — body: `{ "symbol": "RELIANCE" }`.
- `DELETE /api/v1/watchlist/:symbol` — removes a saved item.

The API uses clearly labelled synthetic history when `UPSTOX_ACCESS_TOKEN` is
not configured. With a token, it attempts to use Upstox and retains the demo
fallback if that provider cannot return sufficient history. The ML service
receives only normalized OHLCV candles and is private at `ML_SERVICE_URL`.

For setup and run commands, see [unified-local-stack.md](unified-local-stack.md).
