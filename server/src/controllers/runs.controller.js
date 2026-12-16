import { validateRun } from '../utils/validators.js';
import { isCleared } from '../utils/levels.js';
import { buildProgress } from './progress.controller.js';

export async function createRun(req, res) {
  const models = req.app.locals.models;
  const { keys, completed, ...run } = validateRun(req.body);
  const cleared = isCleared({ ...run, completed });

  // the run and its key stats are saved together, or not at all
  await models.db.transaction(async (tx) => {
    await models.runs.insert({ ...run, playerId: req.player.id, cleared }, tx);
    await models.keyStats.merge(req.player.id, keys, tx);
  });

  res.status(201).json({ cleared, ...(await buildProgress(models, req.player)) });
}

export async function listRuns(req, res) {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
  res.json({ runs: await req.app.locals.models.runs.recent(req.player.id, limit) });
}
