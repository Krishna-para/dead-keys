import { validateName } from '../utils/validators.js';
import { MODES, emptyLevels } from '../utils/levels.js';

/** Highest cleared level and best WPM for each mode, with every mode present. */
function perMode(models, playerId) {
  const levels = emptyLevels();
  const best = emptyLevels();
  for (const r of models.runs.byMode(playerId)) {
    if (!MODES.includes(r.mode)) continue;
    levels[r.mode] = r.level;
    best[r.mode] = r.wpm;
  }
  return { levels, bestWpmByMode: best };
}

/** Everything the client needs to know about one player. */
export function buildProgress(models, player) {
  return {
    player: { id: player.id, name: player.name },
    // levels: highest level cleared in each mode. levelCleared: the best of those (it unlocks characters and weapons).
    totals: { ...models.runs.totals(player.id), ...perMode(models, player.id) },
    keys: models.keyStats.getAll(player.id),
    history: models.runs.recent(player.id, 30).reverse(), // oldest first, for charts
  };
}

export function getProgress(req, res) {
  res.json(buildProgress(req.app.locals.models, req.player));
}

export function resetProgress(req, res) {
  const models = req.app.locals.models;
  models.db.transaction(() => {
    models.runs.removeAll(req.player.id);
    models.keyStats.removeAll(req.player.id);
  })();
  res.json(buildProgress(models, req.player));
}

export function renamePlayer(req, res) {
  const models = req.app.locals.models;
  models.players.rename(req.player.id, validateName(req.body));
  res.json(buildProgress(models, models.players.get(req.player.id)));
}
