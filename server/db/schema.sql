CREATE TABLE IF NOT EXISTS stocks (
  ticker              TEXT PRIMARY KEY,
  name                TEXT NOT NULL,
  price               REAL NOT NULL,
  change_percent      REAL NOT NULL,
  condition           TEXT NOT NULL,
  setup_quality_band  TEXT NOT NULL,
  setup_quality_label TEXT NOT NULL,
  risk_level          TEXT NOT NULL,
  volatility          TEXT NOT NULL,
  alert               TEXT NOT NULL,
  updated_at          TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS candles (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  stock_ticker TEXT NOT NULL,
  date         TEXT NOT NULL,
  open         REAL NOT NULL,
  high         REAL NOT NULL,
  low          REAL NOT NULL,
  close        REAL NOT NULL,
  volume       INTEGER NOT NULL,
  FOREIGN KEY (stock_ticker) REFERENCES stocks(ticker)
);
CREATE INDEX IF NOT EXISTS idx_candles_ticker ON candles(stock_ticker);

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name          TEXT,
  created_at    TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS watchlist_items (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id      INTEGER NOT NULL,
  stock_ticker TEXT NOT NULL,
  added_at     TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (stock_ticker) REFERENCES stocks(ticker),
  UNIQUE(user_id, stock_ticker)
);