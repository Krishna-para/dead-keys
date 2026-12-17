// Badges players earn. Shared by the server (which awards them) and the client (which shows earned and locked ones).
// `test` gets a summary of the player's history (see server/src/models/badge.model.js) and says if the badge is earned.

export const BADGES = [
  { id: 'first-run', name: 'First Blood', icon: '🩸', hint: 'Finish your first run.', test: (s) => s.runs >= 1 },
  { id: 'wpm-40', name: 'Quick Fingers', icon: '⚡', hint: 'Reach 40 WPM with 90%+ accuracy.', test: (s) => s.bestWpm >= 40 },
  { id: 'wpm-60', name: 'Fast Hands', icon: '⚡', hint: 'Reach 60 WPM with 90%+ accuracy.', test: (s) => s.bestWpm >= 60 },
  { id: 'wpm-80', name: 'Lightning', icon: '🌩️', hint: 'Reach 80 WPM with 90%+ accuracy.', test: (s) => s.bestWpm >= 80 },
  { id: 'wpm-100', name: 'Inhuman', icon: '👹', hint: 'Reach 100 WPM with 90%+ accuracy.', test: (s) => s.bestWpm >= 100 },
  { id: 'perfect', name: 'Sharpshooter', icon: '🎯', hint: 'Finish a run with 100% accuracy.', test: (s) => s.perfect },
  { id: 'level-8', name: 'Survivor', icon: '🛡️', hint: 'Clear level 8 in any mode.', test: (s) => s.topLevel >= 8 },
  { id: 'level-16', name: 'Veteran', icon: '🎖️', hint: 'Clear level 16 in any mode.', test: (s) => s.topLevel >= 16 },
  { id: 'level-28', name: 'Legend', icon: '👑', hint: 'Clear all 28 levels in a mode.', test: (s) => s.topLevel >= 28 },
  { id: 'all-modes', name: 'All-Rounder', icon: '🧭', hint: 'Clear level 4 in every mode.', test: (s) => s.modesAt4 >= s.modeCount },
  { id: 'runs-100', name: 'Marathon', icon: '🏃', hint: 'Play 100 runs.', test: (s) => s.runs >= 100 },
  { id: 'streak-7', name: 'On Fire', icon: '🔥', hint: 'Play 7 days in a row.', test: (s) => s.bestStreak >= 7 },
  { id: 'race-1', name: 'Racer', icon: '🏁', hint: 'Finish a race against other players.', test: (s) => s.races >= 1 },
  { id: 'race-win', name: 'First Win', icon: '🥇', hint: 'Win a race.', test: (s) => s.raceWins >= 1 },
  { id: 'race-win-10', name: 'Champion', icon: '🏆', hint: 'Win 10 races.', test: (s) => s.raceWins >= 10 },
];

export const badgeById = (id) => BADGES.find((b) => b.id === id);

// Colours players can pick for their ninja picture.
export const NINJA_COLORS = {
  cyan: '#3fd0e0',
  red: '#ef5350',
  orange: '#f2a84b',
  yellow: '#f2d24b',
  green: '#5ed38a',
  blue: '#5b8cff',
  purple: '#b48cf2',
  pink: '#f27bbd',
};
