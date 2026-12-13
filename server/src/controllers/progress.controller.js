import { validateName } from '../utils/validators.js';

/** Everything the client needs to know about one player. */
export function buildProgress(models, player) {
  return {
    player: { id: player.id, name: player.name },
    totals: models.runs.totals(player.id),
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
