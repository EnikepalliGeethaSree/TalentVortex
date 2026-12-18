// Session helpers shared by route guards, auth page and landing page.

export const ROLE_HOME = {
  client: '/portal/client',
  freelancer: '/portal/freelancer',
  admin: '/portal/admin'
};

export const homeForRole = (role) => ROLE_HOME[role] || '/gigs';

// Decode a JWT payload without any library. Returns null on malformed tokens.
const decodePayload = (token) => {
  try {
    const part = token.split('.')[1];
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    return JSON.parse(atob(padded));
  } catch {
    return null;
  }
};

export const isTokenValid = (token) => {
  if (!token) return false;
  const payload = decodePayload(token);
  if (!payload) return false;
  if (typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now()) return false;
  return true;
};

export const clearSession = () => {
  ['vortex_token', 'vortex_role', 'vortex_name', 'vortex_wallet'].forEach((k) => localStorage.removeItem(k));
};
