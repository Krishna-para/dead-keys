// When a key has more than DECAY_AFTER attempts, all its numbers are scaled down.
// That keeps stats focused on how you type NOW instead of what you did months ago.
const DECAY_AFTER = 500;
const DECAY_FACTOR = 0.6;

export function keyStatsModel(db) {
  const all = db.prepare('SELECT key, attempts, errors, time_total, time_count FROM key_stats WHERE player_id = ?');
  const upsert = db.prepare(`
    INSERT INTO key_stats (player_id, key, attempts, errors, time_total, time_count)
    VALUES (@playerId, @key, @a, @e, @t, @n)
    ON CONFLICT(player_id, key) DO UPDATE SET
      attempts   = attempts   + excluded.attempts,
      errors     = errors     + excluded.errors,
      time_total = time_total + excluded.time_total,
      time_count = time_count + excluded.time_count`);
  const decay = db.prepare(`
    UPDATE key_stats
       SET attempts = attempts * @f, errors = errors * @f,
           time_total = time_total * @f, time_count = time_count * @f
     WHERE player_id = @playerId AND attempts > @limit`);
  const removeAll = db.prepare('DELETE FROM key_stats WHERE player_id = ?');

  return {
    /** Returns { a: {a, e, t, n}, ... } (attempts, errors, total ms, timed count). */
    getAll(playerId) {
      const out = {};
      for (const r of all.all(playerId)) {
        out[r.key] = { a: r.attempts, e: r.errors, t: r.time_total, n: r.time_count };
      }
      return out;
    },
    /** Adds the stats of one run. Call inside a transaction. */
    merge(playerId, keys) {
      for (const [key, k] of Object.entries(keys)) upsert.run({ playerId, key, a: k.a, e: k.e, t: k.t, n: k.n });
      decay.run({ playerId, f: DECAY_FACTOR, limit: DECAY_AFTER });
    },
    removeAll: (playerId) => removeAll.run(playerId),
  };
}
