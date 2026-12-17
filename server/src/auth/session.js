// Signed-in browsers keep a long random token in an httpOnly cookie (page scripts can't read it).
// The database only stores the token's SHA-256 hash, so a leaked database can't be used to sign in.
import { createHash, randomBytes } from 'node:crypto';

export const COOKIE = 'dk_session';
const MAX_AGE_MS = 180 * 24 * 60 * 60 * 1000; // 180 days
const TOUCH_EVERY_MS = 24 * 60 * 60 * 1000; // last_seen is refreshed at most once a day

const hash = (token) => createHash('sha256').update(token).digest('hex');

/** Reads one cookie from a Cookie header. */
export function readCookie(header, name = COOKIE) {
  if (!header) return null;
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

export function sessionModel(db) {
  return {
    async create(playerId) {
      const token = randomBytes(32).toString('base64url');
      const now = Date.now();
      await db.query('INSERT INTO sessions (token_hash, player_id, created_at, last_seen) VALUES ($1, $2, $3, $3)', [hash(token), playerId, now]);
      return token;
    },

    /** The signed-in player for a token, or null. Expired sessions are deleted. */
    async find(token) {
      if (!token || token.length > 100) return null;
      const h = hash(token);
      const row = await db.one(
        `SELECT s.last_seen AS "lastSeen", p.id, p.name, p.email, p.avatar, p.color, p.google_picture AS "googlePicture",
                p.name_set AS "nameSet", p.signed_up_at AS "signedUpAt", a.updated_at AS "avatarAt", a.hidden AS "avatarHidden"
         FROM sessions s JOIN players p ON p.id = s.player_id
         LEFT JOIN avatars a ON a.player_id = p.id
         WHERE s.token_hash = $1`,
        [h],
      );
      if (!row) return null;
      const now = Date.now();
      if (now - row.lastSeen > MAX_AGE_MS) {
        await db.query('DELETE FROM sessions WHERE token_hash = $1', [h]);
        return null;
      }
      if (now - row.lastSeen > TOUCH_EVERY_MS) await db.query('UPDATE sessions SET last_seen = $2 WHERE token_hash = $1', [h, now]);
      return row;
    },

    remove: (token) => (token ? db.query('DELETE FROM sessions WHERE token_hash = $1', [hash(token)]) : null),
  };
}

export function setSessionCookie(req, res, token) {
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: req.secure, maxAge: MAX_AGE_MS, path: '/' });
}

export function clearSessionCookie(req, res) {
  res.clearCookie(COOKIE, { httpOnly: true, sameSite: 'lax', secure: req.secure, path: '/' });
}

/** Express middleware: sets req.account when the browser is signed in. */
export async function readSession(req, _res, next) {
  try {
    req.account = await req.app.locals.models.sessions.find(readCookie(req.get('cookie')));
    next();
  } catch (err) {
    next(err);
  }
}
