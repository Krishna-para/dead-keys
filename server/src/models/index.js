import { playerModel } from './player.model.js';
import { runModel } from './run.model.js';
import { keyStatsModel } from './keyStats.model.js';
import { accountModel, badgeModel, raceModel } from './account.model.js';
import { sessionModel } from '../auth/session.js';

export function createModels(db) {
  return {
    db,
    players: playerModel(db),
    runs: runModel(db),
    keyStats: keyStatsModel(db),
    accounts: accountModel(db),
    sessions: sessionModel(db),
    badges: badgeModel(db),
    races: raceModel(db),
  };
}
