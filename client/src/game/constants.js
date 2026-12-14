// The battlefield is drawn in a fixed 1440x720 space; the canvas is scaled to fit the screen.
export const W = 1440;
export const H = 720;
export const HORIZON = 470; // where the ground starts

// Depth lanes: feet position and size. Lane 1 (middle) is used by brutes.
export const LANES = [
  { y: 500, s: 0.84 },
  { y: 532, s: 0.93 },
  { y: 564, s: 1.02 },
];

export const NINJA_X = 160; // centre of the ninja
export const NINJA_SCALE = 0.8;
export const KILL_X = NINJA_X + 80; // a zombie that reaches this x hurts you
export const SPAWN_X = W + 90;

export const JAM_TIME = 0.35; // seconds the weapon is jammed after a typo
export const MAX_LIVES = 5;

// Walking time from spawn to the ninja, by level: easy levels give more time (9.5 s at level 1, 5 s at level 28).
export const travelTime = (level) => 9.5 - ((Math.min(Math.max(level, 1), 28) - 1) / 27) * 4.5;

// Hordes: a group of zombies at once. First at 15 s, then every 25 s. Bigger at higher levels.
export const HORDE = { first: 15, every: 25, warning: 1.6 };
export const hordeSize = (level) => (level <= 7 ? 3 : level <= 14 ? 4 : level <= 21 ? 5 : 6);

export const ZOMBIE_TYPES = {
  walker: { travel: 1, size: 1, label: '' },
  runner: { travel: 0.7, size: 0.92, label: 'RUNNER' },
  tank: { travel: 1.3, size: 1.12, label: 'TANK' },
  armored: { travel: 1.05, size: 1.02, label: 'ARMORED' },
  brute: { travel: 1, size: 1, label: 'BRUTE' },
};
