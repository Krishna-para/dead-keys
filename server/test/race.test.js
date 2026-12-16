import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { io as connect } from 'socket.io-client';
import { attachRace } from '../src/race/raceServer.js';
import { rankRacers } from '../../shared/race.js';

let server;
let race;
let url;
const sockets = [];

before(async () => {
  server = http.createServer();
  race = attachRace(server);
  await new Promise((r) => server.listen(0, r));
  url = `http://localhost:${server.address().port}`;
});

after(async () => {
  sockets.forEach((s) => s.close());
  race.close();
  await new Promise((r) => server.close(r));
});

let n = 0;
function player(name) {
  const id = `race-player-${String(++n).padStart(12, '0')}`;
  const s = connect(url, { auth: { playerId: id, name }, transports: ['websocket'], forceNew: true, reconnection: false });
  sockets.push(s);
  s.id_ = id;
  return s;
}
const call = (s, event, body) => new Promise((r) => s.emit(event, body, r));
const once = (s, event) => new Promise((r) => s.once(event, r));
const connected = (s) => (s.connected ? Promise.resolve() : once(s, 'connect'));
const tick = (ms = 60) => new Promise((r) => setTimeout(r, ms));

test('ranking: finished first, then 90%+ accuracy, then WPM', () => {
  const r = rankRacers([
    { id: 'a', name: 'A', result: { wpm: 80, accuracy: 85, lives: 3 } }, // fast but sloppy
    { id: 'b', name: 'B', result: { wpm: 60, accuracy: 96, lives: 2 } },
    { id: 'c', name: 'C', result: { wpm: 90, accuracy: 97, lives: 0 } }, // ran out of lives
    { id: 'd', name: 'D', result: { wpm: 70, accuracy: 92, lives: 1 } },
    { id: 'e', name: 'E', result: null }, // left
  ]);
  assert.deepEqual(r.map((p) => p.id), ['d', 'b', 'a', 'c', 'e']);
  assert.deepEqual(r.map((p) => p.status), ['finished', 'finished', 'finished', 'out of lives', 'left']);
  assert.equal(r[0].place, 1);
});

test('a full race: create, join, start, live progress, results', async () => {
  const host = player('Host');
  const guest = player('Guest');
  await Promise.all([connected(host), connected(guest)]);

  const created = await call(host, 'room:create', { content: 'sentences', level: 7, duration: 120 });
  assert.equal(created.ok, true);
  const { code } = created.room;
  assert.match(code, /^[A-Z2-9]{6}$/);
  assert.deepEqual(created.room.settings, { content: 'sentences', level: 7, duration: 120 });

  // one player cannot start
  assert.equal((await call(host, 'race:start')).ok, false);

  const joined = await call(guest, 'room:join', { code: code.toLowerCase() });
  assert.equal(joined.ok, true);
  assert.equal(joined.room.players.length, 2);
  assert.deepEqual(joined.room.players.map((p) => p.slot), [0, 1]); // each player gets their own colour
  assert.equal(joined.room.hostId, host.id_);

  // only the host starts
  assert.equal((await call(guest, 'race:start')).ok, false);

  const starts = Promise.all([once(host, 'race:start'), once(guest, 'race:start')]);
  assert.equal((await call(host, 'race:start')).ok, true);
  const [a, b] = await starts;
  assert.equal(a.seed, b.seed); // same seed = same zombies for both
  assert.equal(a.raceId, 1);
  assert.equal(a.settings.level, 7);

  const relayed = once(host, 'race:progress');
  guest.emit('race:progress', { raceId: 1, wpm: 41.2, accuracy: 97, kills: 5, lives: 5, elapsed: 20 });
  const prog = await relayed;
  assert.equal(prog.id, guest.id_);
  assert.equal(prog.wpm, 41.2);

  const results = Promise.all([once(host, 'race:results'), once(guest, 'race:results')]);
  host.emit('race:finish', { raceId: 1, wpm: 52, accuracy: 95, kills: 20, lives: 4, duration: 120, score: 900 });
  guest.emit('race:finish', { raceId: 1, wpm: 61, accuracy: 93, kills: 24, lives: 3, duration: 120, score: 1100 });
  const [res] = await results;
  assert.deepEqual(res.ranking.map((p) => p.name), ['Guest', 'Host']);
  assert.equal(res.ranking[0].result.wpm, 61);
});

test('joining: bad codes, full rooms and running races are refused', async () => {
  const host = player('H');
  await connected(host);
  const { room } = await call(host, 'room:create', {});
  assert.deepEqual(room.settings, { content: 'words', level: 1, duration: 60 }); // defaults

  const stranger = player('S');
  await connected(stranger);
  assert.equal((await call(stranger, 'room:join', { code: 'ZZZZZZ' })).ok, false);

  const others = [player('2'), player('3'), player('4')];
  await Promise.all(others.map(connected));
  for (const s of others) assert.equal((await call(s, 'room:join', { code: room.code })).ok, true);
  const full = await call(stranger, 'room:join', { code: room.code });
  assert.equal(full.ok, false);
  assert.match(full.error, /full/);

  await call(host, 'race:start');
  const late = player('Late');
  await connected(late);
  const r = await call(late, 'room:join', { code: room.code });
  assert.equal(r.ok, false);
  assert.match(r.error, /race is running/);
});

test('the host leaving hands the room to the next player', async () => {
  const host = player('Host');
  const guest = player('Guest');
  await Promise.all([connected(host), connected(guest)]);
  const { room } = await call(host, 'room:create', {});
  await call(guest, 'room:join', { code: room.code });
  const next = once(guest, 'room:state');
  host.emit('room:leave');
  const state = await next;
  assert.equal(state.hostId, guest.id_);
  assert.equal(state.players.length, 1);
});

test('a racer who drops out does not hold the race up', async () => {
  const host = player('Host');
  const guest = player('Guest');
  await Promise.all([connected(host), connected(guest)]);
  const { room } = await call(host, 'room:create', {});
  await call(guest, 'room:join', { code: room.code });
  await call(host, 'race:start');
  await tick();
  const results = once(host, 'race:results');
  guest.close(); // lost connection
  await tick();
  host.emit('race:finish', { raceId: 1, wpm: 30, accuracy: 99, kills: 9, lives: 5, duration: 60 });
  const res = await results;
  assert.deepEqual(res.ranking.map((p) => [p.name, p.status]), [['Host', 'finished'], ['Guest', 'left']]);
});

test('a racer whose result never arrives is ranked on their last live numbers', async () => {
  // a second race server with a fake clock, so the test can close the race the way the deadline would
  const timers = [];
  const fake = { setTimeout: (fn, ms) => timers.push({ fn, ms }) - 1, clearTimeout: (i) => i != null && timers[i] && (timers[i].fn = () => {}) };
  const srv = http.createServer();
  const r2 = attachRace(srv, { timers: fake });
  await new Promise((r) => srv.listen(0, r));
  const u = `http://localhost:${srv.address().port}`;
  const mk = (name, id) => {
    const s = connect(u, { auth: { playerId: id, name }, transports: ['websocket'], forceNew: true, reconnection: false });
    sockets.push(s);
    return s;
  };
  const host = mk('Host', 'deadline-host-000000001');
  const guest = mk('Guest', 'deadline-guest-00000001');
  await Promise.all([connected(host), connected(guest)]);
  const { room } = await call(host, 'room:create', {});
  await call(guest, 'room:join', { code: room.code });
  await call(host, 'race:start');
  guest.emit('race:progress', { raceId: 1, wpm: 33, accuracy: 96, kills: 8, lives: 4, elapsed: 58, chars: 160 });
  host.emit('race:finish', { raceId: 1, wpm: 30, accuracy: 99, kills: 9, lives: 5, duration: 60, chars: 150 });
  await tick(100);
  const results = once(host, 'race:results');
  timers.reduce((a, b) => (b.ms > a.ms ? b : a)).fn(); // the deadline fires
  const res = await results;
  assert.deepEqual(res.ranking.map((p) => [p.name, p.status, p.result?.wpm]), [['Guest', 'finished', 33], ['Host', 'finished', 30]]);
  r2.close();
  await new Promise((r) => srv.close(r));
});

test('connections without a valid player ID are refused', async () => {
  const s = connect(url, { auth: { playerId: 'x' }, transports: ['websocket'], forceNew: true, reconnection: false });
  sockets.push(s);
  const err = await once(s, 'connect_error');
  assert.match(err.message, /invalid player/);
});
