import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { LEVELS_VERSION, openSqlite } from '../src/db/legacySqlite.js';
import { testDatabase } from './testDb.js';
import { convertOldLevel, isCleared, levelName, targetWpm } from '../src/utils/levels.js';
import { createApp } from '../src/app.js';

let server;
let base;
let db;
const PLAYER = 'test-player-aaaaaaaaaaaa';
const OTHER = 'other-player-bbbbbbbbbbbb';

const call = (p, { method = 'GET', body, player = PLAYER } = {}) =>
  fetch(base + p, {
    method,
    headers: { 'Content-Type': 'application/json', ...(player ? { 'X-Player-Id': player } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });

const goodRun = (over = {}) => ({
  mode: 'sentences',
  session: '60',
  completed: true,
  level: 1,
  score: 1200,
  wpm: 35.5,
  accuracy: 96.2,
  maxCombo: 22,
  kills: 18,
  duration: 60,
  correct: 300,
  wrong: 12,
  keys: { e: { a: 40, e: 6, t: 14000, n: 30 }, r: { a: 20, e: 0, t: 6000, n: 15 } },
  ...over,
});

before(async () => {
  db = await testDatabase(); // Postgres: PGlite in memory, or a real server with TEST_DATABASE_URL
  const app = createApp({ db, clientDist: null });
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  base = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  await new Promise((r) => server.close(r));
  await db.close();
});

test('health check works without a player id', async () => {
  const res = await call('/health', { player: null });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true });
});

test('progress requires a valid player id', async () => {
  assert.equal((await call('/progress', { player: null })).status, 400);
  assert.equal((await call('/progress', { player: 'short' })).status, 400);
});

test('the level path: 28 levels, +3 WPM each, Code at 70%', () => {
  assert.deepEqual([1, 2, 5, 6, 7, 28].map((n) => targetWpm(n, 'words')), [20, 23, 32, 35, 38, 101]);
  assert.equal(targetWpm(28, 'sentences'), 101);
  assert.equal(targetWpm(28, 'quotes'), 101);
  assert.deepEqual([1, 2, 28].map((n) => targetWpm(n, 'code')), [14, 16, 71]);
  assert.equal(levelName(1), 'Recruit I');
  assert.equal(levelName(28), 'Grandmaster IV');
  const run = { mode: 'code', session: '60', completed: true, level: 1, accuracy: 96, wpm: 15 };
  assert.equal(isCleared(run), true); // 15 WPM clears code level 1 (target 14)
  assert.equal(isCleared({ ...run, mode: 'words' }), false); // but not words level 1 (target 20)
});

test('new player starts empty at level 0 cleared', async () => {
  const p = await (await call('/progress')).json();
  assert.equal(p.totals.runs, 0);
  assert.equal(p.totals.levelCleared, 0);
  assert.deepEqual(p.totals.levels, { words: 0, sentences: 0, quotes: 0, code: 0 });
  assert.deepEqual(p.keys, {});
  assert.deepEqual(p.history, []);
  assert.match(p.player.name, /^Ninja-/);
});

test('a fast, accurate, finished run clears its level', async () => {
  const res = await call('/runs', { method: 'POST', body: goodRun({ level: 1, wpm: 22 }) });
  assert.equal(res.status, 201);
  const p = await res.json();
  assert.equal(p.cleared, true);
  assert.equal(p.totals.levelCleared, 1);
  assert.equal(p.keys.e.a, 40);
  assert.equal(p.history.length, 1);
  assert.equal(p.history[0].cleared, true);
});

test('runs that miss the target, the accuracy or the time do not clear', async () => {
  const cases = [
    goodRun({ level: 2, wpm: 22 }), // target 23
    goodRun({ level: 2, wpm: 40, accuracy: 94 }), // accuracy below 95
    goodRun({ level: 2, wpm: 40, completed: false }), // quit early
    goodRun({ level: 2, wpm: 40, session: 'endless', completed: false, duration: 45 }), // endless under 60s
  ];
  for (const body of cases) {
    const p = await (await call('/runs', { method: 'POST', body })).json();
    assert.equal(p.cleared, false, JSON.stringify(body).slice(0, 90));
  }
  const ok = await (await call('/runs', { method: 'POST', body: goodRun({ level: 2, wpm: 23.5, session: 'endless', completed: false, duration: 75 }) })).json();
  assert.equal(ok.cleared, true);
  assert.equal(ok.totals.levelCleared, 2);
  assert.equal(ok.keys.e.a, 240); // merged across all runs
});

test('every mode has its own level progress', async () => {
  const PL = 'mode-player-cccccccccccc';
  await call('/runs', { method: 'POST', player: PL, body: goodRun({ mode: 'words', level: 1, wpm: 21 }) });
  await call('/runs', { method: 'POST', player: PL, body: goodRun({ mode: 'words', level: 2, wpm: 24 }) });
  const p = await (await call('/runs', { method: 'POST', player: PL, body: goodRun({ mode: 'code', level: 1, wpm: 15 }) })).json();
  assert.deepEqual(p.totals.levels, { words: 2, sentences: 0, quotes: 0, code: 1 });
  assert.equal(p.totals.levelCleared, 2); // best of any mode, used for character and weapon unlocks
});

test('invalid runs are rejected', async () => {
  const bad = [
    goodRun({ mode: 'nope' }),
    goodRun({ session: '45' }),
    goodRun({ level: 29 }),
    goodRun({ level: 0 }),
    goodRun({ completed: 'yes' }),
    goodRun({ wpm: 9999 }),
    goodRun({ accuracy: -1 }),
    goodRun({ keys: { ab: { a: 1, e: 0, t: 0, n: 0 } } }),
    goodRun({ keys: { a: { a: 1, e: 5, t: 0, n: 0 } } }),
  ];
  for (const body of bad) {
    const res = await call('/runs', { method: 'POST', body });
    assert.equal(res.status, 400, JSON.stringify(body).slice(0, 80));
  }
});

test('leaderboard lists players with their level and marks you', async () => {
  await call('/runs', { method: 'POST', body: goodRun({ score: 9000 }), player: OTHER });
  const { rows, total, you } = await (await call('/leaderboard?mode=sentences')).json();
  assert.equal(rows.length, 2);
  assert.equal(total, 2);
  assert.ok(rows.every((r) => 'level' in r && 'wpm' in r && 'accuracy' in r));
  assert.equal(rows.filter((r) => r.isYou).length, 1);
  assert.equal(you.isYou, true);
  assert.ok(rows.every((r) => r.playerId === undefined)); // never leak ids
  assert.equal((await call('/leaderboard?mode=bogus')).status, 400);
});

test('players can rename themselves, with validation', async () => {
  const ok = await call('/player', { method: 'PUT', body: { name: '  Shadow  Fox ' } });
  assert.equal((await ok.json()).player.name, 'Shadow Fox');
  assert.equal((await call('/player', { method: 'PUT', body: { name: 'x' } })).status, 400);
  assert.equal((await call('/player', { method: 'PUT', body: { name: '<script>' } })).status, 400);
});

test('reset deletes only your data', async () => {
  const p = await (await call('/progress', { method: 'DELETE' })).json();
  assert.equal(p.totals.runs, 0);
  assert.equal(p.totals.levelCleared, 0);
  const other = await (await call('/progress', { player: OTHER })).json();
  assert.equal(other.totals.runs, 1);
});

test('unknown api routes return JSON 404 and bad JSON returns 400', async () => {
  const res = await call('/nothing-here');
  assert.equal(res.status, 404);
  const bad = await fetch(`${base}/runs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Player-Id': PLAYER },
    body: '{oops',
  });
  assert.equal(bad.status, 400);
});

test('an old SQLite file from version 1 is upgraded before it is copied', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'tn-')), 'old.db');
  const old = new Database(file);
  old.exec(`CREATE TABLE runs (id INTEGER PRIMARY KEY AUTOINCREMENT, player_id TEXT NOT NULL, mode TEXT NOT NULL,
    difficulty TEXT NOT NULL, score INTEGER NOT NULL, wave INTEGER NOT NULL, wpm REAL NOT NULL, accuracy REAL NOT NULL,
    max_combo INTEGER NOT NULL, kills INTEGER NOT NULL, duration REAL NOT NULL, correct INTEGER NOT NULL,
    wrong INTEGER NOT NULL, qualified INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)`);
  old.exec(`CREATE TABLE players (id TEXT PRIMARY KEY, name TEXT NOT NULL, created_at INTEGER NOT NULL)`);
  old.exec(`INSERT INTO players VALUES ('${PLAYER}', 'Old', 1)`);
  old.exec(`INSERT INTO runs (player_id, mode, difficulty, score, wave, wpm, accuracy, max_combo, kills, duration, correct, wrong, created_at)
            VALUES ('${PLAYER}', 'home', 'normal', 500, 3, 30, 95, 10, 5, 60, 200, 5, 1)`);
  old.close();
  const db = openSqlite(file);
  const cols = db.prepare('PRAGMA table_info(runs)').all().map((c) => c.name);
  for (const c of ['session', 'level', 'cleared']) assert.ok(cols.includes(c), c);
  assert.ok(!cols.includes('difficulty'));
  const kept = db.prepare('SELECT mode, score, level, cleared FROM runs').get();
  assert.deepEqual({ ...kept }, { mode: 'words', score: 500, level: 1, cleared: 0 });
  // new-style rows can be saved after the upgrade
  db.prepare(`INSERT INTO runs (player_id, mode, session, level, cleared, score, wpm, accuracy, max_combo, kills, duration, correct, wrong, created_at)
              VALUES (?, 'words', '60', 2, 1, 900, 40, 97, 20, 10, 60, 300, 4, 2)`).run(PLAYER);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM runs').get().n, 2);
  db.close();
});

test('old SQLite progress converts to the 28-level path once, by WPM', () => {
  // old targets: 20 25 30 35 40 50 60 70 85 100
  assert.equal(convertOldLevel(1, 'words'), 1); // 20 -> level 1 (20)
  assert.equal(convertOldLevel(5, 'words'), 7); // 40 -> level 7 (38)
  assert.equal(convertOldLevel(10, 'words'), 27); // 100 -> level 27 (98)
  assert.equal(convertOldLevel(5, 'code'), 13); // 40 -> code level 13 (39)

  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'tn-')), 'levels.db');
  let db = openSqlite(file);
  db.pragma('user_version = 0'); // pretend this database was saved by the old server
  db.prepare(`INSERT INTO players VALUES (?, 'Old', 1)`).run(PLAYER);
  const add = db.prepare(`INSERT INTO runs (player_id, mode, session, level, cleared, score, wpm, accuracy, max_combo, kills, duration, correct, wrong, created_at)
                          VALUES (?, ?, '60', ?, ?, 100, 41, 97, 5, 5, 60, 200, 2, 1)`);
  add.run(PLAYER, 'words', 5, 1);
  add.run(PLAYER, 'code', 5, 1);
  add.run(PLAYER, 'sentences', 6, 0);
  db.close();

  db = openSqlite(file);
  const rows = db.prepare('SELECT mode, level, cleared FROM runs ORDER BY id').all().map((r) => ({ ...r }));
  assert.deepEqual(rows, [
    { mode: 'words', level: 7, cleared: 1 },
    { mode: 'code', level: 13, cleared: 1 },
    { mode: 'sentences', level: 11, cleared: 0 },
  ]);
  assert.equal(db.pragma('user_version', { simple: true }), LEVELS_VERSION);
  db.close();

  // opening it again does not convert a second time
  db = openSqlite(file);
  assert.equal(db.prepare(`SELECT level FROM runs WHERE mode = 'words'`).get().level, 7);
  db.close();
});
