import { randomInt } from 'node:crypto';
import { Server } from 'socket.io';
import { isValidPlayerId } from '../utils/validators.js';
import { MAX_LEVEL, MODES } from '../../../shared/levels.js';
import {
  COUNTDOWN_MS,
  MAX_PLAYERS,
  MIN_PLAYERS,
  ROOM_CODE_CHARS,
  ROOM_CODE_LENGTH,
  cleanRaceSettings,
  isRoomCode,
  rankRacers,
} from '../../../shared/race.js';

// Multiplayer races over Socket.io.
//
// No game runs on the server. Every player's browser runs its own game with the same seed, so everyone gets the
// same zombies. The server only keeps the rooms, starts races, passes live progress between players and ranks the
// results. Rooms live in memory: they are short-lived, and a redeploy simply ends them.

const INTRO_MS = 2200; // the game's "get ready" intro before the first zombie
const GRACE_MS = 20_000; // extra wait for slow finishers before a race is closed anyway
const LOBBY_DROP_MS = 30_000; // a disconnected player stays in the lobby this long, so a page reload can rejoin
const EMPTY_ROOM_MS = 60_000; // a room with nobody connected is deleted after this
const PROGRESS_EVERY_MS = 150; // live progress is passed on at most this often per player
const MAX_ROOMS = 500;

const num = (v, min, max) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : min);

function cleanStats(s = {}) {
  return {
    wpm: Math.round(num(s.wpm, 0, 400) * 10) / 10,
    accuracy: Math.round(num(s.accuracy, 0, 100) * 10) / 10,
    kills: Math.round(num(s.kills, 0, 10_000)),
    lives: Math.round(num(s.lives, 0, 10)),
    chars: Math.round(num(s.chars, 0, 100_000)), // correct characters typed: a racer's position on the track
    score: Math.round(num(s.score, 0, 10_000_000)),
    elapsed: Math.round(num(s.elapsed ?? s.duration, 0, 600) * 10) / 10,
  };
}

export function cleanName(name) {
  const s = typeof name === 'string' ? name.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 20) : '';
  return s || 'Ninja';
}

/**
 * Attaches the race server to an http server.
 * Returns { io, rooms, close } (rooms is exposed for tests).
 */
/**
 * authenticate(cookieHeader) -> the signed-in player ({ id, name, ... }) or null. Signed-in players race under their
 * callsign; guests can't take a signed-in player's callsign (they get "(guest)" after it).
 */
export function attachRace(httpServer, { timers = { setTimeout, clearTimeout }, onEvent = () => {}, authenticate = null, isAccountName = null } = {}) {
  const io = new Server(httpServer, {
    serveClient: false,
    maxHttpBufferSize: 10_000, // race messages are tiny
    pingInterval: 10_000,
    pingTimeout: 8_000,
  });
  const rooms = new Map(); // code -> room

  // ---------- helpers ----------
  function newCode() {
    for (;;) {
      let code = '';
      for (let i = 0; i < ROOM_CODE_LENGTH; i++) code += ROOM_CODE_CHARS[randomInt(ROOM_CODE_CHARS.length)];
      if (!rooms.has(code)) return code;
    }
  }

  function publicRoom(room) {
    return {
      code: room.code,
      hostId: room.hostId,
      public: room.public, // listed in "Open races" for anyone to join
      state: room.state, // 'lobby' | 'countdown' | 'racing'
      settings: room.settings,
      raceId: room.raceId,
      players: [...room.players.values()].map((p) => ({
        id: p.id,
        name: p.name,
        slot: p.slot,
        connected: p.connected,
        racing: room.state !== 'lobby' && p.racing,
        finished: !!p.result,
        gaveUp: !!p.gaveUp,
      })),
      lastResults: room.lastResults,
    };
  }

  const broadcast = (room) => io.to(room.code).emit('room:state', publicRoom(room));

  function setTimer(room, key, ms, fn) {
    timers.clearTimeout(room.timers[key]);
    room.timers[key] = timers.setTimeout(fn, ms);
  }

  function clearTimer(room, key) {
    timers.clearTimeout(room.timers[key]);
    delete room.timers[key];
  }

  function deleteRoom(room) {
    Object.values(room.timers).forEach((t) => timers.clearTimeout(t));
    rooms.delete(room.code);
  }

  function pickNewHost(room) {
    if (room.players.has(room.hostId) && room.players.get(room.hostId).connected) return;
    const next = [...room.players.values()].find((p) => p.connected) || [...room.players.values()][0];
    if (next) room.hostId = next.id;
  }

  /** Each player keeps a colour slot (0-3) for the whole time they are in the room. */
  function freeSlot(room) {
    const used = new Set([...room.players.values()].map((p) => p.slot));
    for (let i = 0; i < MAX_PLAYERS; i++) if (!used.has(i)) return i;
    return 0;
  }

  function removePlayer(room, playerId) {
    const p = room.players.get(playerId);
    if (!p) return;
    if (room.state !== 'lobby' && p.racing) {
      // keep them until the race ends, so the results can show that they left
      p.connected = false;
      p.left = true;
    } else {
      room.players.delete(playerId);
    }
    if (![...room.players.values()].some((q) => q.connected)) {
      deleteRoom(room);
      return;
    }
    pickNewHost(room);
    checkRaceOver(room);
    broadcast(room);
  }

  function leaveCurrentRoom(socket) {
    const room = rooms.get(socket.data.code);
    socket.data.code = null;
    if (!room) return;
    socket.leave(room.code);
    removePlayer(room, socket.data.playerId);
  }

  // ---------- race flow ----------
  function startRace(room) {
    // anyone who isn't connected right now sits this race out
    for (const p of [...room.players.values()]) if (!p.connected) room.players.delete(p.id);
    room.raceId += 1;
    room.seed = randomInt(1, 2 ** 31 - 1);
    room.state = 'countdown';
    for (const p of room.players.values()) {
      p.racing = true;
      p.result = null;
      p.progress = null;
      p.left = false;
      p.gaveUp = false;
    }
    onEvent('race-start', { players: room.players.size, settings: room.settings });
    io.to(room.code).emit('race:start', {
      raceId: room.raceId,
      seed: room.seed,
      settings: room.settings,
      startsIn: COUNTDOWN_MS,
    });
    setTimer(room, 'go', COUNTDOWN_MS, () => {
      room.state = 'racing';
      broadcast(room);
    });
    setTimer(room, 'deadline', COUNTDOWN_MS + INTRO_MS + room.settings.duration * 1000 + GRACE_MS, () => endRace(room));
    broadcast(room);
  }

  function checkRaceOver(room) {
    if (room.state === 'lobby') return;
    const racers = [...room.players.values()].filter((p) => p.racing);
    // a racer who left, gave up or lost the connection no longer holds the race up
    if (racers.every((p) => p.result || p.gaveUp || !p.connected)) endRace(room);
  }

  /** A guest can't use a signed-in player's callsign. */
  async function guestName(name) {
    if (!isAccountName || !(await isAccountName(name))) return name;
    return `${name.slice(0, 13)} (guest)`;
  }

  function endRace(room) {
    if (room.state === 'lobby' || !rooms.has(room.code)) return;
    clearTimer(room, 'go');
    clearTimer(room, 'deadline');
    const racers = [...room.players.values()].filter((p) => p.racing);
    room.lastResults = {
      raceId: room.raceId,
      settings: room.settings,
      // a racer still connected whose final result never arrived is ranked on their last live numbers
      ranking: rankRacers(
        racers.map((p) => ({
          id: p.id, name: p.name, slot: p.slot,
          result: p.result || (p.connected && !p.gaveUp && !p.left ? p.progress : null),
        })),
      ),
    };
    room.state = 'lobby';
    for (const p of [...room.players.values()]) {
      p.racing = false;
      if (p.left) room.players.delete(p.id);
    }
    if (racers.length > 1) {
      const accountOf = new Map(racers.map((p) => [p.id, p.accountId]));
      onEvent('race-results', {
        settings: room.settings,
        results: room.lastResults.ranking
          .map((r, i) => ({ accountId: accountOf.get(r.id), place: i + 1, racers: racers.length, result: r.result }))
          .filter((r) => r.accountId && r.result),
      });
    }
    const winner = room.lastResults.ranking[0];
    if (winner?.result && racers.length > 1) {
      onEvent('race-end', { winner: winner.name, wpm: winner.result.wpm, players: racers.length, settings: room.settings });
    }
    io.to(room.code).emit('race:results', room.lastResults);
    broadcast(room);
  }

  // ---------- rooms anyone can find ----------
  function openRoom(socket, settings, isPublic) {
    leaveCurrentRoom(socket);
    if (rooms.size >= MAX_ROOMS) return null;
    const pid = socket.data.playerId;
    const room = {
      code: newCode(),
      hostId: pid,
      public: isPublic,
      state: 'lobby',
      settings: cleanRaceSettings(settings),
      raceId: 0,
      seed: null,
      players: new Map(),
      lastResults: null,
      timers: {},
    };
    room.players.set(pid, { id: pid, name: socket.data.name, accountId: socket.data.account?.id || null, slot: 0, socketId: socket.id, connected: true, racing: false, result: null, progress: null });
    rooms.set(room.code, room);
    socket.join(room.code);
    socket.data.code = room.code;
    return room;
  }

  /** Public rooms waiting in the lobby with a free place, newest first. */
  function openRooms() {
    return [...rooms.values()]
      .filter((r) => r.public && r.state === 'lobby' && r.players.size < MAX_PLAYERS && [...r.players.values()].some((p) => p.connected))
      .map((r) => ({
        code: r.code,
        host: r.players.get(r.hostId)?.name || 'Ninja',
        players: r.players.size,
        settings: r.settings,
      }))
      .reverse();
  }

  /** A private room for an accepted challenge, with both players already in it (the challenger hosts). */
  function challengeRoom(hostSocket, guestSocket, settings) {
    const room = openRoom(hostSocket, settings, false);
    if (!room) return null;
    leaveCurrentRoom(guestSocket);
    const gid = guestSocket.data.playerId;
    room.players.set(gid, { id: gid, name: guestSocket.data.name, accountId: guestSocket.data.account?.id || null, slot: 1, socketId: guestSocket.id, connected: true, racing: false, result: null, progress: null });
    guestSocket.join(room.code);
    guestSocket.data.code = room.code;
    broadcast(room);
    return room;
  }

  /** How many rooms are open and running, for the live counter. */
  function roomCounts() {
    let open = 0;
    let running = 0;
    for (const r of rooms.values()) {
      if (r.state !== 'lobby') running++;
      else if (r.public && r.players.size < MAX_PLAYERS) open++;
    }
    return { open, running };
  }

  // ---------- connections ----------
  io.use(async (socket, next) => {
    const { playerId, personId, name } = socket.handshake.auth || {};
    if (!isValidPlayerId(playerId)) return next(new Error('invalid player'));
    socket.data.playerId = playerId; // this tab's racing identity (each tab races as its own player)
    // the person behind the tab (their saved-progress ID): two tabs of one person count once as "online"
    socket.data.personId = isValidPlayerId(personId) ? personId : playerId;
    socket.data.name = cleanName(name);
    socket.data.code = null;
    try {
      const account = authenticate ? await authenticate(socket.handshake.headers.cookie) : null;
      if (account) {
        socket.data.account = account;
        socket.data.personId = account.id;
        socket.data.name = account.name;
      } else {
        socket.data.name = await guestName(socket.data.name);
      }
    } catch (err) {
      console.error('Could not check the sign-in of a race connection:', err.message);
    }
    next();
  });

  io.on('connection', (socket) => {
    const pid = socket.data.playerId;
    const reply = (ack, body) => typeof ack === 'function' && ack(body);
    const myRoom = () => rooms.get(socket.data.code);
    const me = () => myRoom()?.players.get(pid);

    socket.on('room:create', (settings, ack) => {
      const room = openRoom(socket, settings, settings?.public !== false);
      if (!room) return reply(ack, { ok: false, error: 'The server is busy. Try again in a minute.' });
      reply(ack, { ok: true, room: publicRoom(room) });
    });

    // host only: show the room in "Open races" (public) or keep it to invited players (private)
    socket.on('room:public', (body) => {
      const room = myRoom();
      if (!room || room.hostId !== pid || room.state !== 'lobby') return;
      room.public = !!body?.public;
      broadcast(room);
    });

    socket.on('room:list', (_body, ack) => reply(ack, { ok: true, rooms: openRooms() }));

    // Quick match: the open race closest to your level in your mode, or a new public room others can find
    socket.on('race:quick', (body, ack) => {
      const mode = MODES.includes(body?.mode) ? body.mode : 'words';
      const level = Math.min(Math.max(Math.round(Number(body?.level)) || 1, 1), MAX_LEVEL);
      const best = openRooms()
        .filter((r) => r.settings.content === mode)
        .sort((a, b) => Math.abs(a.settings.level - level) - Math.abs(b.settings.level - level) || b.players - a.players)[0];
      if (best) return reply(ack, { ok: true, code: best.code, created: false });
      const room = openRoom(socket, { content: mode, level, duration: 60 }, true);
      if (!room) return reply(ack, { ok: false, error: 'The server is busy. Try again in a minute.' });
      reply(ack, { ok: true, code: room.code, created: true, room: publicRoom(room) });
    });

    socket.on('room:join', (body, ack) => {
      const code = typeof body?.code === 'string' ? body.code.trim().toUpperCase() : '';
      const room = isRoomCode(code) && rooms.get(code);
      if (!room) return reply(ack, { ok: false, error: 'Room not found. Check the code or ask for a new link.' });

      const existing = room.players.get(pid);
      if (existing) {
        // same player coming back (page reload or a dropped connection)
        if (socket.data.code && socket.data.code !== code) leaveCurrentRoom(socket);
        existing.connected = true;
        existing.left = false;
        existing.socketId = socket.id;
        existing.name = socket.data.name;
        clearTimer(room, `drop:${pid}`);
        clearTimer(room, 'empty');
      } else {
        if (room.state !== 'lobby') return reply(ack, { ok: false, error: 'A race is running in this room. Join when it ends.' });
        if (room.players.size >= MAX_PLAYERS) return reply(ack, { ok: false, error: `This room is full (${MAX_PLAYERS} players).` });
        leaveCurrentRoom(socket);
        room.players.set(pid, { id: pid, name: socket.data.name, accountId: socket.data.account?.id || null, slot: freeSlot(room), socketId: socket.id, connected: true, racing: false, result: null, progress: null });
      }
      socket.join(code);
      socket.data.code = code;
      pickNewHost(room);
      reply(ack, {
        ok: true,
        room: publicRoom(room),
        // a racer who comes back mid-race can carry on with the same game
        race: room.state !== 'lobby' && room.players.get(pid).racing
          ? { raceId: room.raceId, seed: room.seed, settings: room.settings }
          : null,
      });
      broadcast(room);
    });

    socket.on('room:leave', () => leaveCurrentRoom(socket));

    socket.on('room:settings', (settings) => {
      const room = myRoom();
      if (!room || room.hostId !== pid || room.state !== 'lobby') return;
      room.settings = cleanRaceSettings(settings);
      broadcast(room);
    });

    socket.on('race:start', (_body, ack) => {
      const room = myRoom();
      if (!room) return reply(ack, { ok: false, error: 'You are not in a room.' });
      if (room.hostId !== pid) return reply(ack, { ok: false, error: 'Only the host can start the race.' });
      if (room.state !== 'lobby') return reply(ack, { ok: false, error: 'The race has already started.' });
      const ready = [...room.players.values()].filter((p) => p.connected).length;
      if (ready < MIN_PLAYERS) return reply(ack, { ok: false, error: `You need at least ${MIN_PLAYERS} players.` });
      startRace(room);
      reply(ack, { ok: true });
    });

    socket.on('race:progress', (body) => {
      const room = myRoom();
      const p = me();
      if (!room || !p || !p.racing || p.result || room.state === 'lobby' || body?.raceId !== room.raceId) return;
      const now = Date.now();
      if (p.progressAt && now - p.progressAt < PROGRESS_EVERY_MS) return;
      p.progressAt = now;
      p.progress = cleanStats(body);
      socket.to(room.code).emit('race:progress', { id: pid, ...p.progress });
    });

    // leaving a race early (or reloading the page mid-race, which loses the game) counts as having left
    socket.on('race:quit', (body) => {
      const room = myRoom();
      const p = me();
      if (!room || !p || !p.racing || p.result || room.state === 'lobby' || body?.raceId !== room.raceId) return;
      p.gaveUp = true;
      broadcast(room);
      checkRaceOver(room);
    });

    socket.on('race:finish', (body) => {
      const room = myRoom();
      const p = me();
      if (!room || !p || !p.racing || p.result || room.state === 'lobby' || body?.raceId !== room.raceId) return;
      p.result = cleanStats(body);
      socket.to(room.code).emit('race:progress', { id: pid, ...p.result, finished: true });
      broadcast(room);
      checkRaceOver(room);
    });

    socket.on('disconnect', (reason) => {
      const room = myRoom();
      const p = me();
      if (!room || !p || p.socketId !== socket.id) return;
      p.connected = false;
      if (![...room.players.values()].some((q) => q.connected)) {
        setTimer(room, 'empty', EMPTY_ROOM_MS, () => deleteRoom(room));
      } else if (room.state === 'lobby') {
        setTimer(room, `drop:${pid}`, LOBBY_DROP_MS, () => {
          if (!room.players.get(pid)?.connected) removePlayer(room, pid);
        });
      }
      pickNewHost(room);
      checkRaceOver(room);
      broadcast(room);
    });
  });

  return {
    io,
    rooms,
    openRooms,
    roomCounts,
    challengeRoom,
    guestName,
    close: () => {
      for (const room of rooms.values()) deleteRoom(room);
      io.close();
    },
  };
}
