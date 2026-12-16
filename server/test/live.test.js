import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { EventEmitter } from 'node:events';
import { io as connect } from 'socket.io-client';
import { attachRace } from '../src/race/raceServer.js';
import { attachLive, raceFeedLine } from '../src/live/liveServer.js';
import { testDatabase } from './testDb.js';

let server;
let race;
let live;
let db;
let url;
const events = new EventEmitter();
const sockets = [];

before(async () => {
  db = await testDatabase();
  server = http.createServer();
  race = attachRace(server, { onEvent: (k, e) => live?.pushFeed(raceFeedLine(k, e)) });
  live = attachLive({ race, db, events });
  await live.ready;
  await new Promise((r) => server.listen(0, r));
  url = `http://localhost:${server.address().port}`;
});

after(async () => {
  sockets.forEach((s) => s.close());
  live.close();
  race.close();
  await new Promise((r) => server.close(r));
  await db.close();
});

let n = 0;
const nextId = (p) => `${p}-${String(++n).padStart(14, '0')}`;
/** One browser tab. Pass the same person to open a second tab of one player. */
async function tab(name, person = nextId('person')) {
  const s = connect(url, { auth: { playerId: nextId('tab'), personId: person, name }, transports: ['websocket'], forceNew: true, reconnection: false });
  sockets.push(s);
  s.person = person;
  await new Promise((r) => s.once('connect', r));
  return s;
}
const call = (s, event, body) => new Promise((r) => s.emit(event, body, r));
const once = (s, event) => new Promise((r) => s.once(event, r));
const tick = (ms = 80) => new Promise((r) => setTimeout(r, ms));
const status = async (s, body) => {
  s.emit('live:status', body);
  await tick();
};

test('people are counted once, however many tabs; away tabs do not count', async () => {
  const base = live.counts().online;
  const a1 = await tab('Asha');
  const a2 = await tab('Asha', a1.person); // same person, second tab
  const b = await tab('Bilal');
  await tick();
  assert.equal(live.counts().online, base + 2);

  await status(a1, { state: 'race', mode: 'words', level: 4 });
  await status(b, { state: 'solo', mode: 'code', level: 2 });
  let c = live.counts();
  assert.equal(c.racing, 1);
  assert.equal(c.solo, 1);

  await status(a1, { state: 'away' });
  await status(a2, { state: 'away' });
  assert.equal(live.counts().online, base + 1); // Asha is away in both tabs

  // peak today is remembered in the database
  live.summary();
  await tick(150);
  const row = await db.one(`SELECT value FROM meta WHERE key LIKE 'peak:%'`);
  assert.ok(JSON.parse(row.value).n >= base + 2);
  [a1, a2, b].forEach((s) => s.close());
  await tick();
});

test('the online list shows callsigns and status, never player ids; hidden players only count', async () => {
  const me = await tab('Mira');
  const vis = await tab('Vikram');
  const hid = await tab('Hidden Hana');
  await status(vis, { state: 'solo', mode: 'words', level: 7, best: { mode: 'words', level: 11 } });
  await status(hid, { state: 'menu', prefs: { visible: false } });
  const res = await call(me, 'live:who');
  const names = res.players.map((p) => p.name);
  assert.ok(names.includes('Vikram'));
  assert.ok(!names.includes('Hidden Hana'));
  assert.ok(res.others >= 1);
  assert.equal(res.players[0].name, 'Mira'); // you first
  const v = res.players.find((p) => p.name === 'Vikram');
  assert.deepEqual([v.state, v.mode, v.level, v.best.level, v.challengeable], ['solo', 'words', 7, 11, false]);
  const text = JSON.stringify(res);
  assert.ok(!text.includes(vis.person) && !text.includes(me.person)); // ids never leave the server
  [me, vis, hid].forEach((s) => s.close());
  await tick();
});

test('challenges: busy players, opted-out players, decline, accept into a private room, and the rate limit', async () => {
  const a = await tab('Arjun');
  const b = await tab('Bela');
  const who = async () => (await call(a, 'live:who')).players.find((p) => p.name === 'Bela').handle;

  await status(b, { state: 'solo', mode: 'words', level: 3 });
  let r = await call(a, 'live:challenge', { to: await who(), settings: { content: 'words', level: 5, duration: 60 } });
  assert.match(r.error, /in a game/);

  await status(b, { state: 'menu', prefs: { challenges: false } });
  r = await call(a, 'live:challenge', { to: await who(), settings: {} });
  assert.match(r.error, /not taking challenges/);

  await status(b, { state: 'menu', prefs: { challenges: true } });
  const invite = once(b, 'live:challenged');
  r = await call(a, 'live:challenge', { to: await who(), settings: { content: 'quotes', level: 6, duration: 120 } });
  assert.equal(r.ok, true);
  const got = await invite;
  assert.equal(got.from, 'Arjun');
  assert.deepEqual(got.settings, { content: 'quotes', level: 6, duration: 120 });

  const result = once(a, 'live:challenge:result');
  await call(b, 'live:answer', { id: got.id, accept: false });
  assert.equal((await result).result, 'declined');

  // a second challenge straight away is too soon
  r = await call(a, 'live:challenge', { to: await who(), settings: {} });
  assert.match(r.error, /another challenge in/);

  // another player challenges Bela, who accepts: both end up in one private room, the challenger hosting
  const c = await tab('Chetan');
  const handle = (await call(c, 'live:who')).players.find((p) => p.name === 'Bela').handle;
  const invite2 = once(b, 'live:challenged');
  await call(c, 'live:challenge', { to: handle, settings: { content: 'words', level: 2, duration: 60 } });
  const inv = await invite2;
  const accepted = once(c, 'live:challenge:result');
  const ans = await call(b, 'live:answer', { id: inv.id, accept: true });
  assert.equal(ans.ok, true);
  const res = await accepted;
  assert.equal(res.result, 'accepted');
  assert.equal(res.code, ans.code);
  const room = race.rooms.get(ans.code);
  assert.equal(room.players.size, 2);
  assert.equal(room.public, false);
  assert.ok(!race.openRooms().some((o) => o.code === ans.code)); // private: not in Open races
  [a, b, c].forEach((s) => s.close());
  await tick();
});

test('quick match joins the open race nearest your level, or opens a new public one', async () => {
  const host = await tab('Host');
  const first = await call(host, 'race:quick', { mode: 'sentences', level: 9 });
  assert.equal(first.created, true);
  assert.ok(race.openRooms().some((r) => r.code === first.code && r.host === 'Host'));

  const other = await tab('Other');
  await call(other, 'race:quick', { mode: 'code', level: 2 }); // a different mode: its own room

  const guest = await tab('Guest');
  const found = await call(guest, 'race:quick', { mode: 'sentences', level: 8 });
  assert.equal(found.created, false);
  assert.equal(found.code, first.code); // the guest then joins it with room:join, like an invite link
  const joined = await call(guest, 'room:join', { code: found.code });
  assert.equal(joined.room.players.length, 2);

  // the host can make the room private: it leaves the list
  host.emit('room:public', { public: false });
  await tick();
  assert.ok(!(await call(guest, 'room:list')).rooms.some((r) => r.code === first.code));
  [host, other, guest].forEach((s) => s.close());
  await tick();
});

test('activity feed: level clears and personal bests from players who allow it', async () => {
  const watcher = await tab('Watcher');
  const star = await tab('Star');
  const shy = await tab('Shy');
  await status(shy, { state: 'menu', prefs: { feed: false } });
  const lines = [];
  watcher.on('live:feed', (l) => lines.push(l));

  events.emit('run', { playerId: shy.person, mode: 'words', wpm: 60, accuracy: 97, prevLevel: 3, newLevel: 4, prevBest: 50 });
  events.emit('run', { playerId: star.person, mode: 'code', wpm: 40, accuracy: 96, prevLevel: 2, newLevel: 3, prevBest: 30 });
  await tick(200);
  assert.deepEqual(lines.map((l) => l.text), ['Star cleared level 3']);

  // the same player again within 30 s is skipped, so one person cannot flood the feed
  events.emit('run', { playerId: star.person, mode: 'code', wpm: 45, accuracy: 96, prevLevel: 4, newLevel: 5, prevBest: 40 });
  await tick(200);
  assert.equal(lines.length, 1);

  // a new rank and a new best speed get their own lines
  const vet = await tab('Vet');
  events.emit('run', { playerId: vet.person, mode: 'words', wpm: 50, accuracy: 97, prevLevel: 7, newLevel: 8, prevBest: 45 });
  const pro = await tab('Pro');
  events.emit('run', { playerId: pro.person, mode: 'quotes', wpm: 72, accuracy: 98, prevLevel: 9, newLevel: 9, prevBest: 66 });
  await tick(3400); // the feed lets one line out every 1.5 s
  assert.deepEqual(lines.slice(1).map((l) => l.text), ['Vet made Scout', 'Pro hit 72 WPM']);
  [vet, pro].forEach((s) => s.close());

  // someone arriving later gets the recent lines straight away
  const late = connect(url, { auth: { playerId: nextId('tab'), personId: nextId('person'), name: 'Late' }, transports: ['websocket'], forceNew: true, reconnection: false });
  sockets.push(late);
  const recent = await once(late, 'live:feed:recent');
  assert.ok(recent.some((l) => l.text === 'Star cleared level 3'));
  [watcher, star, shy, late].forEach((s) => s.close());
});
