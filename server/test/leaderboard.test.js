import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { testDatabase } from './testDb.js';
import { createApp } from '../src/app.js';

// A separate app with its own empty database and small rate limits.
let server;
let base;
let app;
let db;

const id = (n) => `board-player-${String(n).padStart(12, '0')}`;
const cookies = new Map(); // player id -> session cookie, once signed in
const call = (p, { method = 'GET', body, player, ip } = {}) =>
  fetch(base + p, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(player ? { 'X-Player-Id': player } : {}),
      ...(cookies.has(player) ? { Cookie: cookies.get(player) } : {}),
      ...(ip ? { 'X-Forwarded-For': ip } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
/** Signs a guest in with a test Google account; their guest progress becomes the account's. */
async function signIn(player, ip = '10.9.9.9') {
  const res = await call('/auth/google', { method: 'POST', player, ip, body: { credential: `fake:${player}` } });
  assert.equal(res.status, 200);
  cookies.set(player, res.headers.get('set-cookie').split(';')[0]);
}

const run = (over = {}) => ({
  mode: 'words', session: '60', completed: true, level: 1, score: 500, wpm: 30, accuracy: 96, maxCombo: 10,
  kills: 10, duration: 60, correct: 150, wrong: 3, keys: {}, ...over,
});

before(async () => {
  db = await testDatabase();
  app = createApp({ db, clientDist: null, trustProxy: 1, limits: { perPlayer: 40, runsPerPlayer: 12, perAddress: 60 }, auth: { fakeGoogle: true } });
  await new Promise((r) => (server = app.listen(0, r)));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(async () => {
  await new Promise((r) => server.close(r));
  await db.close();
});

const fresh = () => app.locals.leaderboardCache?.clear();

test('ranked by highest level cleared, then WPM, then accuracy', async () => {
  // A: huge score at level 1, but has cleared level 11 -> must show level 11 (the bug a player reported)
  for (let l = 1; l <= 11; l++) {
    await call('/runs', { method: 'POST', player: id(1), ip: '10.0.0.1', body: run({ level: l, wpm: 20 + 3 * l, score: l === 1 ? 99_999 : 100 }) });
  }
  // B: level 11 too, faster -> ranks above A
  await call('/runs', { method: 'POST', player: id(2), ip: '10.0.0.2', body: run({ level: 11, wpm: 60, accuracy: 95 }) });
  // C: very fast but only cleared level 3 -> below both
  await call('/runs', { method: 'POST', player: id(3), ip: '10.0.0.3', body: run({ level: 3, wpm: 90 }) });
  // D: same level and WPM as C, better accuracy -> above C
  await call('/runs', { method: 'POST', player: id(4), ip: '10.0.0.4', body: run({ level: 3, wpm: 90, accuracy: 99 }) });
  // E: never cleared anything (accuracy too low) -> last, level 0
  await call('/runs', { method: 'POST', player: id(5), ip: '10.0.0.5', body: run({ level: 1, wpm: 50, accuracy: 70 }) });
  // F: a guest who never signs in -> not on the leaderboard at all
  await call('/runs', { method: 'POST', player: id(9), ip: '10.0.0.9', body: run({ level: 20, wpm: 120 }) });
  for (let n = 1; n <= 5; n++) await signIn(id(n), `10.0.0.${n}`);

  fresh();
  const { rows, total } = await (await call('/leaderboard?mode=words', { player: id(1) })).json();
  assert.equal(total, 5);
  assert.deepEqual(rows.map((r) => [r.rank, r.level]), [[1, 11], [2, 11], [3, 3], [4, 3], [5, 0]]);
  assert.equal(rows[1].isYou, true); // player A is 2nd, behind the faster level-11 player
  assert.equal(rows[1].wpm, 53); // A's best WPM (level 11 run), not the level-1 run with the big score
  assert.equal(rows[1].levelName, 'Scout III');
  assert.equal(rows[1].runs, 11);
  assert.equal(rows[2].accuracy, 99);
  assert.equal(rows[4].levelName, null);
});

test('your own row comes back even when you are outside the top', async () => {
  fresh();
  const res = await (await call('/leaderboard?mode=words&limit=2', { player: id(5) })).json();
  assert.equal(res.rows.length, 2);
  assert.ok(res.rows.every((r) => !r.isYou));
  assert.equal(res.you.rank, 5);
  assert.equal(res.you.isYou, true);
  await signIn(id(99), '10.0.0.99');
  const stranger = await (await call('/leaderboard?mode=words', { player: id(99) })).json();
  assert.equal(stranger.you, null);
});

test('each player has their own request limit', async () => {
  await signIn(id(6), '10.1.0.6');
  await signIn(id(7), '10.1.0.7');
  // player 6 uses up their allowance (40 a minute)...
  let last;
  for (let i = 0; i < 41; i++) last = await call('/leaderboard?mode=quotes', { player: id(6), ip: '10.1.0.6' });
  assert.equal(last.status, 429);
  // ...but another player is not affected
  assert.equal((await call('/leaderboard?mode=quotes', { player: id(7), ip: '10.1.0.7' })).status, 200);
});

test('saving runs has its own, tighter limit per player', async () => {
  let last;
  for (let i = 0; i < 13; i++) last = await call('/runs', { method: 'POST', player: id(8), ip: '10.2.0.8', body: run({ mode: 'code' }) });
  assert.equal(last.status, 429);
});

test('behind a proxy, players are told apart by their real address', async () => {
  // 60 requests from one address is the flood limit; a different address is unaffected
  let last;
  for (let i = 0; i < 61; i++) last = await call('/health', { ip: '203.0.113.9' });
  assert.equal(last.status, 429);
  assert.equal((await call('/health', { ip: '198.51.100.4' })).status, 200);
});
