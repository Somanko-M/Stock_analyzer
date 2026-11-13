// In development Vite proxies this to the unified Express/Prisma backend.
// In production set VITE_API_BASE_URL to the backend's public origin.
const API_BASE_URL = `${import.meta.env.VITE_API_BASE_URL || ''}/api/v1`;

async function request(path, options) {
  const response = await fetch(`${API_BASE_URL}${path}`, { headers: { 'Content-Type': 'application/json' }, ...options });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || `API request failed: ${response.status}`);
  }
  return response.json();
}

export const api = {
  getStocks: () => request('/stocks'),
  getWatchlist: async () => {
    const response = await request('/watchlist');
    return { data: response.data, tickers: response.data.map((item) => item.symbol) };
  },
  addToWatchlist: async (ticker) => { await request('/watchlist', { method: 'POST', body: JSON.stringify({ symbol: ticker }) }); return api.getWatchlist(); },
  removeFromWatchlist: async (ticker) => { await request(`/watchlist/${ticker}`, { method: 'DELETE' }); return api.getWatchlist(); },
  getAnalysis: (ticker) => request(`/stocks/${ticker}/analysis`),
  getIndicators: (ticker) => request(`/stocks/${ticker}/indicators`),
  getPriceHistory: (ticker) => request(`/stocks/${ticker}/price-history`),
};
