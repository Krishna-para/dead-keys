import { HttpError } from '../utils/httpError.js';
import { MODES } from '../utils/validators.js';
import { getLevel } from '../utils/levels.js';

// The full ranking of a mode is worked out at most once every few seconds and shared by every visitor,
// so a busy leaderboard costs one query, not one per page view.
const CACHE_MS = 5_000;

// Visitors arriving while the ranking is being worked out share that same query instead of starting their own.
function rankingFor(app, mode) {
  const cache = (app.locals.leaderboardCache ||= new Map());
  const hit = cache.get(mode);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.rows;
  const rows = app.locals.models.runs.ranking(mode);
  cache.set(mode, { at: Date.now(), rows });
  rows.catch(() => cache.delete(mode)); // a failed query is not kept
  return rows;
}

const publicRow = (r, rank, mode, you) => ({
  rank,
  name: r.name,
  level: r.level,
  levelName: r.level > 0 ? getLevel(r.level, mode).name : null,
  wpm: Math.round(r.wpm * 10) / 10,
  accuracy: Math.round(r.accuracy * 10) / 10,
  runs: r.runs,
  isYou: you,
});

/**
 * GET /api/leaderboard?mode=words&limit=50
 * { mode, total, rows: [top players], you: your own row (even outside the top), or null }
 */
export async function getLeaderboard(req, res) {
  const mode = req.query.mode || 'words';
  if (!MODES.includes(mode)) throw new HttpError(400, `"mode" must be one of ${MODES.join(', ')}`);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 100);

  const all = await rankingFor(req.app, mode);
  const rows = all.slice(0, limit).map((r, i) => publicRow(r, i + 1, mode, r.playerId === req.playerId));
  const mine = all.findIndex((r) => r.playerId === req.playerId);
  res.json({
    mode,
    total: all.length,
    rows,
    you: mine >= 0 ? publicRow(all[mine], mine + 1, mode, true) : null,
  });
}
