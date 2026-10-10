"""HTTP adapter for the research-only market analysis model."""

from __future__ import annotations

import logging
from datetime import datetime

import pandas as pd
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, ConfigDict, Field

from indicators.technical_indicators import IndicatorEngine
from optimization.market_explainer import MarketExplainer
from optimization.multiclass_predictor import MultiClassPredictor

logger = logging.getLogger(__name__)
app = FastAPI(title="Stock Analyzer ML Service", version="1.0.0")


class Candle(BaseModel):
    model_config = ConfigDict(extra="ignore")
    datetime: datetime
    open: float = Field(gt=0)
    high: float = Field(gt=0)
    low: float = Field(gt=0)
    close: float = Field(gt=0)
    volume: float = Field(ge=0)


class AnalysisRequest(BaseModel):
    ticker: str = Field(min_length=1, max_length=20, pattern=r"^[A-Za-z0-9._&-]+$")
    candles: list[Candle] = Field(min_length=150, max_length=5000)
    forward_days: int = Field(default=5, ge=1, le=20)
    neutral_threshold: float = Field(default=0.01, ge=0, le=0.25)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "stock-analyzer-ml"}


@app.post("/v1/analysis")
def analyze(request: AnalysisRequest) -> dict:
    """Fit on chronological supplied OHLCV history and explain the latest bar.

    The Node backend owns market-data access and should send ascending daily
    candles. This service does not fetch data, persist user data, or issue trades.
    """
    frame = pd.DataFrame([c.model_dump() for c in request.candles])
    frame = frame.rename(columns={
        "datetime": "Date", "open": "Open", "high": "High", "low": "Low",
        "close": "Close", "volume": "Volume",
    })
    frame["Date"] = pd.to_datetime(frame["Date"], utc=True)
    frame = frame.set_index("Date").sort_index()
    if frame.index.has_duplicates:
        raise HTTPException(status_code=422, detail="candles must not contain duplicate timestamps")
    if (frame["High"] < frame[["Open", "Low", "Close"]].max(axis=1)).any() or (
        frame["Low"] > frame[["Open", "High", "Close"]].min(axis=1)
    ).any():
        raise HTTPException(status_code=422, detail="candle high/low values are inconsistent")

    try:
        enriched = IndicatorEngine().add_all(frame)
        model = MultiClassPredictor(
            forward_days=request.forward_days,
            neutral_threshold=request.neutral_threshold,
        ).fit(enriched)
        result = MarketExplainer().explain(enriched, model)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("ML analysis failed for %s", request.ticker)
        raise HTTPException(status_code=500, detail="Analysis could not be completed") from exc

    return {"ticker": request.ticker.upper(), **result, "source": "research-ml"}
