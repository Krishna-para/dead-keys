// Rules for multiplayer races, shared by the React client and the Express server.

import { MAX_LEVEL, MODES } from './levels.js';

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;
export const DURATIONS = [60, 120, 240]; // seconds
export const MIN_ACCURACY = 90; // below this, a racer ranks after everyone who reached it
export const COUNTDOWN_MS = 3000;
export const RACE_CHARACTER = 'shadow'; // everyone races with the same character and weapon: no score bonuses
export const RACE_WEAPON = 'smg';
export const ROOM_CODE_LENGTH = 6;
export const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I, easy to read out

export const DEFAULT_RACE_SETTINGS = { content: 'words', level: 1, duration: 60 };

/** Cleans settings sent by the host. Anything invalid falls back to the default. */
export function cleanRaceSettings(s = {}) {
  const level = Math.round(Number(s.level));
  return {
    content: MODES.includes(s.content) ? s.content : DEFAULT_RACE_SETTINGS.content,
    level: level >= 1 && level <= MAX_LEVEL ? level : DEFAULT_RACE_SETTINGS.level,
    duration: DURATIONS.includes(Number(s.duration)) ? Number(s.duration) : DEFAULT_RACE_SETTINGS.duration,
  };
}

export const isRoomCode = (code) =>
  typeof code === 'string' && code.length === ROOM_CODE_LENGTH && [...code].every((c) => ROOM_CODE_CHARS.includes(c));

/**
 * Ranks racers. Order:
 *   1. who reached the end of the race, then who ran out of lives, then who left;
 *   2. within each group, 90%+ accuracy before below 90%;
 *   3. then highest WPM, then highest accuracy.
 * players: [{ id, name, result: { wpm, accuracy, lives, ... } | null, left? }]
 */
export function rankRacers(players) {
  const group = (p) => (!p.result ? 2 : p.result.lives > 0 ? 0 : 1);
  return [...players]
    .map((p) => ({ ...p, status: ['finished', 'out of lives', 'left'][group(p)] }))
    .sort((a, b) => {
      const ga = group(a);
      const gb = group(b);
      if (ga !== gb) return ga - gb;
      if (!a.result || !b.result) return 0;
      const qa = a.result.accuracy >= MIN_ACCURACY ? 0 : 1;
      const qb = b.result.accuracy >= MIN_ACCURACY ? 0 : 1;
      if (qa !== qb) return qa - qb;
      if (b.result.wpm !== a.result.wpm) return b.result.wpm - a.result.wpm;
      return b.result.accuracy - a.result.accuracy;
    })
    .map((p, i) => ({ ...p, place: i + 1 }));
}
