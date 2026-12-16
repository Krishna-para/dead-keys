import { HttpError } from '../utils/httpError.js';
import { isValidPlayerId } from '../utils/validators.js';

// There are no accounts yet. Each browser creates a random ID and sends it
// in the X-Player-Id header. Replace this middleware when you add real login.
export async function requirePlayer(req, _res, next) {
  const id = req.get('x-player-id');
  if (!isValidPlayerId(id)) return next(new HttpError(400, 'Missing or invalid X-Player-Id header'));
  req.player = await req.app.locals.models.players.ensure(id);
  next();
}

/** Same as requirePlayer, but never fails (used for the public leaderboard). */
export function optionalPlayer(req, _res, next) {
  const id = req.get('x-player-id');
  if (isValidPlayerId(id)) req.playerId = id;
  next();
}
