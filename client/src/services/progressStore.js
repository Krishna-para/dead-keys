// Local copy of the player's progress: a cache, and the fallback when the server is not reachable.
import { emptyLevels, isCleared } from '../data/levels.js';

const KEY = 'tn.progress.v2';
const DECAY_AFTER = 500;
const DECAY_FACTOR = 0.6;

// levels: highest level cleared per mode. levelCleared: the best of those (unlocks characters and weapons).
export const emptyTotals = () => ({ runs: 0, kills: 0, seconds: 0, bestWpm: 0, bestAccuracy: 0, levelCleared: 0, levels: emptyLevels(), bestWpmByMode: emptyLevels() });

export const emptyProgress = () => ({ player: null, totals: emptyTotals(), keys: {}, history: [] });

export function loadLocalProgress() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (raw?.totals && raw?.keys && Array.isArray(raw?.history)) {
      // a cache from the old 10-level path has no per-mode levels; the server's copy replaces it when online
      if (!raw.totals.levels) raw.totals = { ...raw.totals, levelCleared: 0 };
      const levels = { ...emptyLevels(), ...raw.totals.levels };
      const bestWpmByMode = { ...emptyLevels(), ...raw.totals.bestWpmByMode };
      return { ...raw, totals: { ...emptyTotals(), ...raw.totals, levels, bestWpmByMode } };
    }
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

export { isCleared }; // the same rule the server uses (shared/levels.js)

/** Applies a run locally (used when the server cannot be reached). */
export function mergeRun(progress, run) {
  const cleared = isCleared(run);
  const t = { ...emptyTotals(), ...progress.totals };
  t.levels = { ...emptyLevels(), ...t.levels };
  t.bestWpmByMode = { ...emptyLevels(), ...t.bestWpmByMode, [run.mode]: Math.max(t.bestWpmByMode?.[run.mode] || 0, run.wpm) };
  t.runs += 1;
  t.kills += run.kills;
  t.seconds += run.duration;
  t.bestWpm = Math.max(t.bestWpm, run.wpm);
  if (run.correct >= 30) t.bestAccuracy = Math.max(t.bestAccuracy, run.accuracy);
  if (cleared) {
    t.levels[run.mode] = Math.max(t.levels[run.mode] || 0, run.level);
    t.levelCleared = Math.max(t.levelCleared, run.level);
  }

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
