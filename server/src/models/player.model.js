export function playerModel(db) {
  const insert = db.prepare('INSERT INTO players (id, name, created_at) VALUES (?, ?, ?) ON CONFLICT(id) DO NOTHING');
  const get = db.prepare('SELECT id, name FROM players WHERE id = ?');
  const rename = db.prepare('UPDATE players SET name = ? WHERE id = ?');

  return {
    /** Returns the player, creating it on first visit. */
    ensure(id) {
      insert.run(id, `Ninja-${id.slice(0, 4).toUpperCase()}`, Date.now());
      return get.get(id);
    },
    get: (id) => get.get(id),
    rename: (id, name) => rename.run(name, id),
  };
}
