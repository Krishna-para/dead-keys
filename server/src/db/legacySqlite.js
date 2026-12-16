// The game's first database: one SQLite file. The live game now uses Postgres (see db/database.js).
// This file is kept for one job: opening an old SQLite file, bringing it up to date (versions 1 and 2),
// so db/importSqlite.js can copy everything into Postgres once.
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { convertOldLevel } from '../utils/levels.js';

// PRAGMA user_version of a database that uses the 28-level path.
// Older databases (version 0) used 10 levels; their runs are converted once when the server starts.
export const LEVELS_VERSION = 1;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS players (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  created_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS runs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id   TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  mode        TEXT NOT NULL,
  session     TEXT NOT NULL DEFAULT 'endless',
  level       INTEGER NOT NULL DEFAULT 1,
  cleared     INTEGER NOT NULL DEFAULT 0,
  score       INTEGER NOT NULL,
  wpm         REAL NOT NULL,
  accuracy    REAL NOT NULL,
  max_combo   INTEGER NOT NULL,
  kills       INTEGER NOT NULL,
  duration    REAL NOT NULL,
  correct     INTEGER NOT NULL,
  wrong       INTEGER NOT NULL,
  created_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_runs_player ON runs(player_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_runs_board  ON runs(mode, score DESC);

-- Per-key lifetime stats used to find each player's weak keys.
-- Values are REAL because old data is decayed over time (see keyStats.model.js).
CREATE TABLE IF NOT EXISTS key_stats (
  player_id   TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  key         TEXT NOT NULL,
  attempts    REAL NOT NULL DEFAULT 0,
  errors      REAL NOT NULL DEFAULT 0,
  time_total  REAL NOT NULL DEFAULT 0,
  time_count  REAL NOT NULL DEFAULT 0,
  PRIMARY KEY (player_id, key)
);
`;

// Version 1 had "difficulty" and "wave" columns and no levels.
// Old runs are copied into the new table (as endless runs at level 1, not cleared).
function migrate(db) {
  const cols = new Set(db.prepare('PRAGMA table_info(runs)').all().map((c) => c.name));
  if (cols.has('level')) return;
  db.transaction(() => {
    db.exec('ALTER TABLE runs RENAME TO runs_v1');
    db.exec('DROP INDEX IF EXISTS idx_runs_player');
    db.exec('DROP INDEX IF EXISTS idx_runs_board');
    db.exec(SCHEMA);
    db.exec(`INSERT INTO runs (player_id, mode, score, wpm, accuracy, max_combo, kills, duration, correct, wrong, created_at)
             SELECT player_id, CASE WHEN mode = 'code' THEN 'code' ELSE 'words' END, score, wpm, accuracy, max_combo,
                    kills, duration, correct, wrong, created_at
             FROM runs_v1`);
    db.exec('DROP TABLE runs_v1');
  })();
}

// The 10-level path became 28 levels (+3 WPM each, Code at 70%). Each saved run's level is mapped to the
// highest new level whose target the old level's target already beat, in the same mode. So a cleared old
// level stays cleared, nobody loses progress, and nobody gets a level they did not type for.
function convertLevels(db) {
  if (db.pragma('user_version', { simple: true }) >= LEVELS_VERSION) return;
  const rows = db.prepare('SELECT id, mode, level FROM runs').all();
  const update = db.prepare('UPDATE runs SET level = ? WHERE id = ?');
  db.transaction(() => {
    for (const r of rows) update.run(convertOldLevel(r.level, r.mode), r.id);
    db.pragma(`user_version = ${LEVELS_VERSION}`);
  })();
  if (rows.length) console.log(`Converted ${rows.length} saved runs to the 28-level path`);
}

// The game used to be called Typing Ninja. If only the old database file exists, rename it so progress is kept.
function adoptOldDatabase(file) {
  const old = path.join(path.dirname(file), 'typing-ninja.db');
  if (path.basename(file) !== 'dead-keys.db' || fs.existsSync(file) || !fs.existsSync(old)) return;
  for (const ext of ['', '-wal', '-shm']) {
    if (fs.existsSync(old + ext)) fs.renameSync(old + ext, file + ext);
  }
  console.log(`Moved ${old} to ${file}`);
}

/** Opens (and creates, if needed) an SQLite database, upgraded to the latest layout. Use ':memory:' for tests. */
export function openSqlite(file) {
  if (file !== ':memory:') {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    adoptOldDatabase(file);
  }
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(SCHEMA);
  migrate(db);
  // created after the upgrade, because very old databases get the "cleared" column there
  db.exec('CREATE INDEX IF NOT EXISTS idx_runs_mode_player ON runs(mode, player_id, cleared, level)');
  convertLevels(db);
  return db;
}
