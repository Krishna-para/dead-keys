import { HttpError } from '../utils/httpError.js';
import { MODES } from '../utils/validators.js';
import { getLevel } from '../utils/levels.js';
import { avatarOf } from '../models/account.model.js';

// Each ranking is worked out at most once every few seconds and shared by every visitor,
// so a busy leaderboard costs one query, not one per page view.
const CACHE_MS = 5_000;
export const BOARDS = ['all', 'week', 'races'];

/** Monday 00:00 UTC of this week, in ms. */
export function weekStart(now = Date.now()) {
  const d = new Date(now);
  const daysSinceMonday = (d.getUTCDay() + 6) % 7;
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - daysSinceMonday);
}

// Visitors arriving while a ranking is being worked out share that same query instead of starting their own.
function ranking(app, board, mode) {
  const cache = (app.locals.leaderboardCache ||= new Map());
  const key = `${board}:${mode}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.rows;
  const { runs } = app.locals.models;
  const rows = board === 'week' ? runs.weekly(mode, weekStart()) : board === 'races' ? runs.raceWins() : runs.ranking(mode);
  cache.set(key, { at: Date.now(), rows });
  rows.catch(() => cache.delete(key)); // a failed query is not kept
  return rows;
}

const round = (n) => Math.round(n * 10) / 10;
function publicRow(r, rank, board, mode, you) {
  const row = { rank, name: r.name, avatar: avatarOf(r), wpm: round(r.wpm), isYou: you };
  if (board === 'races') return { ...row, wins: r.wins, races: r.races };
  if (board === 'week') return { ...row, accuracy: round(r.accuracy), runs: r.runs };
  return { ...row, level: r.level, levelName: r.level > 0 ? getLevel(r.level, mode).name : null, accuracy: round(r.accuracy), runs: r.runs };
}

/**
 * GET /api/leaderboard?board=all|week|races&mode=words&limit=50   (signed-in players only)
 * { board, mode, total, rows: [top players], you: your own row (even outside the top) or null, resetsAt? }
 */
export async function getLeaderboard(req, res) {
  if (!req.account) throw new HttpError(401, 'Only signed-in players can see the leaderboard.');
  const board = req.query.board || 'all';
  if (!BOARDS.includes(board)) throw new HttpError(400, `"board" must be one of ${BOARDS.join(', ')}`);
  const mode = req.query.mode || 'words';
  if (!MODES.includes(mode)) throw new HttpError(400, `"mode" must be one of ${MODES.join(', ')}`);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 100);

  const all = await ranking(req.app, board, mode);
  const me = req.account.id;
  const rows = all.slice(0, limit).map((r, i) => publicRow(r, i + 1, board, mode, r.playerId === me));
  const mine = all.findIndex((r) => r.playerId === me);
  res.json({
    board,
    mode: board === 'races' ? null : mode,
    total: all.length,
    rows,
    you: mine >= 0 ? publicRow(all[mine], mine + 1, board, mode, true) : null,
    ...(board === 'week' ? { resetsAt: weekStart() + 7 * 24 * 60 * 60 * 1000 } : {}),
  });
}
