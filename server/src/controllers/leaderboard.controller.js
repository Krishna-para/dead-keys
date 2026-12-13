import { HttpError } from '../utils/httpError.js';
import { MODES } from '../utils/validators.js';

export function getLeaderboard(req, res) {
  const mode = req.query.mode || 'words';
  if (!MODES.includes(mode)) throw new HttpError(400, `"mode" must be one of ${MODES.join(', ')}`);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 50);

  const rows = req.app.locals.models.runs.leaderboard(mode, limit).map(({ playerId, ...row }, i) => ({
    rank: i + 1,
    ...row,
    isYou: playerId === req.playerId,
  }));
  res.json({ mode, rows });
}
