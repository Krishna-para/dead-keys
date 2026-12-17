// "Live" features on the same Socket.io connection as races:
//   - who is online and what they are doing (menu, solo game, race), and how many people are playing
//   - the busiest moment of the day ("peak today"), kept in Postgres so a restart does not reset it
//   - challenges: invite an online player to a race
//   - the activity feed: level clears, personal bests and race wins, as they happen
//
// Privacy: players are shown by their callsign only. Each person gets a random public handle for this server run;
// their real player ID (which works like a password for saving runs) is never sent to other players.
// Anyone can hide from the online list, turn challenges off, or keep out of the feed (settings sent by the client).

import { randomBytes } from 'node:crypto';
import { cleanRaceSettings } from '../../../shared/race.js';
import { LEVELS_PER_RANK, MAX_LEVEL, MODES, RANKS, rankOf } from '../../../shared/levels.js';
import { cleanName } from '../race/raceServer.js';
import { avatarOf } from '../models/account.model.js';

const STATES = ['menu', 'lobby', 'solo', 'race', 'away'];
const SUMMARY_EVERY_MS = 3000; // counts are sent to everyone at most this often
const LIST_LIMIT = 30; // players shown in the online list
const CHALLENGE_TTL_MS = 15_000; // a challenge disappears after this
const CHALLENGE_GAP_MS = 20_000; // one challenge per player this often
const FEED_GAP_MS = 1500; // the feed shows at most one new line this often
const FEED_KEEP = 12; // lines sent to someone who just arrived
const FEED_PER_PERSON_MS = 30_000; // one line per player this often

const today = () => new Date().toISOString().slice(0, 10); // UTC day

export function attachLive({ race, db, events, timers = { setTimeout, clearTimeout, setInterval, clearInterval } }) {
  const { io } = race;
  const people = new Map(); // personId -> { handle, name, sockets: Map(socketId -> status), prefs, best, lastChallengeAt, pendingFor }
  const byHandle = new Map(); // handle -> personId
  const challenges = new Map(); // id -> { from, to, settings, fromSocket, timer }
  const feed = []; // recent lines
  const feedQueue = [];
  const feedSeen = new Map(); // personId -> last feed time
  let peak = { day: today(), n: 0 };
  let lastSummary = '';
  let summaryDirty = true;
  let feedTimer = null;
  let stopped = false;

  // ---------- peak today (saved) ----------
  const peakKey = (day) => `peak:${day}`;
  const loadPeak = async () => {
    try {
      const row = await db.one('SELECT value FROM meta WHERE key = $1', [peakKey(today())]);
      if (row) peak = { day: today(), n: JSON.parse(row.value).n || 0 };
    } catch (err) {
      console.error('Could not read the peak:', err.message);
    }
  };
  let peakSaving = false;
  async function savePeak() {
    if (peakSaving) return;
    peakSaving = true;
    try {
      await db.query(
        `INSERT INTO meta (key, value) VALUES ($1, $2)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
        [peakKey(peak.day), JSON.stringify({ n: peak.n, at: new Date().toISOString() })],
      );
    } catch (err) {
      console.error('Could not save the peak:', err.message);
    } finally {
      peakSaving = false;
    }
  }
  const ready = loadPeak();

  // ---------- who is online ----------
  /** A person's overall state across their tabs: racing beats playing solo beats the menu beats away. */
  function stateOf(person) {
    let best = null;
    const rank = { race: 4, solo: 3, lobby: 2, menu: 1, away: 0 };
    for (const st of person.sockets.values()) if (!best || rank[st.state] > rank[best.state]) best = st;
    return best || { state: 'away' };
  }

  function counts() {
    let online = 0;
    let racing = 0;
    let solo = 0;
    for (const p of people.values()) {
      const st = stateOf(p).state;
      if (st === 'away') continue;
      online++;
      if (st === 'race') racing++;
      if (st === 'solo') solo++;
    }
    return { online, racing, solo };
  }

  function summary() {
    const c = counts();
    if (peak.day !== today()) peak = { day: today(), n: 0 };
    if (c.online > peak.n) {
      peak.n = c.online;
      savePeak();
    }
    return { ...c, rooms: race.roomCounts(), peakToday: peak.n };
  }

  function sendSummary(force = false) {
    if (!summaryDirty && !force) return;
    summaryDirty = false;
    const s = summary();
    const key = JSON.stringify(s);
    if (key === lastSummary && !force) return;
    lastSummary = key;
    io.emit('live:summary', s);
  }
  const summaryTimer = timers.setInterval(() => sendSummary(), SUMMARY_EVERY_MS);

  function describe(st) {
    if (st.state === 'race') return { state: 'race', text: 'Racing', mode: st.mode, level: st.level };
    if (st.state === 'solo') return { state: 'solo', text: 'Playing solo', mode: st.mode, level: st.level };
    if (st.state === 'lobby') return { state: 'lobby', text: 'In a race lobby' };
    return { state: st.state, text: st.state === 'away' ? 'Away' : 'In the menu' };
  }

  /** The online list: visible players only, playing first, then by their best level. */
  function onlineList(forPersonId) {
    const rows = [];
    let hidden = 0;
    for (const [pid, p] of people) {
      const st = stateOf(p);
      if (st.state === 'away') continue;
      if (!p.prefs.visible && pid !== forPersonId) {
        hidden++;
        continue;
      }
      rows.push({
        handle: p.handle,
        name: p.name,
        avatar: p.account?.avatar || null,
        profile: !!p.account,
        you: pid === forPersonId,
        ...describe(st),
        best: p.best,
        challengeable: p.prefs.challenges && pid !== forPersonId && st.state === 'menu',
      });
    }
    const order = { race: 0, solo: 1, lobby: 2, menu: 3 };
    rows.sort((a, b) => Number(b.you) - Number(a.you) || order[a.state] - order[b.state] || (b.best?.level || 0) - (a.best?.level || 0));
    const shown = rows.slice(0, LIST_LIMIT);
    return { players: shown, others: rows.length - shown.length + hidden };
  }

  // ---------- activity feed ----------
  function pushFeed(line, personId = null) {
    if (personId) {
      const key = line.kind === 'badge' ? `${personId}:badge` : personId; // a badge doesn't use up the player's other line
      const last = feedSeen.get(key) || 0;
      if (Date.now() - last < FEED_PER_PERSON_MS) return;
      feedSeen.set(key, Date.now());
    }
    if (feedQueue.length >= 10) feedQueue.shift(); // keep the newest when it gets busy
    feedQueue.push({ ...line, at: Date.now() });
    if (!feedTimer) drainFeed();
  }
  function drainFeed() {
    const line = feedQueue.shift();
    if (!line || stopped) {
      feedTimer = null;
      return;
    }
    feed.push(line);
    if (feed.length > FEED_KEEP) feed.shift();
    io.emit('live:feed', line);
    feedTimer = timers.setTimeout(drainFeed, FEED_GAP_MS);
  }

  // A saved run (from the REST API). Only people who are online with "show me in the feed" on appear.
  events?.on('run', (e) => {
    const p = people.get(e.playerId);
    if (!p || !p.prefs.feed) return;
    const name = p.name;
    const label = MODES.includes(e.mode) ? e.mode.charAt(0).toUpperCase() + e.mode.slice(1) : e.mode;
    if (e.newLevel > e.prevLevel && e.newLevel >= 2) {
      // clearing the last level of a rank (4, 8, 12 …) promotes you to the next rank
      let line = { kind: 'level', text: `${name} cleared level ${e.newLevel}`, detail: label };
      if (e.newLevel === MAX_LEVEL) line = { kind: 'rank', text: `${name} cleared all ${MAX_LEVEL} levels`, detail: label };
      else if (e.newLevel % LEVELS_PER_RANK === 0) line = { kind: 'rank', text: `${name} made ${RANKS[rankOf(e.newLevel + 1)]}`, detail: `${label} · cleared level ${e.newLevel}` };
      pushFeed(line, e.playerId);
    } else if (e.wpm >= 30 && e.accuracy >= 90 && e.wpm >= e.prevBest + 1 && e.prevBest > 0) {
      pushFeed({ kind: 'pb', text: `${name} hit ${Math.round(e.wpm)} WPM`, detail: `new best in ${label}` }, e.playerId);
    }
  });

  // New badges (from saved runs, races and signing in), for players who are online and allow the feed.
  events?.on('badges', ({ playerId, badges }) => {
    const p = people.get(playerId);
    if (!p || !p.prefs.feed || !badges.length) return;
    const b = badges[badges.length - 1]; // the newest one is enough
    pushFeed({ kind: 'badge', text: `${p.name} earned ${b.name}`, detail: b.hint, icon: b.icon }, playerId);
  });

  // ---------- challenges ----------
  function socketsOf(person) {
    return [...person.sockets.keys()].map((id) => io.sockets.sockets.get(id)).filter(Boolean);
  }
  function endChallenge(id, result, extra = {}) {
    const c = challenges.get(id);
    if (!c) return;
    challenges.delete(id);
    timers.clearTimeout(c.timer);
    const target = people.get(c.to);
    if (target && target.pendingFor === id) target.pendingFor = null;
    for (const s of socketsOf(target || { sockets: new Map() })) s.emit('live:challenge:closed', { id, result });
    io.to(c.fromSocket).emit('live:challenge:result', { id, result, name: target?.name, ...extra });
  }

  // ---------- connections ----------
  io.on('connection', (socket) => {
    const pid = socket.data.personId;
    let person = people.get(pid);
    if (!person) {
      person = {
        handle: randomBytes(6).toString('hex'),
        name: socket.data.name,
        sockets: new Map(),
        prefs: { visible: true, challenges: true, feed: true },
        best: null,
        lastChallengeAt: 0,
        pendingFor: null,
        account: null, // signed-in players: { avatar } shown in the online list, with a link to their profile
      };
      people.set(pid, person);
      byHandle.set(person.handle, pid);
    }
    if (socket.data.account) {
      person.account = { avatar: avatarOf(socket.data.account) };
      person.name = socket.data.account.name; // signed-in players always appear under their callsign
    }
    person.sockets.set(socket.id, { state: 'menu' });
    summaryDirty = true;
    ready.then(() => socket.emit('live:summary', summary()));
    socket.emit('live:feed:recent', feed);

    socket.on('live:status', (body = {}) => {
      const state = STATES.includes(body.state) ? body.state : 'menu';
      const mode = MODES.includes(body.mode) ? body.mode : undefined;
      const level = Number.isInteger(body.level) && body.level >= 1 && body.level <= MAX_LEVEL ? body.level : undefined;
      person.sockets.set(socket.id, { state, mode, level });
      if (typeof body.name === 'string' && body.name.trim() && !socket.data.account) {
        const wanted = cleanName(body.name);
        if (wanted !== person.name) {
          person.name = wanted;
          race.guestName(wanted).then((name) => {
            person.name = name;
            socket.data.name = name;
          });
        }
      }
      if (body.prefs && typeof body.prefs === 'object') {
        person.prefs = { visible: body.prefs.visible !== false, challenges: body.prefs.challenges !== false, feed: body.prefs.feed !== false };
      }
      if (body.best && MODES.includes(body.best.mode) && Number.isInteger(body.best.level)) {
        person.best = { mode: body.best.mode, level: Math.min(Math.max(body.best.level, 0), MAX_LEVEL) };
      }
      summaryDirty = true;
    });

    socket.on('live:who', (_b, ack) => typeof ack === 'function' && ack({ ok: true, ...onlineList(pid) }));

    socket.on('live:challenge', (body = {}, ack) => {
      const reply = (r) => typeof ack === 'function' && ack(r);
      const targetId = byHandle.get(body.to);
      const target = targetId && people.get(targetId);
      if (!target || targetId === pid) return reply({ ok: false, error: 'That player is not online any more.' });
      const st = stateOf(target).state;
      if (st === 'away') return reply({ ok: false, error: `${target.name} is not online any more.` });
      if (!target.prefs.challenges) return reply({ ok: false, error: `${target.name} is not taking challenges.` });
      if (st === 'race' || st === 'solo') return reply({ ok: false, error: `${target.name} is in a game. Try again soon.` });
      if (st === 'lobby') return reply({ ok: false, error: `${target.name} is in a race lobby. Try again soon.` });
      if (target.pendingFor) return reply({ ok: false, error: `${target.name} already has a challenge waiting.` });
      const wait = person.lastChallengeAt + CHALLENGE_GAP_MS - Date.now();
      if (wait > 0) return reply({ ok: false, error: `You can send another challenge in ${Math.ceil(wait / 1000)} s.` });

      person.lastChallengeAt = Date.now();
      const id = randomBytes(6).toString('hex');
      const settings = cleanRaceSettings(body.settings);
      const c = { from: pid, to: targetId, settings, fromSocket: socket.id };
      c.timer = timers.setTimeout(() => endChallenge(id, 'expired'), CHALLENGE_TTL_MS);
      challenges.set(id, c);
      target.pendingFor = id;
      for (const s of socketsOf(target)) {
        s.emit('live:challenged', { id, from: person.name, settings, expiresIn: CHALLENGE_TTL_MS });
      }
      reply({ ok: true, id, name: target.name });
    });

    socket.on('live:answer', (body = {}, ack) => {
      const reply = (r) => typeof ack === 'function' && ack(r);
      const c = challenges.get(body.id);
      if (!c || c.to !== pid) return reply({ ok: false, error: 'This challenge has ended.' });
      if (!body.accept) {
        endChallenge(body.id, 'declined');
        return reply({ ok: true });
      }
      const hostSocket = io.sockets.sockets.get(c.fromSocket);
      if (!hostSocket) {
        endChallenge(body.id, 'gone');
        return reply({ ok: false, error: 'The player who challenged you has left.' });
      }
      const room = race.challengeRoom(hostSocket, socket, c.settings);
      if (!room) {
        endChallenge(body.id, 'busy');
        return reply({ ok: false, error: 'The server is busy. Try again in a minute.' });
      }
      endChallenge(body.id, 'accepted', { code: room.code });
      reply({ ok: true, code: room.code });
    });

    socket.on('disconnect', () => {
      person.sockets.delete(socket.id);
      for (const [id, c] of challenges) if (c.fromSocket === socket.id) endChallenge(id, 'gone');
      if (!person.sockets.size) {
        if (person.pendingFor) endChallenge(person.pendingFor, 'gone');
        people.delete(pid);
        byHandle.delete(person.handle);
      }
      summaryDirty = true;
    });
  });

  return {
    ready,
    counts,
    summary,
    onlineList,
    pushFeed,
    feed,
    close() {
      stopped = true;
      timers.clearInterval(summaryTimer);
      timers.clearTimeout(feedTimer);
      for (const c of challenges.values()) timers.clearTimeout(c.timer);
    },
  };
}

/** Feed lines for races (called by the race server). */
export function raceFeedLine(kind, e) {
  const label = e.settings.content.charAt(0).toUpperCase() + e.settings.content.slice(1);
  if (kind === 'race-start') return { kind: 'race', text: `A ${e.players}-player race started`, detail: `${label} · level ${e.settings.level}` };
  if (kind === 'race-end') return { kind: 'win', text: `${e.winner} won a ${e.players}-player race`, detail: `${Math.round(e.wpm)} WPM · ${label}` };
  return null;
}
