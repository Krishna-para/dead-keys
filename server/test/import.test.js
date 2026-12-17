import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { openSqlite } from '../src/db/legacySqlite.js';
import { openDatabase } from '../src/db/database.js';
import { testDatabase } from './testDb.js';
import { importFromSqlite } from '../src/db/importSqlite.js';
import { createModels } from '../src/models/index.js';

const tmp = (name) => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'dk-import-')), name);
const quiet = { log: () => {} };

/** An SQLite file like the one on Railway: 40 players, runs in every mode, key stats. */
function makeSqlite(file) {
  const db = openSqlite(file);
  const addPlayer = db.prepare('INSERT INTO players (id, name, created_at) VALUES (?, ?, ?)');
  const addRun = db.prepare(`INSERT INTO runs (player_id, mode, session, level, cleared, score, wpm, accuracy, max_combo,
    kills, duration, correct, wrong, created_at) VALUES (?, ?, '60', ?, ?, ?, ?, ?, 12, 9, 60.5, ?, 3, ?)`);
  const addKey = db.prepare('INSERT INTO key_stats VALUES (?, ?, ?, ?, ?, ?)');
  const modes = ['words', 'sentences', 'quotes', 'code'];
  let t = 1_700_000_000_000;
  db.transaction(() => {
    for (let i = 0; i < 40; i++) {
      const id = `import-player-${String(i).padStart(10, '0')}`;
      addPlayer.run(id, `Ninja ${i}`, t++);
      for (let r = 0; r < 6; r++) {
        const level = 1 + ((i + r) % 12);
        addRun.run(id, modes[(i + r) % 4], level, (i + r) % 3 ? 1 : 0, 400 + i * 10 + r, 20 + level * 2.5 + r / 10, 88 + (r % 10), 100 + i, t++);
      }
      addKey.run(id, 'e', 120.6, 7.2, 30120.5, 100.4);
      addKey.run(id, 'q', 9, 3, 4100, 8);
    }
  })();
  db.close();
}

test('the old SQLite data is copied into Postgres exactly, once', async () => {
  const file = tmp('dead-keys.db');
  makeSqlite(file);
  const pg = await testDatabase();
  const res = await importFromSqlite(pg, file, quiet);
  assert.deepEqual(res.copied, { players: 40, runs: 240, keys: 80 });

  const n = async (t) => (await pg.one(`SELECT COUNT(*) AS n FROM ${t}`)).n;
  assert.equal(await n('players'), 40);
  assert.equal(await n('runs'), 240);
  assert.equal(await n('key_stats'), 80);

  // every player's progress matches what the SQLite file says, mode by mode
  const old = new Database(file, { readonly: true });
  const expected = old
    .prepare(`SELECT player_id, mode, COALESCE(MAX(CASE WHEN cleared = 1 THEN level END), 0) AS level, MAX(wpm) AS wpm,
                     COUNT(*) AS runs, SUM(score) AS score FROM runs GROUP BY player_id, mode ORDER BY player_id, mode`)
    .all();
  const actual = await pg.query(`SELECT player_id, mode, COALESCE(MAX(CASE WHEN cleared THEN level END), 0) AS level,
                                        MAX(wpm) AS wpm, COUNT(*) AS runs, SUM(score) AS score
                                 FROM runs GROUP BY player_id, mode ORDER BY player_id, mode`);
  assert.deepEqual(actual, expected.map((r) => ({ ...r })));

  // fractional key stats and names survive
  const key = await pg.one(`SELECT attempts, errors, time_total, time_count FROM key_stats WHERE player_id = $1 AND key = 'e'`, [
    'import-player-0000000007',
  ]);
  assert.deepEqual(key, { attempts: 120.6, errors: 7.2, time_total: 30120.5, time_count: 100.4 });
  assert.equal((await pg.one('SELECT name FROM players WHERE id = $1', ['import-player-0000000039'])).name, 'Ninja 39');
  old.close();

  // the game reads the copied data normally
  const models = createModels(pg);
  await pg.query("UPDATE players SET google_sub = 'g-' || id"); // leaderboards list signed-in players: pretend all signed in
  const ranking = await models.runs.ranking('words');
  assert.equal(ranking.length, 40 - 0 - (40 - new Set(expected.filter((r) => r.mode === 'words').map((r) => r.player_id)).size));
  assert.ok(ranking.every((r, i) => i === 0 || ranking[i - 1].level >= r.level));

  // starting again does not copy anything twice
  assert.deepEqual(await importFromSqlite(pg, file, quiet), { skipped: 'already' });
  assert.equal(await n('runs'), 240);
  const mark = JSON.parse((await pg.one(`SELECT value FROM meta WHERE key = 'sqlite_import'`)).value);
  assert.equal(mark.runs, 240);
  await pg.close();
});

test('no SQLite file: nothing is copied and the game starts normally', async () => {
  const pg = await testDatabase();
  assert.deepEqual(await importFromSqlite(pg, tmp('missing.db'), quiet), { skipped: 'no file' });
  assert.equal((await pg.one('SELECT COUNT(*) AS n FROM players')).n, 0);
  await pg.close();
});

test('a very old SQLite file (version 1) is upgraded, then copied', async () => {
  const file = tmp('dead-keys.db');
  const old = new Database(file);
  old.exec(`CREATE TABLE runs (id INTEGER PRIMARY KEY AUTOINCREMENT, player_id TEXT NOT NULL, mode TEXT NOT NULL,
    difficulty TEXT NOT NULL, score INTEGER NOT NULL, wave INTEGER NOT NULL, wpm REAL NOT NULL, accuracy REAL NOT NULL,
    max_combo INTEGER NOT NULL, kills INTEGER NOT NULL, duration REAL NOT NULL, correct INTEGER NOT NULL,
    wrong INTEGER NOT NULL, qualified INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
    CREATE TABLE players (id TEXT PRIMARY KEY, name TEXT NOT NULL, created_at INTEGER NOT NULL);
    INSERT INTO players VALUES ('very-old-player-000001', 'Old', 1);
    INSERT INTO runs (player_id, mode, difficulty, score, wave, wpm, accuracy, max_combo, kills, duration, correct, wrong, created_at)
    VALUES ('very-old-player-000001', 'home', 'normal', 500, 3, 30, 95, 10, 5, 60, 200, 5, 1);`);
  old.close();
  const pg = await testDatabase();
  const res = await importFromSqlite(pg, file, quiet);
  assert.deepEqual(res.copied, { players: 1, runs: 1, keys: 0 });
  assert.deepEqual(await pg.one('SELECT mode, score, level, cleared FROM runs'), { mode: 'words', score: 500, level: 1, cleared: false });
  await pg.close();
});

test('a PGlite database kept in a folder survives a restart', async () => {
  const dir = path.dirname(tmp('x'));
  let pg = await openDatabase({ dataDir: path.join(dir, 'pglite') });
  await createModels(pg).players.ensure('restart-player-000000001');
  await pg.close();
  pg = await openDatabase({ dataDir: path.join(dir, 'pglite') });
  assert.equal((await pg.one('SELECT COUNT(*) AS n FROM players')).n, 1);
  await pg.close();
});
