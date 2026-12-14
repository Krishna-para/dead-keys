// The level path lives in shared/levels.js so the client and the server can never disagree.
import { MAX_LEVEL, nextLevel } from '../../../shared/levels.js';

export * from '../../../shared/levels.js';

// Open the game with ?unlock=1 to play every level and use every item (handy while developing).
if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('unlock')) {
  try {
    sessionStorage.setItem('tn.unlock', '1');
  } catch {
    /* ignore */
  }
}
const unlockAll = () => {
  try {
    return sessionStorage.getItem('tn.unlock') === '1';
  } catch {
    return false;
  }
};

/** Highest level you may play, given the highest level cleared. */
export const unlockedLevel = (levelCleared) => (unlockAll() ? MAX_LEVEL : nextLevel(levelCleared));
