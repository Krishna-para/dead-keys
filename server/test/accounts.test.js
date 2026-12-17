import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { testDatabase } from './testDb.js';
import { createApp } from '../src/app.js';

let server;
let base;
let app;
let db;
const id = (n) => `acct-player-${String(n).padStart(13, '0')}`;
const jar = new Map(); // browser name -> session cookie

/** One request from a "browser" (its guest id and, once signed in, its cookie). */
async function call(path, { method = 'GET', body, browser, guest, raw, type } = {}) {
  const headers = {};
  if (guest) headers['X-Player-Id'] = guest;
  if (jar.has(browser)) headers.Cookie = jar.get(browser);
  if (raw) headers['Content-Type'] = type || 'image/png';
  else if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(base + path, { method, headers, body: raw || (body ? JSON.stringify(body) : undefined) });
  const set = res.headers.get('set-cookie');
  if (set && browser) {
    if (/Expires=Thu, 01 Jan 1970/i.test(set) || set.startsWith('dk_session=;')) jar.delete(browser);
    else jar.set(browser, set.split(';')[0]);
  }
  return res;
}
const json = async (res) => ({ status: res.status, ...(await res.json()) });
const signIn = (browser, guest, who) => call('/auth/google', { method: 'POST', browser, guest, body: { credential: `fake:${who}:${who}@mail.test` } }).then(json);

const run = (over = {}) => ({
  mode: 'words', session: '60', completed: true, level: 1, score: 500, wpm: 30, accuracy: 96, maxCombo: 10,
  kills: 10, duration: 60, correct: 150, wrong: 3, keys: { e: { a: 10, e: 1, t: 2000, n: 8 } }, ...over,
});
// smallest valid PNG
const PNG = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000' + '1f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082', 'hex');

before(async () => {
  db = await testDatabase();
  app = createApp({ db, clientDist: null, auth: { fakeGoogle: true, adminEmail: 'owner@mail.test' } });
  await new Promise((r) => (server = app.listen(0, r)));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(async () => {
  await new Promise((r) => server.close(r));
  await db.close();
});

test('first sign-in keeps everything the guest played', async () => {
  for (let l = 1; l <= 3; l++) await call('/runs', { method: 'POST', guest: id(1), body: run({ level: l, wpm: 25 + l }) });
  const res = await signIn('laptop', id(1), 'riya');
  assert.equal(res.status, 200);
  assert.equal(res.isNew, true);
  assert.equal(res.moved, 3);
  assert.equal(res.account.nameSet, false); // the welcome steps ask for a callsign next
  assert.equal(res.account.email, 'riya@mail.test'); // only ever sent to its owner
  assert.equal(res.progress.totals.runs, 3);
  assert.equal(res.progress.totals.levels.words, 3);
  assert.ok(res.account.avatar.kind === 'ninja');

  // the cookie is httpOnly, so page scripts can't read it
  const cookieRes = await call('/auth/google', { method: 'POST', body: { credential: 'fake:riya' } });
  assert.match(cookieRes.headers.get('set-cookie'), /HttpOnly/i);
  assert.match(cookieRes.headers.get('set-cookie'), /SameSite=Lax/i);

  // signed in, progress comes from the account (no guest id needed)
  const p = await json(await call('/progress', { browser: 'laptop' }));
  assert.equal(p.totals.runs, 3);
  // first badges came with sign-in
  const prof = await json(await call('/players/' + res.account.name, { browser: 'laptop' }));
  assert.ok(prof.badges.some((b) => b.id === 'first-run'));
});

test('callsigns: checked while typing, unique in any capitalisation', async () => {
  assert.equal((await json(await call('/callsign?name=ab', { browser: 'laptop' }))).free, false);
  assert.match((await json(await call('/callsign?name=has space', { browser: 'laptop' }))).error, /no spaces/);
  assert.match((await json(await call('/callsign?name=admin', { browser: 'laptop' }))).error, /reserved/);
  assert.equal((await json(await call('/callsign?name=Riya_99', { browser: 'laptop' }))).free, true);

  const set = await json(await call('/me', { method: 'PUT', browser: 'laptop', body: { name: 'Riya_99', color: 'purple' } }));
  assert.equal(set.account.name, 'Riya_99');
  assert.equal(set.account.nameSet, true);
  assert.equal(set.account.avatar.color, 'purple');

  // someone else can't take it, even as riya_99
  await signIn('phone-2', id(2), 'arjun');
  assert.equal((await json(await call('/callsign?name=riya_99', { browser: 'phone-2' }))).free, false);
  const clash = await call('/me', { method: 'PUT', browser: 'phone-2', body: { name: 'RIYA_99' } });
  assert.equal(clash.status, 409);
  await call('/me', { method: 'PUT', browser: 'phone-2', body: { name: 'Arjun' } });
  // but a guest can't edit an account
  assert.equal((await call('/me', { method: 'PUT', guest: id(77), body: { name: 'Hacker' } })).status, 401);
});

test('signing in on another device moves that guest progress into the account', async () => {
  await call('/runs', { method: 'POST', guest: id(3), body: run({ mode: 'code', level: 1, wpm: 40 }) });
  await call('/runs', { method: 'POST', guest: id(3), body: run({ mode: 'code', level: 2, wpm: 42 }) });
  const res = await signIn('tablet', id(3), 'riya'); // Riya again, from a new device that was played as a guest
  assert.equal(res.isNew, false);
  assert.equal(res.moved, 2);
  assert.equal(res.account.name, 'Riya_99');
  assert.equal(res.progress.totals.runs, 5);
  assert.equal(res.progress.totals.levels.code, 2);
  assert.ok(res.progress.keys.e.a >= 50); // key stats added together
  assert.equal(await db.one('SELECT id FROM players WHERE id = $1', [id(3)]), undefined); // the guest is gone

  // both devices stay signed in; signing out ends only this one
  await call('/auth/logout', { method: 'POST', browser: 'tablet' });
  assert.equal((await json(await call('/auth/me', { browser: 'tablet' }))).account, null);
  assert.equal((await json(await call('/auth/me', { browser: 'laptop' }))).account.name, 'Riya_99');
});

test('profiles are public but show only game stats', async () => {
  const prof = await json(await call('/players/riya_99'));
  assert.equal(prof.status, 200);
  assert.equal(prof.name, 'Riya_99');
  assert.equal(prof.totals.runs, 5);
  assert.deepEqual(prof.modes.map((m) => m.mode), ['words', 'sentences', 'quotes', 'code']);
  assert.equal(prof.modes.find((m) => m.mode === 'words').level, 3);
  assert.equal(prof.daily.length, 1);
  assert.equal(prof.isYou, false);
  const text = JSON.stringify(prof);
  assert.ok(!text.includes('@mail.test') && !text.includes(id(1))); // no email, no player id
  assert.equal((await call('/players/Nobody-here')).status, 404);
  assert.equal((await json(await call('/players/Riya_99', { browser: 'laptop' }))).isYou, true);
});

test('pictures: upload, report three times and it is hidden; the owner can remove one', async () => {
  assert.equal((await call('/me/picture', { method: 'PUT', browser: 'laptop', raw: Buffer.from('<svg onload=alert(1)>'), type: 'image/png' })).status, 400);
  const up = await json(await call('/me/picture', { method: 'PUT', browser: 'laptop', raw: PNG }));
  assert.equal(up.account.avatar.kind, 'upload');
  const url = up.account.avatar.url.replace('/api', '');
  const img = await call(url);
  assert.equal(img.headers.get('content-type'), 'image/png');
  assert.deepEqual(Buffer.from(await img.arrayBuffer()), PNG);

  assert.equal((await call('/players/Riya_99/report', { method: 'POST', browser: 'laptop' })).status, 400); // not yourself
  assert.equal((await call('/players/Riya_99/report', { method: 'POST' })).status, 401); // guests can't
  for (const who of ['r1', 'r2']) {
    await signIn(who, id(10 + who.length + who.charCodeAt(1)), who);
    await call('/players/Riya_99/report', { method: 'POST', browser: who });
    await call('/players/Riya_99/report', { method: 'POST', browser: who }); // twice counts once
  }
  assert.equal((await json(await call('/players/Riya_99'))).avatar.kind, 'upload'); // 2 reports: still shown
  await call('/players/Riya_99/report', { method: 'POST', browser: 'phone-2' });
  assert.equal((await json(await call('/players/Riya_99'))).avatar.kind, 'ninja'); // 3 reports: hidden
  assert.equal((await call(url)).status, 404);

  // a new picture starts again with no reports; then the owner removes it
  await call('/me/picture', { method: 'PUT', browser: 'laptop', raw: PNG });
  assert.equal((await json(await call('/players/Riya_99'))).avatar.kind, 'upload');
  assert.equal((await call('/players/Riya_99/picture', { method: 'DELETE', browser: 'phone-2' })).status, 403);
  await signIn('owner', id(50), 'owner');
  assert.equal((await json(await call('/players/Riya_99', { browser: 'owner' }))).canRemovePicture, true);
  assert.equal((await call('/players/Riya_99/picture', { method: 'DELETE', browser: 'owner' })).status, 200);
  assert.equal((await json(await call('/players/Riya_99'))).avatar.kind, 'ninja');
});

test('Google photo is shown only when the player picks it', async () => {
  await db.query("UPDATE players SET google_picture = 'https://lh3.googleusercontent.com/a/photo' WHERE lower(name) = 'arjun'");
  assert.equal((await json(await call('/players/Arjun'))).avatar.kind, 'ninja');
  await call('/me', { method: 'PUT', browser: 'phone-2', body: { avatar: 'google' } });
  const p = await json(await call('/players/Arjun'));
  assert.deepEqual([p.avatar.kind, p.avatar.url], ['google', 'https://lh3.googleusercontent.com/a/photo']);
  assert.equal((await call('/me', { method: 'PUT', browser: 'laptop', body: { avatar: 'google' } })).status, 400); // Riya has no Google photo
});

test('boards: this week and race wins; new badges come back with the run', async () => {
  const r = await json(await call('/runs', { method: 'POST', browser: 'phone-2', guest: id(2), body: run({ level: 1, wpm: 64, accuracy: 97 }) }));
  assert.deepEqual(r.newBadges.map((b) => b.id).sort(), ['first-run', 'wpm-40', 'wpm-60']);

  const week = await json(await call('/leaderboard?board=week&mode=words', { browser: 'laptop' }));
  assert.deepEqual(week.rows.map((x) => [x.name, x.wpm]), [['Arjun', 64], ['Riya_99', 28]]);
  assert.ok(week.resetsAt > Date.now());
  assert.equal(week.you.name, 'Riya_99');

  const { models } = app.locals;
  const ids = Object.fromEntries((await db.query('SELECT id, name FROM players WHERE google_sub IS NOT NULL')).map((p) => [p.name, p.id]));
  await models.races.record([
    { playerId: ids.Arjun, place: 1, racers: 2, mode: 'words', wpm: 61, accuracy: 96 },
    { playerId: ids.Riya_99, place: 2, racers: 2, mode: 'words', wpm: 44, accuracy: 93 },
  ]);
  await models.races.record([{ playerId: ids.Riya_99, place: 1, racers: 3, mode: 'quotes', wpm: 50, accuracy: 95 }]);
  await models.races.record([{ playerId: ids.Arjun, place: 1, racers: 2, mode: 'words', wpm: 70, accuracy: 96 }]);
  app.locals.leaderboardCache.clear();
  const races = await json(await call('/leaderboard?board=races', { browser: 'laptop' }));
  assert.deepEqual(races.rows.map((x) => [x.name, x.wins, x.races]), [['Arjun', 2, 2], ['Riya_99', 1, 2]]);
  assert.deepEqual((await models.badges.award(ids.Arjun)).map((b) => b.id).sort(), ['race-1', 'race-win']);
  assert.equal((await json(await call('/players/Arjun'))).races.wins, 2);
  assert.equal((await call('/leaderboard?board=nope', { browser: 'laptop' })).status, 400);
});

test('deleting an account removes everything that belongs to it', async () => {
  const before = await signIn('gone', id(60), 'leaver');
  await call('/runs', { method: 'POST', browser: 'gone', body: run() });
  await call('/me/picture', { method: 'PUT', browser: 'gone', raw: PNG });
  const pid = (await db.one('SELECT id FROM players WHERE google_sub = $1', ['fake-leaver'])).id;
  assert.ok(before.account);
  assert.equal((await call('/me', { method: 'DELETE', guest: id(61) })).status, 401); // guests can't
  assert.equal((await call('/me', { method: 'DELETE', browser: 'gone' })).status, 200);
  for (const table of ['players', 'runs', 'key_stats', 'sessions', 'avatars', 'badges']) {
    const col = table === 'players' ? 'id' : 'player_id';
    assert.equal((await db.one(`SELECT COUNT(*) AS n FROM ${table} WHERE ${col} = $1`, [pid])).n, 0, table);
  }
  assert.equal((await json(await call('/auth/me', { browser: 'gone' }))).account, null);
});

test('streaks count days in a row', async () => {
  const { models } = app.locals;
  const pid = (await db.one("SELECT id FROM players WHERE name = 'Arjun'")).id;
  const day = 24 * 60 * 60 * 1000;
  for (let d = 1; d <= 7; d++) {
    await db.query(
      `INSERT INTO runs (player_id, mode, session, level, cleared, score, wpm, accuracy, max_combo, kills, duration, correct, wrong, created_at)
       VALUES ($1, 'words', '60', 1, false, 1, 20, 80, 1, 1, 60, 30, 9, $2)`,
      [pid, Date.UTC(2026, 0, d, 12)],
    );
  }
  assert.equal((await models.badges.summary(pid)).bestStreak, 7);
  assert.ok((await models.badges.award(pid)).some((b) => b.id === 'streak-7'));
});
