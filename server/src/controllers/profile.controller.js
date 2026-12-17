import { HttpError } from '../utils/httpError.js';
import { getLevel, MAX_LEVEL, MODES } from '../utils/levels.js';
import { avatarOf } from '../models/account.model.js';

const DAY = 24 * 60 * 60 * 1000;

async function findPlayer(req) {
  const p = await req.app.locals.models.accounts.byName(String(req.params.name || '').slice(0, 40));
  if (!p) throw new HttpError(404, 'No signed-in player has that callsign.');
  return p;
}

/**
 * GET /api/players/:name: a signed-in player's public profile.
 * Anyone can open it (it's made to be shared), but it shows only game stats: never an email or a player id.
 */
export async function getProfile(req, res) {
  const { models, auth } = req.app.locals;
  const p = await findPlayer(req);
  const [totals, byMode, races, badges, daily, reported] = await Promise.all([
    models.runs.totals(p.id),
    models.runs.byMode(p.id),
    models.races.stats(p.id),
    models.badges.list(p.id),
    models.runs.daily(p.id, Date.now() - 30 * DAY),
    req.account && req.account.id !== p.id ? models.accounts.reportedBy(p.id, req.account.id) : false,
  ]);

  const modes = MODES.map((mode) => {
    const row = byMode.find((r) => r.mode === mode);
    const level = row?.level || 0;
    return { mode, level, bestWpm: Math.round((row?.wpm || 0) * 10) / 10, current: getLevel(Math.min(level + 1, MAX_LEVEL), mode).name };
  });
  const top = [...modes].sort((a, b) => b.level - a.level || b.bestWpm - a.bestWpm)[0];
  const isYou = req.account?.id === p.id;

  res.json({
    name: p.name,
    avatar: avatarOf(p),
    joinedAt: p.signedUpAt,
    rank: { name: top.level >= MAX_LEVEL ? 'Legend' : top.current, mode: top.mode, level: top.level },
    modes,
    totals: {
      runs: totals.runs,
      kills: totals.kills,
      seconds: Math.round(totals.seconds),
      bestWpm: Math.round(totals.bestWpm * 10) / 10,
      bestAccuracy: Math.round(totals.bestAccuracy * 10) / 10,
    },
    races: { finished: races.races, wins: races.wins, bestWpm: Math.round(races.bestWpm * 10) / 10 },
    badges,
    daily,
    isYou,
    canReport: !!req.account && !isYou && avatarOf(p).kind === 'upload',
    reported,
    canRemovePicture: !!req.account && !!auth.adminEmail && req.account.email?.toLowerCase() === auth.adminEmail && !!p.avatarAt,
  });
}

/** GET /api/avatars/:name: an uploaded picture (hidden pictures are gone). */
export async function getPicture(req, res) {
  const pic = await req.app.locals.models.accounts.picture(String(req.params.name || '').slice(0, 40));
  if (!pic) throw new HttpError(404, 'No picture');
  res.set({ 'Content-Type': pic.mime, 'Cache-Control': 'public, max-age=86400' }); // the URL changes with each new picture
  res.send(pic.image);
}

/** POST /api/players/:name/report: reports an uploaded picture as unsuitable. */
export async function reportPicture(req, res) {
  const p = await findPlayer(req);
  if (p.id === req.account.id) throw new HttpError(400, "You can't report yourself.");
  if (!p.avatarAt) throw new HttpError(400, 'This player has no uploaded picture.');
  await req.app.locals.models.accounts.report(p.id, req.account.id);
  res.json({ ok: true });
}

/** DELETE /api/players/:name/picture: the owner (ADMIN_EMAIL) removes someone's uploaded picture. */
export async function removePicture(req, res) {
  const { models, auth } = req.app.locals;
  if (!auth.adminEmail || req.account.email?.toLowerCase() !== auth.adminEmail) throw new HttpError(403, 'Only the game owner can do this.');
  const p = await findPlayer(req);
  await models.accounts.removePicture(p.id);
  res.json({ ok: true });
}
