// All calls to the Express server live here.
// In development Vite forwards /api to http://localhost:4000 (see vite.config.js).
const BASE = import.meta.env.VITE_API_URL || '/api';
const ID_KEY = 'tn.playerId';

/**
 * The guest player id, created once per browser. Signed-in players are recognised by a session cookie instead
 * (the browser sends it automatically); the guest id then only says which guest progress to bring into the account.
 */
export function getPlayerId() {
  try {
    let id = localStorage.getItem(ID_KEY);
    if (!id) {
      id = makeId();
      localStorage.setItem(ID_KEY, id);
    }
    return id;
  } catch {
    return (getPlayerId.fallback ||= makeId()); // storage blocked: id lasts until the page closes
  }
}

/** After signing out, this browser starts again as a new guest. */
export function newGuestId() {
  try {
    localStorage.setItem(ID_KEY, makeId());
  } catch {
    getPlayerId.fallback = makeId();
  }
}

function makeId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID(); // only in secure contexts (https/localhost)
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function request(path, { method = 'GET', body, raw } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': raw ? raw.type || 'image/jpeg' : 'application/json', 'X-Player-Id': getPlayerId() },
    body: raw || (body ? JSON.stringify(body) : undefined),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status; // 401 = needs signing in
    throw err;
  }
  return data;
}

export const api = {
  getProgress: () => request('/progress'),
  postRun: (run) => request('/runs', { method: 'POST', body: run }),
  resetProgress: () => request('/progress', { method: 'DELETE' }),
  setName: (name) => request('/player', { method: 'PUT', body: { name } }),
  getLeaderboard: (board, mode) => request(`/leaderboard?board=${board}&mode=${encodeURIComponent(mode)}`),

  // accounts
  getConfig: () => request('/config'),
  getMe: () => request('/auth/me'),
  signInWithGoogle: (credential) => request('/auth/google', { method: 'POST', body: { credential } }),
  signOut: () => request('/auth/logout', { method: 'POST' }),
  checkCallsign: (name) => request(`/callsign?name=${encodeURIComponent(name)}`),
  updateMe: (fields) => request('/me', { method: 'PUT', body: fields }),
  deleteMe: () => request('/me', { method: 'DELETE' }),
  uploadPicture: (blob) => request('/me/picture', { method: 'PUT', raw: blob }),
  deletePicture: () => request('/me/picture', { method: 'DELETE' }),
  getProfile: (name) => request(`/players/${encodeURIComponent(name)}`),
  reportPicture: (name) => request(`/players/${encodeURIComponent(name)}/report`, { method: 'POST' }),
  removePicture: (name) => request(`/players/${encodeURIComponent(name)}/picture`, { method: 'DELETE' }),
};
