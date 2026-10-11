const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:3001';

async function request(path, options) {
  const response = await fetch(`${API_BASE_URL}${path}`, { headers: { 'Content-Type': 'application/json' }, ...options });
  if (!response.ok) throw new Error(`API request failed: ${response.status}`);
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
