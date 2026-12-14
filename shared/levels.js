// The level path, shared by the React client and the Express server (one source of truth).
//
// 28 levels. Each level asks for 3 WPM more than the one before: 20, 23, 26 ... 101.
// Code is slower to type for everyone (brackets, symbols), so its targets are 70% of that: 14, 16, 18 ... 71.
// Every mode (words, sentences, quotes, code) has its own progress through the levels.
//
// Clear a level: reach its target WPM with 95%+ accuracy in a finished run
// (a timed session that runs to the end, or 60+ seconds in endless).

export const MODES = ['words', 'sentences', 'quotes', 'code'];
export const MAX_LEVEL = 28;
export const CLEAR_ACCURACY = 95;

export const START_WPM = 20;
export const WPM_STEP = 3;
export const MODE_FACTOR = { words: 1, sentences: 1, quotes: 1, code: 0.7 };

// 7 ranks of 4 levels each: Recruit I, Recruit II, Recruit III, Recruit IV, Cadet I ...
export const RANKS = ['Recruit', 'Cadet', 'Scout', 'Operative', 'Shadow', 'Phantom', 'Grandmaster'];
export const LEVELS_PER_RANK = 4;
const ROMAN = ['I', 'II', 'III', 'IV'];

const clampLevel = (n) => Math.min(Math.max(Math.round(n) || 1, 1), MAX_LEVEL);

/** Target WPM for a level in a mode. */
export function targetWpm(level, mode = 'words') {
  const base = START_WPM + WPM_STEP * (clampLevel(level) - 1);
  return Math.round(base * (MODE_FACTOR[mode] ?? 1));
}

/** 0-based rank index of a level (0 = Recruit ... 6 = Grandmaster). */
export const rankOf = (level) => Math.floor((clampLevel(level) - 1) / LEVELS_PER_RANK);

/** "Scout III" */
export const levelName = (level) => {
  const n = clampLevel(level);
  return `${RANKS[rankOf(n)]} ${ROMAN[(n - 1) % LEVELS_PER_RANK]}`;
};

/** { n, name, rank, wpm } for a level in a mode. */
export const getLevel = (level, mode = 'words') => {
  const n = clampLevel(level);
  return { n, name: levelName(n), rank: RANKS[rankOf(n)], wpm: targetWpm(n, mode) };
};

/** Every level of a mode, for lists. */
export const levelsFor = (mode = 'words') => Array.from({ length: MAX_LEVEL }, (_, i) => getLevel(i + 1, mode));

/** The highest level whose target is at or below this WPM (0 if none). */
export function levelForWpm(wpm, mode = 'words') {
  let best = 0;
  for (let n = 1; n <= MAX_LEVEL; n++) if (targetWpm(n, mode) <= wpm) best = n;
  return best;
}

export function isCleared(run) {
  const longEnough = run.session === 'endless' ? run.duration >= 60 : run.completed;
  return longEnough && run.accuracy >= CLEAR_ACCURACY && run.wpm >= targetWpm(run.level, run.mode);
}

/** Levels cleared per mode, with every mode present: { words: 3, sentences: 0, ... } */
export const emptyLevels = () => Object.fromEntries(MODES.map((m) => [m, 0]));

/** Highest level you may play in a mode: one above the highest cleared. */
export const nextLevel = (cleared) => Math.min(MAX_LEVEL, (cleared || 0) + 1);

// ---- the old 10-level path, only used to convert saved progress once ----
export const OLD_TARGETS = [20, 25, 30, 35, 40, 50, 60, 70, 85, 100];

/** Maps a level of the old 10-level path to the new path: the highest new level the old target already beat. */
export function convertOldLevel(oldLevel, mode) {
  const target = OLD_TARGETS[Math.min(Math.max(oldLevel, 1), OLD_TARGETS.length) - 1];
  return Math.max(1, levelForWpm(target, mode));
}
