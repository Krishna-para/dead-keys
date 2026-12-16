// The live connection (Socket.io): races, who's online, challenges and the activity feed.
// One connection is shared by the whole app; it opens when the app loads.
// In development Vite forwards /socket.io to the Express server on :4000 (see vite.config.js).
import { io } from 'socket.io-client';
import { getPlayerId } from './api.js';

const TAB_KEY = 'tn.raceId';
const NAME_KEY = 'tn.raceName';

/**
 * Each browser tab races as its own player, so you can test a race in two tabs of the same browser.
 * The id is kept per tab (sessionStorage), so reloading the page rejoins the same room as the same player.
 */
function raceId() {
  try {
    let id = sessionStorage.getItem(TAB_KEY);
    if (!id) {
      id = makeId();
      sessionStorage.setItem(TAB_KEY, id);
    }
    return id;
  } catch {
    return (raceId.fallback ||= makeId());
  }
}

function makeId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return 'r' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export const myRaceId = raceId;

export function getRaceName(fallback) {
  try {
    return localStorage.getItem(NAME_KEY) || fallback || 'Ninja';
  } catch {
    return fallback || 'Ninja';
  }
}

export function setRaceName(name) {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    /* ignore */
  }
}

let socket = null;
let currentName = 'Ninja';

/**
 * The shared connection. The name is sent each time it (re)connects.
 * playerId is this tab's racing identity; personId is the saved-progress id, so two tabs of one person count once as online.
 * Neither is ever shown to other players: they see a random handle.
 */
export function getRaceSocket(name) {
  if (name) currentName = name;
  if (!socket) {
    socket = io({
      autoConnect: false,
      transports: ['websocket', 'polling'],
      auth: (cb) => cb({ playerId: raceId(), personId: getPlayerId(), name: currentName }),
    });
  }
  return socket;
}

/** Sends an event and waits for the server's answer (or a timeout). */
export function ask(s, event, body, ms = 6000) {
  return new Promise((resolve) => {
    s.timeout(ms).emit(event, body, (err, res) => resolve(err ? { ok: false, error: 'No answer from the server. Check your connection.' } : res));
  });
}

/** The link friends open to join a room. */
export const inviteLink = (code) => `${window.location.origin}/race/${code}`;
