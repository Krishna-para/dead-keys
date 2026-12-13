// The level path. Keep in sync with client/src/data/levels.js.
// A level is cleared by reaching its target WPM with at least 95% accuracy
// in a finished run of 60 seconds or more of typing (or a timed session that ran to the end).
export const LEVEL_TARGETS = [20, 25, 30, 35, 40, 50, 60, 70, 85, 100];
export const MAX_LEVEL = LEVEL_TARGETS.length;
export const CLEAR_ACCURACY = 95;

export const targetFor = (level) => LEVEL_TARGETS[level - 1];

export function isCleared(run) {
  const longEnough = run.session === 'endless' ? run.duration >= 60 : run.completed;
  return longEnough && run.accuracy >= CLEAR_ACCURACY && run.wpm >= targetFor(run.level);
}
