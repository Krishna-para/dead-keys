import { HttpError } from '../utils/httpError.js';
import { isValidPlayerId } from '../utils/validators.js';
import { clearSessionCookie, COOKIE, readCookie, setSessionCookie } from '../auth/session.js';
import { avatarOf, validateCallsign } from '../models/account.model.js';
import { buildProgress } from './progress.controller.js';

const MAX_PICTURE_BYTES = 200 * 1024;

/** What the signed-in player sees about themselves (the email only ever goes to its owner). */
export function me(account, adminEmail = '') {
  if (!account) return null;
  return {
    name: account.name,
    email: account.email,
    nameSet: account.nameSet,
    color: account.color,
    choice: account.avatar, // the picture they picked (may be hidden after reports)
    avatar: avatarOf(account),
    hasGoogle: !!account.googlePicture,
    googlePicture: account.googlePicture || null,
    hasUpload: !!account.avatarAt,
    uploadHidden: !!account.avatarHidden,
    signedUpAt: account.signedUpAt,
    isAdmin: !!adminEmail && account.email?.toLowerCase() === adminEmail,
  };
}

/** GET /api/config: what the browser needs to show the Google button. The Client ID is public by design. */
export function getConfig(req, res) {
  const { googleClientId, fakeGoogle } = req.app.locals.auth;
  res.json({ googleClientId: googleClientId || null, fakeGoogle: !!fakeGoogle });
}

export function getMe(req, res) {
  res.json({ account: me(req.account, req.app.locals.auth.adminEmail) });
}

/**
 * POST /api/auth/google { credential }  (X-Player-Id: the browser's guest id)
 * Checks the Google token, signs in, and moves the guest's progress into the account.
 */
export async function signInWithGoogle(req, res) {
  const { models, auth } = req.app.locals;
  const google = await auth.verify(req.body?.credential);
  const guestId = req.get('x-player-id');
  const result = await models.accounts.signIn(google, isValidPlayerId(guestId) ? guestId : null);

  // a browser that was signed in as someone else is signed out of that first
  const old = readCookie(req.get('cookie'), COOKIE);
  if (old) await models.sessions.remove(old);
  const token = await models.sessions.create(result.id);
  setSessionCookie(req, res, token);

  // badges for everything already played (not announced in the live feed: they were earned before, and the player
  // may not have picked their callsign yet)
  await models.badges.award(result.id);
  const account = await models.sessions.find(token);
  res.json({
    account: me(account, auth.adminEmail),
    isNew: result.isNew,
    moved: result.moved,
    progress: await buildProgress(models, account),
  });
}

export async function signOut(req, res) {
  await req.app.locals.models.sessions.remove(readCookie(req.get('cookie'), COOKIE));
  clearSessionCookie(req, res);
  res.json({ ok: true });
}

/** GET /api/callsign?name=Krishna -> { name, free } or { error } (for the live check while typing) */
export async function checkCallsign(req, res) {
  try {
    const name = validateCallsign(req.query.name);
    res.json({ name, free: await req.app.locals.models.accounts.nameFree(name, req.account?.id) });
  } catch (err) {
    if (err instanceof HttpError) return res.json({ free: false, error: err.message });
    throw err;
  }
}

/** PUT /api/me { name?, color?, avatar? } */
export async function updateMe(req, res) {
  const { models, auth } = req.app.locals;
  const { name, color, avatar } = req.body || {};
  if (avatar === 'google' && !req.account.googlePicture) throw new HttpError(400, 'Your Google account has no photo.');
  if (avatar === 'upload' && !req.account.avatarAt) throw new HttpError(400, 'Upload a picture first.');
  await models.accounts.update(req.account.id, { name, color, avatar });
  const account = await models.sessions.find(readCookie(req.get('cookie'), COOKIE));
  res.json({ account: me(account, auth.adminEmail), progress: await buildProgress(models, account) });
}

/** PUT /api/me/picture (the image itself as the body; resized in the browser first) */
export async function uploadPicture(req, res) {
  const { models, auth } = req.app.locals;
  if (!Buffer.isBuffer(req.body) || !req.body.length) throw new HttpError(400, 'Please choose a picture.');
  if (req.body.length > MAX_PICTURE_BYTES) throw new HttpError(413, 'That picture is too big.');
  await models.accounts.setPicture(req.account.id, req.body);
  const account = await models.sessions.find(readCookie(req.get('cookie'), COOKIE));
  res.json({ account: me(account, auth.adminEmail) });
}

export async function deletePicture(req, res) {
  const { models, auth } = req.app.locals;
  await models.accounts.removePicture(req.account.id);
  const account = await models.sessions.find(readCookie(req.get('cookie'), COOKIE));
  res.json({ account: me(account, auth.adminEmail) });
}

/** DELETE /api/me: deletes the account and everything that belongs to it (runs, stats, pictures, badges, races, sessions). */
export async function deleteMe(req, res) {
  await req.app.locals.models.db.query('DELETE FROM players WHERE id = $1', [req.account.id]);
  req.app.locals.leaderboardCache?.clear();
  clearSessionCookie(req, res);
  res.json({ ok: true });
}

/** Signed-in only. */
export function requireAccount(req, _res, next) {
  if (!req.account) return next(new HttpError(401, 'Please sign in first.'));
  next();
}
