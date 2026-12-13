// All calls to the Express server live here.
// In development Vite forwards /api to http://localhost:4000 (see vite.config.js).
const BASE = import.meta.env.VITE_API_URL || '/api';
const ID_KEY = 'tn.playerId';

/** Anonymous player id, created once per browser. */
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

function makeId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID(); // only in secure contexts (https/localhost)
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function request(path, { method = 'GET', body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-Player-Id': getPlayerId() },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const api = {
  getProgress: () => request('/progress'),
  postRun: (run) => request('/runs', { method: 'POST', body: run }),
  resetProgress: () => request('/progress', { method: 'DELETE' }),
  setName: (name) => request('/player', { method: 'PUT', body: { name } }),
  getLeaderboard: (mode) => request(`/leaderboard?mode=${encodeURIComponent(mode)}`),
};
