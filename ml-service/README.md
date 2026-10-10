# Stock Analyzer ML service

Research-only Python inference service for the five-session `DOWN` / `HOLD` /
`UP` historical-return classifier. It is intentionally separate from the Node
backend: the backend owns authentication and market-data credentials and sends
daily OHLCV history to this service.

## Run locally

Requires Python 3.10 or newer.

```powershell
cd ml-service
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
uvicorn app:app --host 127.0.0.1 --port 8001
```

Health check: `GET http://127.0.0.1:8001/health`.

## Backend handoff

Call `POST http://127.0.0.1:8001/v1/analysis` with at least 150 daily candles
in ascending timestamp order. Candle timestamps may be ISO-8601 strings. The
endpoint sorts candles chronologically, derives technical indicators, performs
time-series cross-validation, trains on the supplied history, and returns the
latest historical-pattern analysis. It does not access a market-data provider
or persist data.

```json
{
  "ticker": "RELIANCE",
  "forward_days": 5,
  "neutral_threshold": 0.01,
  "candles": [
    {"datetime":"2026-01-02T10:00:00+05:30","open":100,"high":103,"low":99,"close":102,"volume":10000}
  ]
}
```

The example candle is illustrative; a useful request needs at least 150 valid
observations and enough price variation to contain all three target classes.
The default labels are based on the observed return over the next five trading
sessions: below -1% is `DOWN`, above +1% is `UP`, and the interval between is
`HOLD`. These are model buckets, not recommendations or certain forecasts.

The response includes `ticker`, `as_of`, `market_regime`, `historical_pattern`
(class probabilities), `indicator_summary`, `model_drivers`, `evidence_quality`,
`summary`, `disclaimer`, and `source`. Insufficient or invalid history returns
HTTP 422 with a readable explanation.

Keep this service on a private network. Do not expose it directly to browsers;
the Node backend should proxy requests and apply its normal authorization and
timeouts. The service has no authentication of its own.
