import { playerModel } from './player.model.js';
import { runModel } from './run.model.js';
import { keyStatsModel } from './keyStats.model.js';

export function createModels(db) {
  return { db, players: playerModel(db), runs: runModel(db), keyStats: keyStatsModel(db) };
}
