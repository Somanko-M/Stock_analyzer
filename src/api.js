// Use the frontend origin by default (Vite proxies /api in development and a
// same-origin reverse proxy can be used in production). Override only when
// the deployed API intentionally lives on a separate public origin.
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

async function request(path, options) {
  const response = await fetch(`${API_BASE_URL}${path}`, { headers: { 'Content-Type': 'application/json' }, ...options });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || `API request failed: ${response.status}`);
  }
  return response.json();
}

export const api = {
  getStocks: () => request('/api/stocks'),
  getWatchlist: () => request('/api/watchlist'),
  addToWatchlist: (ticker) => request('/api/watchlist', { method: 'POST', body: JSON.stringify({ ticker }) }),
  removeFromWatchlist: (ticker) => request(`/api/watchlist/${ticker}`, { method: 'DELETE' }),
  getAnalysis: (ticker) => request(`/api/stocks/${ticker}/analysis`),
  getIndicators: (ticker) => request(`/api/stocks/${ticker}/indicators`),
  getPriceHistory: (ticker) => request(`/api/stocks/${ticker}/price-history`),
};
