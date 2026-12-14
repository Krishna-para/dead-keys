export function runModel(db) {
  const insert = db.prepare(`
    INSERT INTO runs (player_id, mode, session, level, cleared, score, wpm, accuracy, max_combo, kills,
                      duration, correct, wrong, created_at)
    VALUES (@playerId, @mode, @session, @level, @cleared, @score, @wpm, @accuracy, @maxCombo, @kills,
            @duration, @correct, @wrong, @createdAt)`);

  const recent = db.prepare(`
    SELECT id, mode, session, level, cleared, score, wpm, accuracy, max_combo AS maxCombo, kills,
           created_at AS createdAt
    FROM runs WHERE player_id = ? ORDER BY created_at DESC, id DESC LIMIT ?`);

  const totals = db.prepare(`
    SELECT COUNT(*)                                                    AS runs,
           COALESCE(SUM(kills), 0)                                     AS kills,
           COALESCE(SUM(duration), 0)                                  AS seconds,
           COALESCE(MAX(wpm), 0)                                       AS bestWpm,
           COALESCE(MAX(CASE WHEN correct >= 30 THEN accuracy END), 0) AS bestAccuracy,
           COALESCE(MAX(CASE WHEN cleared = 1 THEN level END), 0)      AS levelCleared
    FROM runs WHERE player_id = ?`);

  // Per mode: highest cleared level (every mode has its own level path) and best WPM.
  const byMode = db.prepare(`
    SELECT mode,
           COALESCE(MAX(CASE WHEN cleared = 1 THEN level END), 0) AS level,
           MAX(wpm)                                              AS wpm
    FROM runs WHERE player_id = ? GROUP BY mode`);

  // Best run per player (SQLite returns the row that holds MAX(score)).
  const board = db.prepare(`
    SELECT p.id AS playerId, p.name, MAX(r.score) AS score, r.level, r.wpm, r.accuracy
    FROM runs r JOIN players p ON p.id = r.player_id
    WHERE r.mode = ?
    GROUP BY r.player_id
    ORDER BY score DESC
    LIMIT ?`);

  const removeAll = db.prepare('DELETE FROM runs WHERE player_id = ?');

  return {
    insert: (run) => insert.run({ ...run, cleared: run.cleared ? 1 : 0, createdAt: Date.now() }),
    recent: (playerId, limit = 30) => recent.all(playerId, limit).map((r) => ({ ...r, cleared: !!r.cleared })),
    totals: (playerId) => totals.get(playerId),
    byMode: (playerId) => byMode.all(playerId),
    leaderboard: (mode, limit = 20) => board.all(mode, limit),
    removeAll: (playerId) => removeAll.run(playerId),
  };
}
