// Local copy of the player's progress: a cache, and the fallback when the server is not reachable.
import { CLEAR_ACCURACY, getLevel } from '../data/levels.js';

const KEY = 'tn.progress.v2';
const DECAY_AFTER = 500;
const DECAY_FACTOR = 0.6;

export const emptyTotals = () => ({ runs: 0, kills: 0, seconds: 0, bestWpm: 0, bestAccuracy: 0, levelCleared: 0 });

export const emptyProgress = () => ({ player: null, totals: emptyTotals(), keys: {}, history: [] });

export function loadLocalProgress() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (raw?.totals && raw?.keys && Array.isArray(raw?.history)) return { ...raw, totals: { ...emptyTotals(), ...raw.totals } };
  } catch {
    /* ignore corrupted data */
  }
  return emptyProgress();
}

export function saveLocalProgress(progress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(progress));
  } catch {
    /* storage full or blocked */
  }
}

/** Same rule as the server (server/src/utils/levels.js). */
export function isCleared(run) {
  const longEnough = run.session === 'endless' ? run.duration >= 60 : run.completed;
  return longEnough && run.accuracy >= CLEAR_ACCURACY && run.wpm >= getLevel(run.level).wpm;
}

/** Applies a run locally (used when the server cannot be reached). */
export function mergeRun(progress, run) {
  const cleared = isCleared(run);
  const t = { ...emptyTotals(), ...progress.totals };
  t.runs += 1;
  t.kills += run.kills;
  t.seconds += run.duration;
  t.bestWpm = Math.max(t.bestWpm, run.wpm);
  if (run.correct >= 30) t.bestAccuracy = Math.max(t.bestAccuracy, run.accuracy);
  if (cleared) t.levelCleared = Math.max(t.levelCleared, run.level);

  const keys = { ...progress.keys };
  for (const [k, s] of Object.entries(run.keys)) {
    const old = keys[k] || { a: 0, e: 0, t: 0, n: 0 };
    keys[k] = { a: old.a + s.a, e: old.e + s.e, t: old.t + s.t, n: old.n + s.n };
    if (keys[k].a > DECAY_AFTER) for (const f of ['a', 'e', 't', 'n']) keys[k][f] *= DECAY_FACTOR;
  }

  const entry = {
    id: Date.now(), createdAt: Date.now(), mode: run.mode, session: run.session, level: run.level, cleared,
    score: run.score, wpm: run.wpm, accuracy: run.accuracy, maxCombo: run.maxCombo, kills: run.kills,
  };
  return { cleared, ...progress, totals: t, keys, history: [...progress.history, entry].slice(-30) };
}
