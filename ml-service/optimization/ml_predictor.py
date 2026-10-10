"""
optimization/ml_predictor.py
------------------------------
Scikit-learn based binary classifier that predicts the next-day
price direction (UP / DOWN) using engineered features from
technical indicators.

Can be used:
  1. Standalone signal source
  2. As a filter/confirmation layer on top of rule-based strategies

Model: RandomForestClassifier (default) – easily swappable.
"""

import numpy as np
import pandas as pd
import logging
from typing import Optional, Tuple, Dict

from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import TimeSeriesSplit
from sklearn.metrics import (
    classification_report, accuracy_score, roc_auc_score
)
from sklearn.pipeline import Pipeline

logger = logging.getLogger(__name__)


# ──────────────────────────────────────────────────────────────────────────────
# Feature engineering
# ──────────────────────────────────────────────────────────────────────────────

def build_features(df: pd.DataFrame) -> pd.DataFrame:
    """
    Engineer ML features from a price + indicator DataFrame.

    Produces lag features, rolling stats, and cross-indicator ratios
    that the model uses to predict next-day direction.
    """
    feat = pd.DataFrame(index=df.index)

    close = df["Close"]

    # ── Returns at different horizons ──────────────────────────────────────
    for lag in [1, 2, 3, 5, 10, 20]:
        feat[f"ret_{lag}d"] = close.pct_change(lag)

    # ── Normalised price position in rolling window ────────────────────────
    for window in [5, 10, 20, 50]:
        roll_min = close.rolling(window).min()
        roll_max = close.rolling(window).max()
        feat[f"pct_rank_{window}"] = (close - roll_min) / (roll_max - roll_min + 1e-9)

    # ── Volatility features ────────────────────────────────────────────────
    feat["vol_5d"]  = close.pct_change().rolling(5).std()
    feat["vol_20d"] = close.pct_change().rolling(20).std()
    feat["vol_ratio"] = feat["vol_5d"] / (feat["vol_20d"] + 1e-9)

    # ── RSI ────────────────────────────────────────────────────────────────
    rsi_cols = [c for c in df.columns if c.startswith("RSI")]
    for c in rsi_cols:
        feat[c]                   = df[c] / 100.0
        feat[f"{c}_change"]       = df[c].diff()
        feat[f"{c}_oversold"]     = (df[c] < 30).astype(int)
        feat[f"{c}_overbought"]   = (df[c] > 70).astype(int)

    # ── MACD ───────────────────────────────────────────────────────────────
    if "MACD" in df.columns and "MACD_Signal" in df.columns:
        feat["macd_diff"]     = df["MACD"] - df["MACD_Signal"]
        feat["macd_diff_lag"] = feat["macd_diff"].shift(1)
        feat["macd_cross"]    = np.sign(feat["macd_diff"]) - np.sign(feat["macd_diff_lag"])

    # ── Bollinger Band position ────────────────────────────────────────────
    if "BB_%B" in df.columns:
        feat["bb_pct_b"] = df["BB_%B"]
    if "BB_Width" in df.columns:
        feat["bb_width"] = df["BB_Width"]

    # ── SMA / EMA ratios ───────────────────────────────────────────────────
    for ma_col in ["SMA_20", "SMA_50", "EMA_12", "EMA_26"]:
        if ma_col in df.columns:
            feat[f"price_to_{ma_col}"] = close / (df[ma_col] + 1e-9) - 1

    if "SMA_20" in df.columns and "SMA_50" in df.columns:
        feat["sma20_to_sma50"] = df["SMA_20"] / (df["SMA_50"] + 1e-9) - 1

    # ── Volume features ────────────────────────────────────────────────────
    if "Volume" in df.columns and "Vol_SMA_20" in df.columns:
        feat["vol_ratio_20"] = df["Volume"] / (df["Vol_SMA_20"] + 1e-9)
    if "Volume" in df.columns:
        feat["vol_change"]   = df["Volume"].pct_change()

    # ── ATR normalised ────────────────────────────────────────────────────
    atr_cols = [c for c in df.columns if c.startswith("ATR")]
    for c in atr_cols:
        feat[f"{c}_norm"] = df[c] / (close + 1e-9)

    # ── Day of week (seasonality) ──────────────────────────────────────────
    feat["day_of_week"]  = df.index.dayofweek / 4.0
    feat["month"]        = df.index.month / 12.0

    # Percentage-change and ratio features can become infinite when a vendor
    # supplies a zero denominator (most commonly a zero-volume bar).  Infinity
    # is not accepted by sklearn and, unlike a valid numeric zero, must be
    # treated as missing data.
    return feat.replace([np.inf, -np.inf], np.nan)


def build_target(df: pd.DataFrame, forward_days: int = 1,
                 threshold: float = 0.0) -> pd.Series:
    """
    Binary target: 1 if close(t + forward_days) > close(t) * (1 + threshold)
                   0 otherwise.
    """
    future_return = df["Close"].shift(-forward_days) / df["Close"] - 1
    # Keep rows without a future observation as missing.  Treating the final
    # row as DOWN would leak an invalid label into training/evaluation.
    target = pd.Series(np.where(future_return.notna(),
                                (future_return > threshold).astype(int),
                                np.nan), index=df.index)
    target.name   = "Target"
    return target


# ──────────────────────────────────────────────────────────────────────────────
# ML Predictor class
# ──────────────────────────────────────────────────────────────────────────────

class MLPredictor:
    """
    Trains a classification model to predict next-day price direction
    and generates trading signals.

    Parameters
    ----------
    model_type      : "rf" (Random Forest) | "gb" (Gradient Boosting)
    forward_days    : prediction horizon in trading days  (default 1)
    threshold       : minimum return to classify as UP     (default 0.0)
    n_splits        : TimeSeriesSplit folds for cross-validation
    """

    def __init__(
        self,
        model_type   : str   = "rf",
        forward_days : int   = 1,
        threshold    : float = 0.0,
        n_splits     : int   = 5,
    ):
        self.model_type   = model_type
        self.forward_days = forward_days
        self.threshold    = threshold
        self.n_splits     = n_splits
        self.pipeline_    : Optional[Pipeline] = None
        self.feature_cols_: Optional[list]     = None
        self.cv_scores_   : Dict               = {}

    # ── public API ────────────────────────────────────────────────────────────

    def fit(self, df: pd.DataFrame) -> "MLPredictor":
        """Train on the provided enriched OHLCV DataFrame."""
        X_raw = build_features(df)
        y     = build_target(df, self.forward_days, self.threshold)

        # Align and remove unavailable/invalid features before fitting.  The
        # scaler is fitted only inside each chronological training fold.
        combined = pd.concat([X_raw, y], axis=1)
        combined = combined.replace([np.inf, -np.inf], np.nan).dropna()
        X        = combined.drop(columns=["Target"])
        y        = combined["Target"]

        if y.nunique() < 2:
            raise ValueError("Training data must contain both UP and DOWN labels.")
        self.feature_cols_ = X.columns.tolist()

        estimator = self._build_estimator()
        self.pipeline_ = Pipeline([
            ("scaler", StandardScaler()),
            ("model",  estimator),
        ])

        # Time-series cross-validation
        tscv       = TimeSeriesSplit(n_splits=self.n_splits)
        cv_acc     = []
        cv_auc     = []
        for fold, (train_idx, val_idx) in enumerate(tscv.split(X)):
            X_tr, X_val = X.iloc[train_idx], X.iloc[val_idx]
            y_tr, y_val = y.iloc[train_idx], y.iloc[val_idx]
            self.pipeline_.fit(X_tr, y_tr)
            preds  = self.pipeline_.predict(X_val)
            probas = self.pipeline_.predict_proba(X_val)[:, 1]
            cv_acc.append(accuracy_score(y_val, preds))
            # Some chronological folds can contain only one class. Accuracy is
            # still defined; ROC-AUC is not, so omit that fold from AUC mean.
            if y_val.nunique() == 2:
                cv_auc.append(roc_auc_score(y_val, probas))

        self.cv_scores_ = {
            "mean_accuracy": np.mean(cv_acc),
            "std_accuracy" : np.std(cv_acc),
            "mean_auc"     : np.mean(cv_auc) if cv_auc else np.nan,
            "std_auc"      : np.std(cv_auc) if cv_auc else np.nan,
        }
        logger.info(
            f"CV Accuracy: {self.cv_scores_['mean_accuracy']:.3f} "
            f"± {self.cv_scores_['std_accuracy']:.3f}  |  "
            f"AUC: {self.cv_scores_['mean_auc']:.3f}"
        )

        # Final fit on full data
        self.pipeline_.fit(X, y)
        return self

    def predict(self, df: pd.DataFrame) -> pd.DataFrame:
        """
        Generate signals for the full DataFrame.

        Returns the input df with extra columns:
            ML_Prob_Up, ML_Pred, Signal, Signal_Label
        """
        if self.pipeline_ is None:
            raise RuntimeError("Call fit() before predict().")

        X_raw = build_features(df)
        X_raw = X_raw.replace([np.inf, -np.inf], np.nan).dropna()

        proba  = self.pipeline_.predict_proba(X_raw[self.feature_cols_])[:, 1]
        preds  = self.pipeline_.predict(X_raw[self.feature_cols_])

        out                  = df.loc[X_raw.index].copy()
        out["ML_Prob_Up"]    = proba
        out["ML_Pred"]       = preds
        out["Signal"]        = np.where(preds == 1, 1, -1)
        out["Signal_Label"]  = out["Signal"].map({1: "BUY", -1: "SELL"})
        return out

    def feature_importance(self) -> pd.DataFrame:
        """Return feature importances (works for tree-based models)."""
        if self.pipeline_ is None:
            raise RuntimeError("Model not fitted.")
        model = self.pipeline_.named_steps["model"]
        if not hasattr(model, "feature_importances_"):
            raise ValueError("Selected model does not support feature importance.")
        fi = pd.DataFrame({
            "feature"   : self.feature_cols_,
            "importance": model.feature_importances_,
        }).sort_values("importance", ascending=False)
        return fi

    def cv_summary(self) -> dict:
        return self.cv_scores_

    # ── private ───────────────────────────────────────────────────────────────

    def _build_estimator(self):
        if self.model_type == "rf":
            return RandomForestClassifier(
                n_estimators=200,
                max_depth=6,
                min_samples_leaf=20,
                class_weight="balanced",
                random_state=42,
                n_jobs=-1,
            )
        elif self.model_type == "gb":
            return GradientBoostingClassifier(
                n_estimators=150,
                max_depth=4,
                learning_rate=0.05,
                subsample=0.8,
                random_state=42,
            )
        else:
            raise ValueError(f"Unknown model_type: {self.model_type}")
