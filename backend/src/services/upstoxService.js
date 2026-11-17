
import axios from 'axios';
import { env } from '../config/env.js';
import { TTLCache } from '../utils/ttlCache.js';
import { AppError } from '../utils/AppError.js';

const UPSTOX_BASE_URL = env.UPSTOX_BASE_URL || 'https://api.upstox.com/v2';
const cache = new TTLCache(env.QUOTE_CACHE_TTL_SECONDS || 60);

export const upstoxService = {
  /**
   * Helper to check access token availability
   */
  _verifyToken() {
    if (!env.UPSTOX_ACCESS_TOKEN) {
      throw new AppError(
        'Upstox Access Token is missing in environment variables (.env).',
        502,
        'UPSTREAM_AUTH_FAILED'
      );
    }
  },

  /**
   * Search stock symbols using Upstox Instrument Search API
   */
  async searchSymbols(query, { limit = 10 } = {}) {
    this._verifyToken();
    try {
      const response = await axios.get(`${UPSTOX_BASE_URL}/instruments/search`, {
        headers: {
          'Accept': 'application/json',
          'Authorization': `Bearer ${env.UPSTOX_ACCESS_TOKEN}`,
        },
        params: {
          query: query, // Upstox expects 'query' parameter
          records: limit,
        },
      });

      const results = response.data?.data || [];
      const formatted = results.map((item) => ({
        symbol: item.trading_symbol || item.name || query,
        instrument_key: item.instrument_key,
        name: item.name || item.trading_symbol || query,
        exchange: item.exchange || 'NSE',
        type: item.instrument_type || 'Common Stock',
      }));

      return { data: formatted, cached: false };
    } catch (error) {
      this._handleError(error, 'searchSymbols');
    }
  },

  /**
   * Resolve plain ticker symbol (e.g. RELIANCE) to an Upstox instrument_key
   */
  async _resolveInstrumentKey(symbol, exchange = 'NSE') {
    if (symbol.includes('|') || symbol.includes(':')) {
      return symbol;
    }

    const searchResult = await this.searchSymbols(symbol, { limit: 5 });
    const match = searchResult.data.find(
      (item) => item.symbol.toUpperCase() === symbol.toUpperCase()
    ) || searchResult.data[0];

    if (match && match.instrument_key) {
      return match.instrument_key;
    }

    // Fallback instrument key construct
    return `${exchange}_EQ|${symbol}`;
  },

  /**
   * Fetch market quote for a symbol
   */
  async getQuote(symbol, { exchange = 'NSE' } = {}) {
    this._verifyToken();
    const cacheKey = `quote:${symbol}:${exchange}`;
    const cachedData = cache.get(cacheKey);
    if (cachedData) return { data: cachedData, cached: true };

    try {
      const instrumentKey = await this._resolveInstrumentKey(symbol, exchange);

      const response = await axios.get(`${UPSTOX_BASE_URL}/market-quote/quotes`, {
        headers: {
          'Accept': 'application/json',
          'Authorization': `Bearer ${env.UPSTOX_ACCESS_TOKEN}`,
        },
        params: {
          instrument_key: instrumentKey,
        },
      });

      const quotesMap = response.data?.data || {};
      const key = Object.keys(quotesMap)[0];
      const rawQuote = quotesMap[key];

      if (!rawQuote) {
        throw new AppError(
          `Stock symbol '${symbol}' (${instrumentKey}) not found on Upstox.`,
          404,
          'SYMBOL_NOT_FOUND'
        );
      }

      const lastPrice = rawQuote.last_price || 0;
      const prevClose = rawQuote.ohlc?.close || lastPrice;
      const change = lastPrice - prevClose;
      const percentChange = prevClose ? ((change / prevClose) * 100).toFixed(2) : '0.00';

      const formattedQuote = {
        symbol: rawQuote.trading_symbol || symbol,
        name: rawQuote.symbol_name || symbol,
        close: lastPrice,
        open: rawQuote.ohlc?.open || 0,
        high: rawQuote.ohlc?.high || 0,
        low: rawQuote.ohlc?.low || 0,
        previous_close: prevClose,
        volume: rawQuote.volume || 0,
        change: Number(change.toFixed(2)),
        percent_change: percentChange,
      };

      cache.set(cacheKey, formattedQuote);
      return { data: formattedQuote, cached: false };
    } catch (error) {
      this._handleError(error, 'getQuote');
    }
  },

  /**
   * Fetch historical candles
   */
  async getTimeSeries(symbol, { interval = '1day', outputsize = 90, exchange = 'NSE' } = {}) {
    this._verifyToken();
    try {
      const instrumentKey = await this._resolveInstrumentKey(symbol, exchange);

      const intervalMap = {
        '1day': 'day',
        '1h': '60minute',
        '30min': '30minute',
        '15min': '15minute',
        '5min': '1minute',
      };
      const upstoxInterval = intervalMap[interval] || 'day';

      const response = await axios.get(
        `${UPSTOX_BASE_URL}/historical-candle/intraday/${encodeURIComponent(instrumentKey)}/${upstoxInterval}`,
        {
          headers: {
            'Accept': 'application/json',
            'Authorization': `Bearer ${env.UPSTOX_ACCESS_TOKEN}`,
          },
        }
      );

      const candles = response.data?.data?.candles || [];
      const values = candles.slice(0, outputsize).map((c) => ({
        datetime: c[0],
        open: c[1],
        high: c[2],
        low: c[3],
        close: c[4],
        volume: c[5],
      }));

      return {
        data: {
          meta: { symbol, interval },
          values,
        },
        cached: false,
      };
    } catch (error) {
      this._handleError(error, 'getTimeSeries');
    }
  },

  /**
   * Centralized Error Handler
   */
  /**
   * Centralized Error Handler
   */
  _handleError(error, context = '') {
    if (error instanceof AppError) throw error;

    const status = error.response?.status;
    const errorData = error.response?.data;
    const message = errorData?.errors?.[0]?.message || error.message;

    // Print detailed error to terminal for debugging
    console.error(`\n--- [Upstox API Error in ${context}] ---`);
    console.error('HTTP Status:', status);
    console.error('Response Data:', JSON.stringify(errorData, null, 2));
    console.error('----------------------------------------\n');

    if (status === 401 || status === 403) {
      throw new AppError('Upstox Access Token is invalid or expired.', 502, 'UPSTREAM_AUTH_FAILED');
    }
    if (status === 429) {
      throw new AppError('Upstox rate limit exceeded.', 429, 'UPSTREAM_RATE_LIMITED');
    }

    throw new AppError(message || 'Failed to fetch data from Upstox API.', status || 500, 'UPSTREAM_ERROR');
  },
};
