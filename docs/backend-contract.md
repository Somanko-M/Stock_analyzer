# Market Lens three-module integration

The React/Vite frontend calls only the Node API. The Node API owns market data
and sends daily OHLCV candles to the Python/FastAPI model service. The Trends
view displays the backend price history alongside model output. In local mock
mode, history is generated and explicitly labeled as demo data.

## Available endpoints

- `GET /health` — service health and active provider.
- `GET /api/me` — temporary prototype user and UI preferences.
- `GET /api/stocks` — approved initial stock universe (5–20 in production).
- `GET /api/stocks/:ticker/price-history` — delayed OHLCV candles.
- `GET /api/stocks/:ticker/indicators` — indicator readings derived from the Python model.
- `GET /api/stocks/:ticker/analysis` — Node proxy to the Python ML analysis, enriched with the market-data source.
- `GET /api/watchlist` — prototype user’s saved tickers and their summaries.
- `POST /api/watchlist` — adds `{ "ticker": "RELIANCE" }`.
- `DELETE /api/watchlist/:ticker` — removes a saved ticker.

## Integration boundaries

`server/services/marketDataProvider.js` is the sole market-data integration boundary. Replace `MockMarketDataProvider` with a licensed provider implementation; do not expose its credentials to the frontend.

`server/services/marketDataProvider.js` supplies history to both the chart and the model. `server/index.js` calls `POST /v1/analysis` with `{ ticker, candles }`, where each candle has `{ datetime, open, high, low, close, volume }`. The Python service accepts supplied history and does not fetch market data. Keep provider credentials in Node. The analysis route returns a clear error if the model service is unavailable; it does not silently replace model output with mock analysis.

## Running locally

Run the API in one terminal:

```powershell
npm run dev:api
```

Run the web client in another:

```powershell
npm run dev
```

Run the model in a third PowerShell terminal:

```powershell
cd ml-service
python -m pip install -r requirements.txt
python -m uvicorn app:app --host 127.0.0.1 --port 8001
```

The default `.env.local` setting should be `MARKET_DATA_PROVIDER=mock` for
local testing. Vite proxies `/api` to the Node API, and Node calls the model at
`ML_SERVICE_URL` (default `http://127.0.0.1:8001`). Set `MARKET_DATA_PROVIDER=twelve`
and `TWELVE_DATA_API_KEY` only when you want provider-backed market data.
