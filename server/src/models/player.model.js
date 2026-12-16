export function playerModel(db) {
  return {
    /** Returns the player, creating it on first visit (one round trip when the player already exists). */
    async ensure(id) {
      const found = await db.one('SELECT id, name FROM players WHERE id = $1', [id]);
      if (found) return found;
      await db.query('INSERT INTO players (id, name, created_at) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING', [
        id,
        `Ninja-${id.slice(0, 4).toUpperCase()}`,
        Date.now(),
      ]);
      return db.one('SELECT id, name FROM players WHERE id = $1', [id]);
    },
    get: (id) => db.one('SELECT id, name FROM players WHERE id = $1', [id]),
    rename: (id, name) => db.query('UPDATE players SET name = $1 WHERE id = $2', [name, id]),
  };
}
