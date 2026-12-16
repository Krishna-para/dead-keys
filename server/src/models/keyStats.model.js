// When a key has more than DECAY_AFTER attempts, all its numbers are scaled down.
// That keeps stats focused on how you type NOW instead of what you did months ago.
const DECAY_AFTER = 500;
const DECAY_FACTOR = 0.6;

export function keyStatsModel(db) {
  return {
    /** Returns { a: {a, e, t, n}, ... } (attempts, errors, total ms, timed count). */
    async getAll(playerId) {
      const rows = await db.query(
        'SELECT key, attempts, errors, time_total, time_count FROM key_stats WHERE player_id = $1',
        [playerId],
      );
      const out = {};
      for (const r of rows) out[r.key] = { a: r.attempts, e: r.errors, t: r.time_total, n: r.time_count };
      return out;
    },

    /** Adds the stats of one run, all keys in one statement. Pass the transaction as q. */
    async merge(playerId, keys, q = db) {
      const list = Object.entries(keys);
      if (list.length) {
        await q.query(
          `INSERT INTO key_stats (player_id, key, attempts, errors, time_total, time_count)
           SELECT $1, k, a, e, t, n
           FROM unnest($2::text[], $3::float8[], $4::float8[], $5::float8[], $6::float8[]) AS u(k, a, e, t, n)
           ON CONFLICT (player_id, key) DO UPDATE SET
             attempts   = key_stats.attempts   + EXCLUDED.attempts,
             errors     = key_stats.errors     + EXCLUDED.errors,
             time_total = key_stats.time_total + EXCLUDED.time_total,
             time_count = key_stats.time_count + EXCLUDED.time_count`,
          [
            playerId,
            list.map(([key]) => key),
            list.map(([, k]) => k.a),
            list.map(([, k]) => k.e),
            list.map(([, k]) => k.t),
            list.map(([, k]) => k.n),
          ],
        );
      }
      await q.query(
        `UPDATE key_stats
            SET attempts = attempts * $2, errors = errors * $2, time_total = time_total * $2, time_count = time_count * $2
          WHERE player_id = $1 AND attempts > $3`,
        [playerId, DECAY_FACTOR, DECAY_AFTER],
      );
    },

    removeAll: (playerId, q = db) => q.query('DELETE FROM key_stats WHERE player_id = $1', [playerId]),
  };
}
