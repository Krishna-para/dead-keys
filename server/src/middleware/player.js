import { HttpError } from '../utils/httpError.js';
import { isValidPlayerId } from '../utils/validators.js';

// Signed-in players are recognised by their session cookie (see auth/session.js).
// Guests have no account: each browser creates a random ID and sends it in the X-Player-Id header.
export async function requirePlayer(req, _res, next) {
  if (req.account) {
    req.player = { id: req.account.id, name: req.account.name };
    return next();
  }
  const id = req.get('x-player-id');
  if (!isValidPlayerId(id)) return next(new HttpError(400, 'Missing or invalid X-Player-Id header'));
  req.player = await req.app.locals.models.players.ensure(id);
  next();
}
