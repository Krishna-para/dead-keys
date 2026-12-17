import { validateRun } from '../utils/validators.js';
import { isCleared } from '../utils/levels.js';
import { buildProgress } from './progress.controller.js';

export async function createRun(req, res) {
  const models = req.app.locals.models;
  const { keys, completed, ...run } = validateRun(req.body);
  const cleared = isCleared({ ...run, completed });
  const before = (await models.runs.byMode(req.player.id)).find((r) => r.mode === run.mode); // for the activity feed

  // the run and its key stats are saved together, or not at all
  await models.db.transaction(async (tx) => {
    await models.runs.insert({ ...run, playerId: req.player.id, cleared }, tx);
    await models.keyStats.merge(req.player.id, keys, tx);
  });

  // signed-in players earn badges (guests get theirs when they sign in)
  const [progress, badges] = await Promise.all([buildProgress(models, req.player), req.account ? models.badges.award(req.player.id) : []]);
  res.status(201).json({ cleared, ...progress, newBadges: badges });
  if (badges.length) req.app.locals.events.emit('badges', { playerId: req.player.id, badges });

  req.app.locals.events.emit('run', {
    playerId: req.player.id,
    mode: run.mode,
    wpm: run.wpm,
    accuracy: run.accuracy,
    prevLevel: before?.level || 0,
    newLevel: progress.totals.levels[run.mode] || 0,
    prevBest: before?.wpm || 0,
  });
}

export async function listRuns(req, res) {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
  res.json({ runs: await req.app.locals.models.runs.recent(req.player.id, limit) });
}
