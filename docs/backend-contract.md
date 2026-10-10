# Market Lens backend contract (pre-ML)

The frontend calls only the Node API. The API currently exposes mock fixtures so the web product can be developed independently from external market-data and ML integrations.

## Available endpoints

- `GET /health` — service health and active provider.
- `GET /api/me` — temporary prototype user and UI preferences.
- `GET /api/stocks` — approved initial stock universe (5–20 in production).
- `GET /api/stocks/:ticker/price-history` — delayed OHLCV candles.
- `GET /api/stocks/:ticker/indicators` — rule-based indicator values and conditions.
- `GET /api/stocks/:ticker/analysis` — analysis contract consumed by the UI. This will become the Python ML adapter response.
- `GET /api/watchlist` — prototype user’s saved tickers and their summaries.
- `POST /api/watchlist` — adds `{ "ticker": "RELIANCE" }`.
- `DELETE /api/watchlist/:ticker` — removes a saved ticker.

## Integration boundaries

`server/services/marketDataProvider.js` is the sole market-data integration boundary. Replace `MockMarketDataProvider` with a licensed provider implementation; do not expose its credentials to the frontend.

`server/services/analysisService.js` is the ML integration boundary. Its `getAnalysis()` output is the fixed contract expected from the future Python/FastAPI inference service. The current values are clearly labelled mock data.

The isolated research service now lives in `ml-service/`. The Node backend can call `POST /v1/analysis` with `{ ticker, candles, forward_days?, neutral_threshold? }`, where each candle has `{ datetime, open, high, low, close, volume }` and the history is daily OHLCV. See `ml-service/README.md` for setup and response details. Keep provider credentials in Node; the Python service accepts supplied history and does not fetch market data. The existing mock analysis route has not yet been wired to this service.

## Running locally

Run the API in one terminal:

```powershell
npm run dev:api
```

Run the web client in another:

```powershell
npm run dev
```
