"""
indicators/technical_indicators.py
-----------------------------------
Indicator engine using the `ta` library (pandas-ta replacement).
Every indicator is a pure function: (DataFrame) -> Series / DataFrame.
"""

import pandas as pd
import numpy as np
import ta
from typing import Optional
import logging

logger = logging.getLogger(__name__)


def simple_moving_average(df, period=20, column="Close"):
    sma = df[column].rolling(window=period, min_periods=period).mean()
    sma.name = f"SMA_{period}"
    return sma


def exponential_moving_average(df, period=20, column="Close"):
    ema = df[column].ewm(span=period, adjust=False).mean()
    ema.name = f"EMA_{period}"
    return ema


def macd(df, fast=12, slow=26, signal=9, column="Close"):
    macd_ind = ta.trend.MACD(df[column], window_fast=fast,
                              window_slow=slow, window_sign=signal)
    result = pd.DataFrame(index=df.index)
    result["MACD"]        = macd_ind.macd()
    result["MACD_Signal"] = macd_ind.macd_signal()
    result["MACD_Hist"]   = macd_ind.macd_diff()
    return result


def rsi(df, period=14, column="Close"):
    result = ta.momentum.RSIIndicator(df[column], window=period).rsi()
    result.name = f"RSI_{period}"
    return result


def stochastic(df, k_period=14, d_period=3, smooth_k=3):
    stoch = ta.momentum.StochasticOscillator(
        df["High"], df["Low"], df["Close"],
        window=k_period, smooth_window=d_period
    )
    result = pd.DataFrame(index=df.index)
    result["Stoch_K"] = stoch.stoch()
    result["Stoch_D"] = stoch.stoch_signal()
    return result


def bollinger_bands(df, period=20, std_dev=2.0, column="Close"):
    bb = ta.volatility.BollingerBands(df[column], window=period, window_dev=std_dev)
    result = pd.DataFrame(index=df.index)
    result["BB_Upper"]  = bb.bollinger_hband()
    result["BB_Middle"] = bb.bollinger_mavg()
    result["BB_Lower"]  = bb.bollinger_lband()
    result["BB_Width"]  = bb.bollinger_wband()
    result["BB_%B"]     = bb.bollinger_pband()
    return result


def average_true_range(df, period=14):
    result = ta.volatility.AverageTrueRange(
        df["High"], df["Low"], df["Close"], window=period
    ).average_true_range()
    result.name = f"ATR_{period}"
    return result


def vwap(df):
    typical_price = (df["High"] + df["Low"] + df["Close"]) / 3
    tpv = typical_price * df["Volume"]
    result = tpv.rolling(20).sum() / df["Volume"].rolling(20).sum()
    result.name = "VWAP"
    return result


def on_balance_volume(df):
    result = ta.volume.OnBalanceVolumeIndicator(
        df["Close"], df["Volume"]
    ).on_balance_volume()
    result.name = "OBV"
    return result


def volume_sma(df, period=20):
    vsma = df["Volume"].rolling(window=period).mean()
    vsma.name = f"Vol_SMA_{period}"
    return vsma


class IndicatorEngine:
    def __init__(self, config=None):
        cfg = config or {}
        self.sma_periods = cfg.get("sma_periods",  [20, 50, 200])
        self.ema_periods = cfg.get("ema_periods",  [12, 26])
        self.rsi_period  = cfg.get("rsi_period",   14)
        self.macd_params = cfg.get("macd_params",  {"fast": 12, "slow": 26, "signal": 9})
        self.bb_params   = cfg.get("bb_params",    {"period": 20, "std_dev": 2.0})
        self.atr_period  = cfg.get("atr_period",   14)

    def add_all(self, df):
        out = df.copy()

        for p in self.sma_periods:
            out[f"SMA_{p}"] = simple_moving_average(df, p)
        for p in self.ema_periods:
            out[f"EMA_{p}"] = exponential_moving_average(df, p)

        out[f"RSI_{self.rsi_period}"] = rsi(df, self.rsi_period)

        _macd = macd(df, **self.macd_params)
        out = pd.concat([out, _macd], axis=1)

        _bb = bollinger_bands(df, **self.bb_params)
        out = pd.concat([out, _bb], axis=1)

        out[f"ATR_{self.atr_period}"] = average_true_range(df, self.atr_period)
        out["VWAP"]       = vwap(df)
        out["OBV"]        = on_balance_volume(df)
        out["Vol_SMA_20"] = volume_sma(df)

        return out

    def add_selected(self, df, indicators):
        out = df.copy()
        mapping = {
            "sma":  lambda: [simple_moving_average(df, p) for p in self.sma_periods],
            "ema":  lambda: [exponential_moving_average(df, p) for p in self.ema_periods],
            "rsi":  lambda: [rsi(df, self.rsi_period)],
            "macd": lambda: [macd(df, **self.macd_params)],
            "bb":   lambda: [bollinger_bands(df, **self.bb_params)],
            "atr":  lambda: [average_true_range(df, self.atr_period)],
            "vwap": lambda: [vwap(df)],
            "obv":  lambda: [on_balance_volume(df)],
        }
        for name in indicators:
            if name.lower() in mapping:
                for series_or_df in mapping[name.lower()]():
                    if isinstance(series_or_df, pd.DataFrame):
                        out = pd.concat([out, series_or_df], axis=1)
                    else:
                        out[series_or_df.name] = series_or_df
        return out