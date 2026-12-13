import { HttpError } from './httpError.js';
import { MAX_LEVEL } from './levels.js';

export const MODES = ['words', 'sentences', 'quotes', 'code'];
export const SESSIONS = ['30', '60', '120', 'endless'];

const PLAYER_ID = /^[A-Za-z0-9_-]{16,64}$/;
export const isValidPlayerId = (id) => typeof id === 'string' && PLAYER_ID.test(id);

function num(body, field, min, max, { int = false } = {}) {
  const v = body[field];
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) {
    throw new HttpError(400, `"${field}" must be a number between ${min} and ${max}`);
  }
  return int ? Math.round(v) : v;
}

/** Validates and cleans the body of POST /api/runs. */
export function validateRun(body) {
  if (!body || typeof body !== 'object') throw new HttpError(400, 'Body must be a JSON object');
  if (!MODES.includes(body.mode)) throw new HttpError(400, `"mode" must be one of ${MODES.join(', ')}`);
  if (!SESSIONS.includes(body.session)) throw new HttpError(400, `"session" must be one of ${SESSIONS.join(', ')}`);
  if (typeof body.completed !== 'boolean') throw new HttpError(400, '"completed" must be true or false');

  const run = {
    mode: body.mode,
    session: body.session,
    completed: body.completed,
    level: num(body, 'level', 1, MAX_LEVEL, { int: true }),
    score: num(body, 'score', 0, 10_000_000, { int: true }),
    wpm: num(body, 'wpm', 0, 400),
    accuracy: num(body, 'accuracy', 0, 100),
    maxCombo: num(body, 'maxCombo', 0, 100_000, { int: true }),
    kills: num(body, 'kills', 0, 100_000, { int: true }),
    duration: num(body, 'duration', 0, 86_400),
    correct: num(body, 'correct', 0, 1_000_000, { int: true }),
    wrong: num(body, 'wrong', 0, 1_000_000, { int: true }),
    keys: {},
  };

  const keys = body.keys ?? {};
  if (typeof keys !== 'object' || Array.isArray(keys)) throw new HttpError(400, '"keys" must be an object');
  const entries = Object.entries(keys);
  if (entries.length > 128) throw new HttpError(400, '"keys" has too many entries');
  for (const [key, k] of entries) {
    if ([...key].length !== 1) throw new HttpError(400, 'Each key must be a single character');
    if (!k || typeof k !== 'object') throw new HttpError(400, `Bad stats for key "${key}"`);
    const { a, e, t, n } = k;
    const ok = [a, e, t, n].every((x) => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= 1_000_000);
    if (!ok || e > a || n > a) throw new HttpError(400, `Bad stats for key "${key}"`);
    run.keys[key] = { a, e, t, n };
  }
  return run;
}

/** Validates a display name for the leaderboard. */
export function validateName(body) {
  const raw = typeof body?.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : '';
  if (raw.length < 2 || raw.length > 20) throw new HttpError(400, 'Name must be 2 to 20 characters');
  if (!/^[\p{L}\p{N} _-]+$/u.test(raw)) {
    throw new HttpError(400, 'Name can only contain letters, numbers, spaces, "_" and "-"');
  }
  return raw;
}
