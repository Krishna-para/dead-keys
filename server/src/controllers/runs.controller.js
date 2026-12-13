import { validateRun } from '../utils/validators.js';
import { isCleared } from '../utils/levels.js';
import { buildProgress } from './progress.controller.js';

export function createRun(req, res) {
  const models = req.app.locals.models;
  const { keys, completed, ...run } = validateRun(req.body);
  const cleared = isCleared({ ...run, completed });

  models.db.transaction(() => {
    models.runs.insert({ ...run, playerId: req.player.id, cleared });
    models.keyStats.merge(req.player.id, keys);
  })();

  res.status(201).json({ cleared, ...buildProgress(models, req.player) });
}

export function listRuns(req, res) {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
  res.json({ runs: req.app.locals.models.runs.recent(req.player.id, limit) });
}
