# Stock Analyzer – Backend API

Express 5 + Prisma 7 + PostgreSQL. Proxies [Twelve Data](https://twelvedata.com) for market data (the API key never reaches the browser) and stores per-user watchlists.

## Structure

```
backend/
├── prisma/
│   ├── schema.prisma            # User, Watchlist models
│   └── seed.js                  # demo user + starter watchlist
├── prisma.config.js             # Prisma 7: datasource URL + seed command
├── src/
│   ├── server.js                # entry: DB connect, listen, graceful shutdown
│   ├── app.js                   # Express app factory (middleware + routes)
│   ├── config/
│   │   ├── env.js               # dotenv + zod-validated environment
│   │   └── database.js          # Prisma client, connect/disconnect
│   ├── routes/                  # index.js, health / stock / watchlist routers
│   ├── controllers/             # thin HTTP handlers
│   ├── services/
│   │   ├── twelveDataService.js # Twelve Data client: cache, error mapping, key masking
│   │   └── watchlistService.js  # Prisma queries
│   ├── validators/              # zod schemas
│   ├── middlewares/             # errorHandler, validate, currentUser, requestId, notFound
│   └── utils/                   # AppError, TTLCache, redact, logger
└── tests/                       # unit + opt-in integration tests
```

## Setup

Requires Node ≥ 20.19 and PostgreSQL (developed and tested against 16).

```bash
cd backend
npm install                 # also runs `prisma generate`
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
```

Edit `.env`: set `TWELVE_DATA_API_KEY` and `DATABASE_URL`.

**No Postgres yet?** Docker is the quickest route (works on Windows/macOS/Linux):

```bash
docker run --name stock-pg -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=stock_analyzer -p 5432:5432 -d postgres:16
```

Create the tables and seed:

```bash
npm run db:migrate -- --name init   # creates prisma/migrations/… from schema.prisma and applies it
npm run db:seed                     # demo user + RELIANCE, TCS, HDFCBANK (safe to re-run)
npm run dev                         # http://localhost:4000/api/v1
```

Commit the generated `prisma/migrations/` folder. In CI/production apply it with `npm run db:deploy`.

Check it works (PowerShell users: use `curl.exe`, since plain `curl` is an alias for `Invoke-WebRequest`):

```bash
curl http://localhost:4000/api/v1/health
curl "http://localhost:4000/api/v1/stocks/search?q=apple"
curl "http://localhost:4000/api/v1/stocks/quote/AAPL?exchange=NASDAQ"
```

## Environment variables

| Variable | Default | Notes |
|---|---|---|
| `PORT` | `4000` | |
| `DATABASE_URL` | required | PostgreSQL connection string |
| `CLIENT_ORIGIN` | `http://localhost:5173` | CORS allow-list; comma-separate several origins |
| `UPSTOX_ACCESS_TOKEN` | – | Required when `NODE_ENV=production`. Without it in dev, live market endpoints return 503 |
| `DEFAULT_EXCHANGE` | – | Used when a request has no `?exchange=`. Your frontend uses NSE tickers, so `.env.example` sets `NSE`. Clear it for US symbols |
| `QUOTE_CACHE_TTL_SECONDS` | `60` | time series `300`, search `3600` (`TIMESERIES_…`, `SEARCH_…`) |
| `RATE_LIMIT_PER_MINUTE` | `120` | per client IP, protects the upstream market-data quota |
| `TRUST_PROXY` | `0` | set to the number of reverse-proxy hops in production |
| `AUTH_TOKEN_SECRET` | development default | A 32+ character signing secret; set a unique value in production |

> **Do not use `VITE_API_KEY`.** Vite inlines every `VITE_*` variable into the public JavaScript bundle, so a key stored there is readable by anyone. This backend only reads `TWELVE_DATA_API_KEY`, server-side.

## API (`/api/v1`)

| Method | Path | Description |
|---|---|---|
| GET | `/health` | `{ status, timestamp, uptimeSeconds, database }` (503 if the DB is down) |
| GET | `/stocks/search?q=&limit=10` | Symbol search (`limit` 1–30) |
| GET | `/stocks/quote/:symbol?exchange=` | Price, change, volume, day range, 52-week range |
| GET | `/stocks/timeseries/:symbol` | OHLCV candles. `interval` = `5min` `15min` `30min` `1h` `1day` `1week` `1month` (default `1day`), `outputsize` 1–5000 (default 90), `order` = `asc`/`desc` (default `asc`, chart-ready), `exchange` |
| GET | `/watchlist` | Saved symbols, newest first |
| POST | `/watchlist` | Body `{ "symbol": "AAPL" }` → `201` created / `200` already present |
| DELETE | `/watchlist/:symbol` | `200`, or `404 NOT_IN_WATCHLIST` |

Responses are `{ "data": …, "meta": { … } }`; `meta.cached` shows whether a stock response came from the cache. Errors are always:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Request validation failed.",
             "details": [{ "in": "query", "field": "q", "message": "q is required" }],
             "requestId": "…" } }
```

Notable codes: `VALIDATION_ERROR` 400 · `UPSTREAM_RATE_LIMITED` 429 (with `Retry-After`) · `SYMBOL_NOT_FOUND` 404 · `UPSTREAM_PLAN_RESTRICTED` 403 (your Twelve Data plan doesn't cover that symbol/exchange) · `UPSTREAM_AUTH_FAILED`/`UPSTREAM_ERROR` 502 · `UPSTREAM_TIMEOUT` 504 · `RATE_LIMITED` 429 (this API's own limiter).

## Design notes

- **API key safety.** Sent in the `Authorization` header, never in a URL. Every log line and error message passes through `utils/redact.js`, which scrubs the key, `apikey=…` patterns and `user:password@` in connection strings.
- **Rate limits.** Twelve Data often reports errors inside an HTTP 200 body (`{"code":429,…}`), so the service inspects both. The client gets a clean 429 with `Retry-After`.
- **Caching.** In-memory TTL cache with request coalescing (10 simultaneous requests for the same quote cost one upstream credit). Errors are never cached. It is per-process: with several instances, swap `TTLCache` for Redis.
- **Express 5.** Async errors reach `errorHandler` without wrappers. `req.query` is read-only, so validated values are on `res.locals.valid`.
- **Prisma 7.** Uses the `pg` driver adapter and the `prisma-client-js` generator, which emits plain JavaScript. (The newer `prisma-client` generator emits TypeScript; switch to it if you adopt TS.)
- **Adding a symbol is not verified against Twelve Data**, to avoid spending a credit and failing when rate-limited. It is format-validated and upper-cased.

### Authentication

`POST /auth/register` and `POST /auth/login` create and authenticate an account using an email address and password. Passwords are stored as salted scrypt hashes. Both endpoints return a signed, seven-day bearer token; send it in `Authorization: Bearer <token>` for `/auth/me` and all watchlist endpoints. `GET /auth/me` restores the signed-in account when the frontend reloads.

## Connecting the React frontend

Set `VITE_API_BASE_URL=http://localhost:4000` and use a client like this (replaces `src/api.js` for these endpoints):

```js
const API = `${import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000'}/api/v1`;

async function request(path, options) {
  const res = await fetch(`${API}${path}`, { headers: { 'Content-Type': 'application/json' }, ...options });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw Object.assign(new Error(body?.error?.message || `Request failed (${res.status})`), { status: res.status, code: body?.error?.code });
  return body;
}

export const api = {
  searchStocks: (q) => request(`/stocks/search?q=${encodeURIComponent(q)}`),
  getQuote: (symbol, exchange) => request(`/stocks/quote/${encodeURIComponent(symbol)}${exchange ? `?exchange=${exchange}` : ''}`),
  getTimeSeries: (symbol, interval = '1day', outputsize = 90) =>
    request(`/stocks/timeseries/${encodeURIComponent(symbol)}?interval=${interval}&outputsize=${outputsize}`),
  getWatchlist: () => request('/watchlist'),
  addToWatchlist: (symbol) => request('/watchlist', { method: 'POST', body: JSON.stringify({ symbol }) }),
  removeFromWatchlist: (symbol) => request(`/watchlist/${encodeURIComponent(symbol)}`, { method: 'DELETE' }),
};
```

This is the only application backend. It provides the frontend's market-history,
analysis, indicator, watchlist, and user-data routes. It calls the private
Python ML service directly; no separate Node API process is required.

## Tests

```bash
npm test                                   # unit tests (no DB or network needed)
TEST_DATABASE_URL=postgresql://… npm test  # also runs the full-stack integration tests
```

The integration tests start the real app against PostgreSQL with a stub Twelve Data server (no real API credits used). The schema must already be migrated; the tests only create and then delete their own throwaway user, so pointing `TEST_DATABASE_URL` at your dev database is safe.

## Production checklist

`NODE_ENV=production` · set `UPSTOX_ACCESS_TOKEN`, `AUTH_TOKEN_SECRET`, `CLIENT_ORIGIN`, `TRUST_PROXY` · run `npm run db:deploy` on release · put the API behind HTTPS.
