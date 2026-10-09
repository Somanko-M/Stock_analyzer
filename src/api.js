// const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:3001';
// const STOCK_API = 'http://65.0.104.9';
// async function request(path, options) {
//   const response = await fetch(`${API_BASE_URL}${path}`, { headers: { 'Content-Type': 'application/json' }, ...options });
//   if (!response.ok) throw new Error(`API request failed: ${response.status}`);
//   return response.json();
// }

// export const api = {
//   getStocks: () => request('/api/stocks'),
//   getWatchlist: () => request('/api/watchlist'),
//   addToWatchlist: (ticker) => request('/api/watchlist', { method: 'POST', body: JSON.stringify({ ticker }) }),
//   removeFromWatchlist: (ticker) => request(`/api/watchlist/${ticker}`, { method: 'DELETE' }),
//   getAnalysis: (ticker) => request(`/api/stocks/${ticker}/analysis`),
//   getIndicators: (ticker) => request(`/api/stocks/${ticker}/indicators`),
//   getPriceHistory: (ticker) => request(`/api/stocks/${ticker}/price-history`),
//   getQuotes: (symbols) => request(`/api/quotes?symbols=${symbols.join(',')}`),
// };
// src/api.js

const API_BASE = `${import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000'}/api/v1`;

async function request(path, options = {}) {
  const config = {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  };

  const response = await fetch(`${API_BASE}${path}`, config);
  const body = await response.json().catch(() => null);

  if (!response.ok) {
    const error = new Error(body?.error?.message || `Request failed (${response.status})`);
    error.status = response.status;
    error.code = body?.error?.code;
    throw error;
  }

  return body; // Returns { data: ..., meta: { ... } }
}

export const stockApi = {
  // Health status check
  getHealth: () => request('/health'),

  // Search stock symbols (Upstox proxy)
  searchStocks: (query) => request(`/stocks/search?q=${encodeURIComponent(query)}`),

  // Get real-time stock quote
  getQuote: (symbol, exchange) => {
    const query = exchange ? `?exchange=${encodeURIComponent(exchange)}` : '';
    return request(`/stocks/quote/${encodeURIComponent(symbol)}${query}`);
  },

  // Get historical candlestick chart data
  getTimeSeries: (symbol, interval = '1day', outputsize = 90) => {
    return request(`/stocks/timeseries/${encodeURIComponent(symbol)}?interval=${interval}&outputsize=${outputsize}`);
  },

  // Fetch user's saved watchlist from trading_db
  getWatchlist: () => request('/watchlist'),

  // Add stock symbol to trading_db
  addToWatchlist: (symbol) =>
    request('/watchlist', {
      method: 'POST',
      body: JSON.stringify({ symbol }),
    }),

  // Remove stock symbol from trading_db
  removeFromWatchlist: (symbol) =>
    request(`/watchlist/${encodeURIComponent(symbol)}`, {
      method: 'DELETE',
    }),
};