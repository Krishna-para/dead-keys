// One-time move from the old SQLite file to Postgres.
//
// When the server starts and the Postgres database has never imported anything, it looks for the old SQLite file
// (DB_PATH). If the file is there, every player, run and key stat is copied in ONE transaction, together with a
// marker in the meta table. So the copy happens exactly once: all of it or none of it, never twice.
// The SQLite file itself is left in place as a backup.

import fs from 'node:fs';
import { openSqlite } from './legacySqlite.js';

const MARK = 'sqlite_import';
const LOCK = 7_210_001; // any fixed number: stops two servers starting at once from both importing
const BATCH = 1000;

async function inBatches(rows, fn) {
  for (let i = 0; i < rows.length; i += BATCH) await fn(rows.slice(i, i + BATCH));
}

/**
 * Copies the old SQLite data into Postgres if that has not happened yet.
 * Returns what happened: { copied: { players, runs, keys } } or { skipped: 'already' | 'no file' }.
 */
export async function importFromSqlite(db, file, { log = console.log } = {}) {
  if (await db.one('SELECT value FROM meta WHERE key = $1', [MARK])) return { skipped: 'already' };
  if (!file || !fs.existsSync(file)) return { skipped: 'no file' };

  const old = openSqlite(file); // also brings a very old file up to date first
  try {
    const players = old.prepare('SELECT id, name, created_at FROM players ORDER BY created_at, id').all();
    const runs = old
      .prepare(
        `SELECT player_id, mode, session, level, cleared, score, wpm, accuracy, max_combo, kills, duration, correct,
                wrong, created_at
         FROM runs ORDER BY id`,
      )
      .all();
    const keys = old.prepare('SELECT player_id, key, attempts, errors, time_total, time_count FROM key_stats').all();

    const result = await db.transaction(async (tx) => {
      await tx.query('SELECT pg_advisory_xact_lock($1)', [LOCK]);
      if (await tx.one('SELECT value FROM meta WHERE key = $1', [MARK])) return { skipped: 'already' };

      await inBatches(players, (b) =>
        tx.query(
          `INSERT INTO players (id, name, created_at)
           SELECT * FROM unnest($1::text[], $2::text[], $3::bigint[])
           ON CONFLICT (id) DO NOTHING`,
          [b.map((p) => p.id), b.map((p) => p.name), b.map((p) => p.created_at)],
        ),
      );

      const col = (b, k) => b.map((r) => r[k]);
      await inBatches(runs, (b) =>
        tx.query(
          `INSERT INTO runs (player_id, mode, session, level, cleared, score, wpm, accuracy, max_combo, kills,
                             duration, correct, wrong, created_at)
           SELECT * FROM unnest($1::text[], $2::text[], $3::text[], $4::int[], $5::bool[], $6::int[], $7::float8[],
                                $8::float8[], $9::int[], $10::int[], $11::float8[], $12::int[], $13::int[], $14::bigint[])`,
          [
            col(b, 'player_id'), col(b, 'mode'), col(b, 'session'), col(b, 'level'), b.map((r) => !!r.cleared),
            col(b, 'score'), col(b, 'wpm'), col(b, 'accuracy'), col(b, 'max_combo'), col(b, 'kills'),
            col(b, 'duration'), col(b, 'correct'), col(b, 'wrong'), col(b, 'created_at'),
          ],
        ),
      );

      await inBatches(keys, (b) =>
        tx.query(
          `INSERT INTO key_stats (player_id, key, attempts, errors, time_total, time_count)
           SELECT * FROM unnest($1::text[], $2::text[], $3::float8[], $4::float8[], $5::float8[], $6::float8[])
           ON CONFLICT (player_id, key) DO NOTHING`,
          [col(b, 'player_id'), col(b, 'key'), col(b, 'attempts'), col(b, 'errors'), col(b, 'time_total'), col(b, 'time_count')],
        ),
      );

      const copied = { players: players.length, runs: runs.length, keys: keys.length };
      await tx.query('INSERT INTO meta (key, value) VALUES ($1, $2)', [
        MARK,
        JSON.stringify({ at: new Date().toISOString(), from: file, ...copied }),
      ]);
      return { copied };
    });

    if (result.copied) {
      const c = result.copied;
      log(`Copied ${c.players} players, ${c.runs} runs and ${c.keys} key stats from ${file} into Postgres (one time only)`);
    }
    return result;
  } finally {
    old.close();
  }
}
