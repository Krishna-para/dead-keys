// Column names are snake_case in the database; quoted aliases ("maxCombo") give the camelCase names the API uses.
import { PUBLIC_COLUMNS } from './account.model.js';

export function runModel(db) {
  return {
    /** Saves one run. Pass the transaction as q. */
    insert: (run, q = db) =>
      q.query(
        `INSERT INTO runs (player_id, mode, session, level, cleared, score, wpm, accuracy, max_combo, kills,
                           duration, correct, wrong, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
        [
          run.playerId, run.mode, run.session, run.level, !!run.cleared, run.score, run.wpm, run.accuracy,
          run.maxCombo, run.kills, run.duration, run.correct, run.wrong, Date.now(),
        ],
      ),

    recent: (playerId, limit = 30) =>
      db.query(
        `SELECT id, mode, session, level, cleared, score, wpm, accuracy, max_combo AS "maxCombo", kills,
                created_at AS "createdAt"
         FROM runs WHERE player_id = $1 ORDER BY created_at DESC, id DESC LIMIT $2`,
        [playerId, limit],
      ),

    totals: (playerId) =>
      db.one(
        `SELECT COUNT(*)                                                     AS runs,
                COALESCE(SUM(kills), 0)                                      AS kills,
                COALESCE(SUM(duration), 0)                                   AS seconds,
                COALESCE(MAX(wpm), 0)                                        AS "bestWpm",
                COALESCE(MAX(CASE WHEN correct >= 30 THEN accuracy END), 0)  AS "bestAccuracy",
                COALESCE(MAX(CASE WHEN cleared THEN level END), 0)           AS "levelCleared"
         FROM runs WHERE player_id = $1`,
        [playerId],
      ),

    // Per mode: highest cleared level (every mode has its own level path) and best WPM.
    byMode: (playerId) =>
      db.query(
        `SELECT mode,
                COALESCE(MAX(CASE WHEN cleared THEN level END), 0) AS level,
                MAX(wpm)                                           AS wpm
         FROM runs WHERE player_id = $1 GROUP BY mode`,
        [playerId],
      ),

    // Leaderboards list signed-in players only (guests can play, but don't appear).
    // All time, one mode, every player ranked:
    //   1. highest level cleared in this mode (the player's real progress, not the level of one run),
    //   2. best WPM in this mode (runs with 90%+ accuracy count before sloppier ones),
    //   3. the accuracy of that best run.
    // Runs with fewer than 20 correct characters are too short to count for WPM.
    ranking: (mode) =>
      db.query(
        `WITH per AS (
           SELECT player_id,
                  COALESCE(MAX(CASE WHEN cleared THEN level END), 0) AS level,
                  COUNT(*)                                           AS runs
           FROM runs WHERE mode = $1 GROUP BY player_id
         ),
         best AS (
           SELECT player_id, wpm, accuracy,
                  ROW_NUMBER() OVER (PARTITION BY player_id ORDER BY (accuracy >= 90) DESC, wpm DESC, accuracy DESC, id) AS rn
           FROM runs WHERE mode = $1 AND correct >= 20
         )
         SELECT p.id AS "playerId", ${PUBLIC_COLUMNS}, per.level, per.runs,
                COALESCE(b.wpm, 0) AS wpm, COALESCE(b.accuracy, 0) AS accuracy
         FROM per
         JOIN players p ON p.id = per.player_id AND p.google_sub IS NOT NULL
         LEFT JOIN avatars a ON a.player_id = p.id
         LEFT JOIN best b ON b.player_id = per.player_id AND b.rn = 1
         ORDER BY per.level DESC, wpm DESC, accuracy DESC, p.id`,
        [mode],
      ),

    // This week (since Monday 00:00 UTC), one mode: best WPM of a run with 90%+ accuracy, then that run's accuracy.
    // Everyone starts again each Monday, so new players have a real chance.
    weekly: (mode, since) =>
      db.query(
        `WITH best AS (
           SELECT player_id, wpm, accuracy,
                  COUNT(*) OVER (PARTITION BY player_id) AS runs,
                  ROW_NUMBER() OVER (PARTITION BY player_id ORDER BY wpm DESC, accuracy DESC, id) AS rn
           FROM runs WHERE mode = $1 AND created_at >= $2 AND accuracy >= 90 AND correct >= 20
         )
         SELECT p.id AS "playerId", ${PUBLIC_COLUMNS}, best.wpm, best.accuracy, best.runs
         FROM best
         JOIN players p ON p.id = best.player_id AND p.google_sub IS NOT NULL
         LEFT JOIN avatars a ON a.player_id = p.id
         WHERE best.rn = 1
         ORDER BY best.wpm DESC, best.accuracy DESC, p.id`,
        [mode, since],
      ),

    // Race wins (all modes, all time): races won against at least one other player, then races finished.
    raceWins: () =>
      db.query(
        `SELECT p.id AS "playerId", ${PUBLIC_COLUMNS},
                COUNT(*) FILTER (WHERE r.place = 1 AND r.racers >= 2) AS wins,
                COUNT(*) AS races,
                MAX(r.wpm) AS wpm
         FROM race_results r
         JOIN players p ON p.id = r.player_id AND p.google_sub IS NOT NULL
         LEFT JOIN avatars a ON a.player_id = p.id
         GROUP BY p.id, a.updated_at, a.hidden
         HAVING COUNT(*) FILTER (WHERE r.place = 1 AND r.racers >= 2) > 0
         ORDER BY wins DESC, races ASC, wpm DESC, p.id`,
      ),

    // Profile chart: best WPM (90%+ accuracy) and runs per day over the last 30 days (UTC days).
    daily: (playerId, since) =>
      db.query(
        `SELECT to_char(to_timestamp(created_at / 1000.0) AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day,
                COUNT(*) AS runs,
                COALESCE(MAX(wpm) FILTER (WHERE accuracy >= 90 AND correct >= 20), 0) AS wpm
         FROM runs WHERE player_id = $1 AND created_at >= $2
         GROUP BY day ORDER BY day`,
        [playerId, since],
      ),

    removeAll: (playerId, q = db) => q.query('DELETE FROM runs WHERE player_id = $1', [playerId]),
  };
}
