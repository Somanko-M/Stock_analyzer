// In development Vite proxies this to the unified Express/Prisma backend.
// In production set VITE_API_BASE_URL to the backend's public origin.
const API_BASE_URL = `${import.meta.env.VITE_API_BASE_URL || ''}/api/v1`;
let sessionToken = localStorage.getItem('market_lens_session');

export function setSessionToken(token) {
  sessionToken = token || null;
  if (sessionToken) localStorage.setItem('market_lens_session', sessionToken);
  else localStorage.removeItem('market_lens_session');
}

async function request(path, options) {
  const response = await fetch(`${API_BASE_URL}${path}`, { headers: { 'Content-Type': 'application/json', ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}), ...(options?.headers || {}) }, ...options });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body?.error?.message || `API request failed: ${response.status}`);
  }
  return response.json();
}

export const api = {
  register: (email, password) => request('/auth/register', { method: 'POST', body: JSON.stringify({ email, password }) }),
  login: (email, password) => request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  me: () => request('/auth/me'),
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
