import { validateName } from '../utils/validators.js';
import { MODES, emptyLevels } from '../utils/levels.js';

/** Highest cleared level and best WPM for each mode, with every mode present. */
function perMode(rows) {
  const levels = emptyLevels();
  const best = emptyLevels();
  for (const r of rows) {
    if (!MODES.includes(r.mode)) continue;
    levels[r.mode] = r.level;
    best[r.mode] = r.wpm;
  }
  return { levels, bestWpmByMode: best };
}

/** Everything the client needs to know about one player. The four reads run at the same time. */
export async function buildProgress(models, player) {
  const [totals, byMode, keys, recent] = await Promise.all([
    models.runs.totals(player.id),
    models.runs.byMode(player.id),
    models.keyStats.getAll(player.id),
    models.runs.recent(player.id, 30),
  ]);
  return {
    player: { id: player.id, name: player.name },
    // levels: highest level cleared in each mode. levelCleared: the best of those (it unlocks characters and weapons).
    totals: { ...totals, ...perMode(byMode) },
    keys,
    history: recent.reverse(), // oldest first, for charts
  };
}

export async function getProgress(req, res) {
  res.json(await buildProgress(req.app.locals.models, req.player));
}

export async function resetProgress(req, res) {
  const models = req.app.locals.models;
  await models.db.transaction(async (tx) => {
    await models.runs.removeAll(req.player.id, tx);
    await models.keyStats.removeAll(req.player.id, tx);
  });
  res.json(await buildProgress(models, req.player));
}

export async function renamePlayer(req, res) {
  const models = req.app.locals.models;
  await models.players.rename(req.player.id, validateName(req.body));
  res.json(await buildProgress(models, await models.players.get(req.player.id)));
}
