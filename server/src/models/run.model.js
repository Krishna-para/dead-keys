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

  // Leaderboard of one mode, every player ranked:
  //   1. highest level cleared in this mode (the player's real progress, not the level of one run),
  //   2. best WPM in this mode (runs with 90%+ accuracy count before sloppier ones),
  //   3. the accuracy of that best run.
  // Runs with fewer than 20 correct characters are too short to count for WPM.
  const ranking = db.prepare(`
    WITH per AS (
      SELECT player_id,
             COALESCE(MAX(CASE WHEN cleared = 1 THEN level END), 0) AS level,
             COUNT(*)                                              AS runs
      FROM runs WHERE mode = @mode GROUP BY player_id
    ),
    best AS (
      SELECT player_id, wpm, accuracy,
             ROW_NUMBER() OVER (PARTITION BY player_id ORDER BY (accuracy >= 90) DESC, wpm DESC, accuracy DESC, id) AS rn
      FROM runs WHERE mode = @mode AND correct >= 20
    )
    SELECT p.id AS playerId, p.name, per.level, per.runs,
           COALESCE(b.wpm, 0) AS wpm, COALESCE(b.accuracy, 0) AS accuracy
    FROM per
    JOIN players p ON p.id = per.player_id
    LEFT JOIN best b ON b.player_id = per.player_id AND b.rn = 1
    ORDER BY per.level DESC, wpm DESC, accuracy DESC, p.id`);

  const removeAll = db.prepare('DELETE FROM runs WHERE player_id = ?');

  return {
    insert: (run) => insert.run({ ...run, cleared: run.cleared ? 1 : 0, createdAt: Date.now() }),
    recent: (playerId, limit = 30) => recent.all(playerId, limit).map((r) => ({ ...r, cleared: !!r.cleared })),
    totals: (playerId) => totals.get(playerId),
    byMode: (playerId) => byMode.all(playerId),
    ranking: (mode) => ranking.all({ mode }),
    removeAll: (playerId) => removeAll.run(playerId),
  };
}
