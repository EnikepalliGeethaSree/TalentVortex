import axios from 'axios';

export const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:5001/api/v1';

export const authHeaders = () => {
  const token = localStorage.getItem('vortex_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

export const apiErrorMessage = (err, fallback = 'Request failed.') =>
  err?.response?.data?.error || err?.response?.data?.message || err?.message || fallback;

/**
 * Identify the current user. Prefers GET /auth/me (Bearer token); falls back to the
 * legacy wallet lookup when the endpoint does not exist (404).
 */
export const fetchCurrentUser = async () => {
  try {
    const res = await axios.get(`${API_BASE}/auth/me`, { headers: authHeaders() });
    return res.data;
  } catch (err) {
    if (err?.response?.status !== 404) throw err;
    const wallet = localStorage.getItem('vortex_wallet');
    if (!wallet) throw err;
    const res = await axios.get(`${API_BASE}/users/${wallet}`);
    return res.data;
  }
};
