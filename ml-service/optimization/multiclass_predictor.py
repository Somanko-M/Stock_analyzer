"""Chronological, research-only UP/DOWN/HOLD market-movement classifier.

This module intentionally reports historical-pattern classifications rather
than trading instructions.  It reuses the project's existing technical
feature builder so the legacy dashboard model remains unaffected.
"""

from __future__ import annotations

import logging
from typing import Dict, Optional

import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingClassifier, RandomForestClassifier
from sklearn.metrics import accuracy_score, balanced_accuracy_score, f1_score, roc_auc_score
from sklearn.model_selection import TimeSeriesSplit
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from optimization.ml_predictor import build_features


logger = logging.getLogger(__name__)

LABELS = ("DOWN", "HOLD", "UP")


def build_multiclass_target(
    df: pd.DataFrame,
    forward_days: int = 5,
    neutral_threshold: float = 0.01,
) -> pd.Series:
    """Label a future return as DOWN, HOLD, or UP.

    ``neutral_threshold`` creates a no-material-move band. For example, with
    the default 1%, a five-day return between -1% and +1% is labelled HOLD.
    Rows whose future close is not yet known are left missing and are never
    used for training or evaluation.
    """
    if forward_days < 1:
        raise ValueError("forward_days must be at least 1.")
    if neutral_threshold < 0:
        raise ValueError("neutral_threshold cannot be negative.")

    future_return = df["Close"].shift(-forward_days).div(df["Close"]).sub(1)
    labels = pd.Series(np.nan, index=df.index, dtype="object", name="Target")
    observed = future_return.notna()
    labels.loc[observed & (future_return <= -neutral_threshold)] = "DOWN"
    labels.loc[observed & (future_return >= neutral_threshold)] = "UP"
    labels.loc[observed & future_return.between(-neutral_threshold, neutral_threshold, inclusive="neither")] = "HOLD"
    return labels


class MultiClassPredictor:
    """Technical-data classifier with chronological validation.

    The output labels describe the historical future-return bucket associated
    with a feature row. They are analytical classifications, not investment
    recommendations or forecasts of future performance.
    """

    def __init__(
        self,
        model_type: str = "rf",
        forward_days: int = 5,
        neutral_threshold: float = 0.01,
        n_splits: int = 5,
        n_estimators: int = 120,
        n_jobs: int = -1,
    ) -> None:
        self.model_type = model_type
        self.forward_days = forward_days
        self.neutral_threshold = neutral_threshold
        self.n_splits = n_splits
        self.n_estimators = n_estimators
        self.n_jobs = n_jobs
        self.pipeline_: Optional[Pipeline] = None
        self.feature_cols_: Optional[list[str]] = None
        self.cv_scores_: Dict[str, float] = {}
        # Retained only for transparent post-fit explanation. These are the
        # same pre-cutoff observations used to train the final estimator.
        self.training_features_: Optional[pd.DataFrame] = None
        self.training_target_: Optional[pd.Series] = None

    def fit(self, df: pd.DataFrame) -> "MultiClassPredictor":
        """Fit only on enriched OHLCV history supplied by the caller."""
        features = build_features(df)
        target = build_multiclass_target(df, self.forward_days, self.neutral_threshold)
        dataset = pd.concat([features, target], axis=1)
        dataset = dataset.replace([np.inf, -np.inf], np.nan).dropna()

        if len(dataset) < 60:
            raise ValueError("At least 60 clean observations are required for multiclass training.")

        X = dataset.drop(columns="Target")
        y = dataset["Target"]
        missing_classes = set(LABELS) - set(y.unique())
        if missing_classes:
            raise ValueError(
                "Training data is missing class(es): " + ", ".join(sorted(missing_classes)) +
                ". Increase history or reduce neutral_threshold."
            )

        if len(X) <= self.n_splits:
            raise ValueError("Not enough observations for the requested chronological folds.")

        self.feature_cols_ = X.columns.tolist()
        self.training_features_ = X.copy()
        self.training_target_ = y.copy()
        self.pipeline_ = Pipeline([
            ("scaler", StandardScaler()),
            ("model", self._build_estimator()),
        ])

        accuracy, balanced_accuracy, weighted_f1, auc = [], [], [], []
        for train_idx, validation_idx in TimeSeriesSplit(n_splits=self.n_splits).split(X):
            X_train, X_validation = X.iloc[train_idx], X.iloc[validation_idx]
            y_train, y_validation = y.iloc[train_idx], y.iloc[validation_idx]

            # A fold with a missing class cannot support a meaningful
            # multi-class model comparison, so skip it rather than leaking
            # future data to make the fold larger.
            if len(y_train.unique()) < 2:
                continue

            self.pipeline_.fit(X_train, y_train)
            predicted = self.pipeline_.predict(X_validation)
            accuracy.append(accuracy_score(y_validation, predicted))
            balanced_accuracy.append(balanced_accuracy_score(y_validation, predicted))
            weighted_f1.append(f1_score(y_validation, predicted, average="weighted", zero_division=0))

            probabilities = self.pipeline_.predict_proba(X_validation)
            classes = self.pipeline_.named_steps["model"].classes_
            if len(y_validation.unique()) > 1 and len(classes) > 1:
                try:
                    auc.append(roc_auc_score(y_validation, probabilities, labels=classes, multi_class="ovr", average="weighted"))
                except ValueError:
                    # Validation segments can omit a class; ROC-AUC is then
                    # undefined for an OVR comparison and is reported as N/A.
                    pass

        if not accuracy:
            raise ValueError("Chronological folds did not contain enough class variation to validate the model.")

        self.cv_scores_ = {
            "mean_accuracy": float(np.mean(accuracy)),
            "mean_balanced_accuracy": float(np.mean(balanced_accuracy)),
            "mean_weighted_f1": float(np.mean(weighted_f1)),
            "mean_ovr_auc": float(np.mean(auc)) if auc else np.nan,
            "validated_folds": float(len(accuracy)),
        }
        logger.info("Multiclass CV: balanced accuracy %.3f | weighted F1 %.3f | OVR AUC %s",
                    self.cv_scores_["mean_balanced_accuracy"],
                    self.cv_scores_["mean_weighted_f1"],
                    f"{self.cv_scores_['mean_ovr_auc']:.3f}" if auc else "N/A")

        self.pipeline_.fit(X, y)
        return self

    def analyze(self, df: pd.DataFrame) -> pd.DataFrame:
        """Return historical-pattern class probabilities for valid feature rows."""
        if self.pipeline_ is None or self.feature_cols_ is None:
            raise RuntimeError("Call fit() before analyze().")

        features = build_features(df).replace([np.inf, -np.inf], np.nan).dropna()
        features = features.reindex(columns=self.feature_cols_)
        if features.empty:
            return pd.DataFrame(index=features.index)

        probabilities = self.pipeline_.predict_proba(features)
        classes = self.pipeline_.named_steps["model"].classes_
        result = pd.DataFrame(index=features.index)
        for class_index, label in enumerate(classes):
            result[f"ML_Prob_{label.title()}"] = probabilities[:, class_index]
        result["ML_Historical_Pattern"] = self.pipeline_.predict(features)
        return result

    def feature_importance(self) -> pd.DataFrame:
        """Return tree feature importance, ordered highest first."""
        if self.pipeline_ is None or self.feature_cols_ is None:
            raise RuntimeError("Model not fitted.")
        model = self.pipeline_.named_steps["model"]
        if not hasattr(model, "feature_importances_"):
            raise ValueError("Selected model does not expose feature importance.")
        return pd.DataFrame({"feature": self.feature_cols_, "importance": model.feature_importances_}).sort_values(
            "importance", ascending=False
        )

    def cv_summary(self) -> Dict[str, float]:
        return self.cv_scores_.copy()

    def _build_estimator(self):
        if self.model_type == "rf":
            return RandomForestClassifier(
                # The model is fitted once per time-series fold and once on
                # all history. A moderate default keeps local validation fast;
                # increase ``n_estimators`` for a later, controlled experiment.
                n_estimators=self.n_estimators,
                max_depth=7,
                min_samples_leaf=15,
                class_weight="balanced_subsample",
                random_state=42,
                n_jobs=self.n_jobs,
            )
        if self.model_type == "gb":
            return GradientBoostingClassifier(
                n_estimators=150,
                max_depth=3,
                learning_rate=0.05,
                subsample=0.8,
                random_state=42,
            )
        raise ValueError(f"Unknown model_type: {self.model_type}")
