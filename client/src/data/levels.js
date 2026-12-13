// The level path. Keep in sync with server/src/utils/levels.js.
// Clear a level: reach its target WPM with 95%+ accuracy in a finished run
// (a timed session that runs to the end, or 60+ seconds in endless).
export const LEVELS = [
  { n: 1, name: 'Recruit', wpm: 20 },
  { n: 2, name: 'Cadet', wpm: 25 },
  { n: 3, name: 'Scout', wpm: 30 },
  { n: 4, name: 'Operative', wpm: 35 },
  { n: 5, name: 'Striker', wpm: 40 },
  { n: 6, name: 'Specialist', wpm: 50 },
  { n: 7, name: 'Shadow', wpm: 60 },
  { n: 8, name: 'Phantom', wpm: 70 },
  { n: 9, name: 'Ronin', wpm: 85 },
  { n: 10, name: 'Grandmaster', wpm: 100 },
];
export const CLEAR_ACCURACY = 95;
export const MAX_LEVEL = LEVELS.length;

export const getLevel = (n) => LEVELS[Math.min(Math.max(n, 1), MAX_LEVEL) - 1];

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

/** Highest level you may play: one above the highest cleared. */
export const unlockedLevel = (levelCleared) => (unlockAll() ? MAX_LEVEL : Math.min(MAX_LEVEL, (levelCleared || 0) + 1));
