"""Deterministic, non-advisory explanations for market-analysis output.

This is deliberately template-based rather than an LLM-generated narrative:
every sentence is traceable to the latest indicators, model probabilities, or
the training data retained by :class:`MultiClassPredictor`.
"""

from __future__ import annotations

from typing import Any, Dict, List

import numpy as np
import pandas as pd

from optimization.multiclass_predictor import MultiClassPredictor
from optimization.ml_predictor import build_features


DISCLAIMER = (
    "This is automated historical-pattern analysis for research and education. "
    "It is not investment advice, a recommendation, or a prediction of future performance."
)


def _number(value: Any, digits: int = 2) -> float | None:
    """Convert numpy/pandas values to JSON-friendly rounded floats."""
    if value is None or pd.isna(value) or not np.isfinite(value):
        return None
    return round(float(value), digits)


class MarketExplainer:
    """Create UI-ready market context from technical data and a fitted model."""

    def explain(self, enriched: pd.DataFrame, model: MultiClassPredictor) -> Dict[str, Any]:
        if model.pipeline_ is None or model.training_features_ is None or model.training_target_ is None:
            raise RuntimeError("Fit the multiclass model before requesting an explanation.")
        if enriched.empty:
            raise ValueError("Cannot explain an empty market-data frame.")

        analysis = model.analyze(enriched)
        if analysis.empty:
            raise ValueError("No complete feature row is available for explanation.")

        latest_index = analysis.index[-1]
        latest = enriched.loc[latest_index]
        prediction = analysis.loc[latest_index]
        probabilities = {
            column.removeprefix("ML_Prob_"): _number(prediction[column], 4)
            for column in analysis.columns
            if column.startswith("ML_Prob_")
        }
        pattern = str(prediction["ML_Historical_Pattern"])
        latest_features = build_features(enriched).loc[latest_index]

        regime = self._market_regime(latest)
        indicators = self._indicator_summary(latest)
        drivers = self._key_drivers(model, latest_features, pattern)
        quality = self._evidence_quality(model.cv_summary())

        probability = probabilities.get(pattern.title())
        if probability is None:
            summary = (
                f"Current technical context is {regime['label'].lower()}. "
                f"The model's highest historical-pattern bucket is {pattern}, but its score is unavailable."
            )
        else:
            summary = (
                f"Current technical context is {regime['label'].lower()}. "
                f"Among the model's historical return buckets, {pattern} has the highest assigned score ({probability:.0%})."
            )

        return {
            "as_of": latest_index.isoformat(),
            "market_regime": regime,
            "historical_pattern": {
                "label": pattern,
                "probabilities": probabilities,
                "interpretation": (
                    f"{pattern} is the most similar historical five-day return bucket in this model's output. "
                    "The scores describe learned historical patterns, not future certainty."
                ),
            },
            "indicator_summary": indicators,
            "model_drivers": drivers,
            "evidence_quality": quality,
            "summary": summary,
            "disclaimer": DISCLAIMER,
        }

    def _market_regime(self, row: pd.Series) -> Dict[str, str]:
        close = _number(row.get("Close"), 4)
        sma20 = _number(row.get("SMA_20"), 4)
        sma50 = _number(row.get("SMA_50"), 4)
        atr = _number(row.get("ATR_14"), 4)
        if None in (close, sma20, sma50):
            return {"label": "Insufficient Data", "interpretation": "Moving-average context is unavailable for this observation."}

        atr_pct = None if atr is None else atr / close
        if atr_pct is not None and atr_pct >= 0.035:
            label = "High Volatility"
            text = f"ATR is {atr_pct:.1%} of price, indicating elevated recent daily movement."
        elif close > sma20 > sma50:
            label = "Uptrend"
            text = "Price is above the 20-day and 50-day averages, with the shorter average above the longer average."
        elif close < sma20 < sma50:
            label = "Downtrend"
            text = "Price is below the 20-day and 50-day averages, with the shorter average below the longer average."
        else:
            label = "Range-bound / Mixed"
            text = "Price and moving averages do not show a consistent directional alignment."
        return {"label": label, "interpretation": text}

    def _indicator_summary(self, row: pd.Series) -> List[Dict[str, str]]:
        summary: List[Dict[str, str]] = []
        rsi = _number(row.get("RSI_14"))
        if rsi is not None:
            state = "lower range" if rsi < 30 else "upper range" if rsi > 70 else "middle range"
            summary.append({"indicator": "RSI (14)", "value": str(rsi), "interpretation": f"RSI is in the {state}."})

        macd = _number(row.get("MACD"), 4)
        macd_signal = _number(row.get("MACD_Signal"), 4)
        if macd is not None and macd_signal is not None:
            relation = "above" if macd > macd_signal else "below" if macd < macd_signal else "equal to"
            summary.append({"indicator": "MACD", "value": str(macd), "interpretation": f"MACD is {relation} its signal line."})

        bb_position = _number(row.get("BB_%B"), 3)
        if bb_position is not None:
            location = "below the lower band" if bb_position < 0 else "above the upper band" if bb_position > 1 else "within the bands"
            summary.append({"indicator": "Bollinger position", "value": str(bb_position), "interpretation": f"Price is {location}."})

        volume_ratio = _number(row.get("Volume") / row.get("Vol_SMA_20") if row.get("Vol_SMA_20") not in (None, 0) else None, 2)
        if volume_ratio is not None:
            level = "above" if volume_ratio > 1 else "below" if volume_ratio < 1 else "at"
            summary.append({"indicator": "Volume", "value": f"{volume_ratio}x", "interpretation": f"Volume is {level} its 20-day average."})
        return summary

    def _key_drivers(
        self, model: MultiClassPredictor, latest_features: pd.Series, pattern: str
    ) -> List[Dict[str, Any]]:
        importance = model.feature_importance().head(3)
        drivers = []
        for _, feature in importance.iterrows():
            name = feature["feature"]
            class_values = model.training_features_.loc[model.training_target_ == pattern, name]
            drivers.append({
                "feature": name,
                "global_importance": _number(feature["importance"], 4),
                "current_value": _number(latest_features.get(name), 4),
                "historical_pattern_median": _number(class_values.median(), 4),
                "interpretation": (
                    f"{name} was one of the most influential features across the model's training data; "
                    "importance is global and does not prove causation for this observation."
                ),
            })
        return drivers

    def _evidence_quality(self, scores: Dict[str, float]) -> Dict[str, Any]:
        balanced = scores.get("mean_balanced_accuracy")
        auc = scores.get("mean_ovr_auc")
        if balanced is None or not np.isfinite(balanced):
            label, interpretation = "Unavailable", "Cross-validation evidence is unavailable."
        elif balanced < 0.45:
            label, interpretation = "Limited", "Cross-validation is weak; this output should be treated as exploratory context only."
        elif balanced < 0.55:
            label, interpretation = "Moderate", "Cross-validation is only modestly above a balanced baseline."
        else:
            label, interpretation = "Stronger", "Cross-validation shows meaningful historical separation, but it is not evidence of future performance."
        return {
            "label": label,
            "mean_balanced_accuracy": _number(balanced, 3),
            "mean_ovr_auc": _number(auc, 3),
            "interpretation": interpretation,
        }
