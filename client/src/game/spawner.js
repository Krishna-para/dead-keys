import { HORDE, KILL_X, LANES, SPAWN_X, ZOMBIE_TYPES, hordeSize, travelTime } from './constants.js';
import { defaultRng } from './rng.js';

const DISTANCE = SPAWN_X - KILL_X;

/**
 * Decides what comes next and when. The pace is set by the level's target WPM:
 * zombies arrive exactly as fast as a player typing at the target can clear them.
 */
export class Spawner {
  constructor({ content, level, targetWpm, picker, duration = null, rng = defaultRng, onHordeWarning, onHorde }) {
    this.rng = rng; // seeded in races, so every player gets the same zombie types, lanes and hidden letters
    this.content = content;
    this.level = level;
    this.cps = (targetWpm * 5) / 60; // characters per second at the target speed
    this.picker = picker;
    this.duration = duration; // seconds for timed sessions, null for Endless
    this.next = 0.2; // game time of the next spawn
    this.nextBrute = content === 'words' || content === 'code' ? 28 : 0;
    this.nextHorde = HORDE.first;
    this.warned = false;
    this.hordeId = 0;
    this.onHordeWarning = onHordeWarning;
    this.onHorde = onHorde;
  }

  update(time, zombies, spawn) {
    if (this.updateHorde(time, zombies, spawn)) return;
    const alive = zombies.filter((z) => !z.dead && !z.doomed);
    // never leave a fast typist waiting: an empty field gets the next zombie right away
    if (time < this.next && alive.length > 0) return;
    const longTexts = this.content === 'sentences' || this.content === 'quotes';
    if (alive.length >= (longTexts ? 3 : 8)) return;

    let z;
    if (longTexts || time >= this.nextBrute) {
      z = this.brute();
      if (!longTexts) this.nextBrute = time + 40;
    } else {
      z = this.walker(alive);
    }
    spawn(z);
    // the time a player at exactly the target speed needs for this text (+1 for the space after it)
    this.next = time + (z.text.length + 1) / this.cps;
  }

  /** Warns, then sends a group of zombies together. Returns true on the frame a horde spawns. */
  updateHorde(time, zombies, spawn) {
    // no horde in the last 12 seconds of a timed run: there would be no time to clear it
    if (this.duration && this.nextHorde > this.duration - 12) return false;
    const size = hordeSize(this.level);
    if (!this.warned && time >= this.nextHorde - HORDE.warning) {
      this.warned = true;
      this.onHordeWarning?.(size);
    }
    if (time < this.nextHorde) return false;

    const id = ++this.hordeId;
    const alive = zombies.filter((z) => !z.dead && !z.doomed);
    const longTexts = this.content === 'sentences' || this.content === 'quotes';
    const group = [];
    if (longTexts) group.push(this.brute());
    while (group.length < (longTexts ? Math.min(size, 3) : size)) {
      const lane = longTexts ? [0, 2][group.length - 1] : group.length % 3; // escorts flank the brute
      group.push(this.walker([...alive, ...group], { lane }));
    }

    // fair pace: a player at exactly the target speed can clear the whole group before it arrives
    const chars = group.reduce((n, z) => n + z.text.length + 1, 0);
    const needed = (chars / this.cps) * 1.15 + 2;
    group.forEach((z, i) => {
      z.speed = Math.min(z.speed, (SPAWN_X - KILL_X) / needed);
      z.x = SPAWN_X + i * 55; // a little staggered so they don't overlap
      z.horde = id;
      spawn(z);
    });
    this.onHorde?.(id, group.length);

    this.nextHorde += HORDE.every;
    this.warned = false;
    this.next = time + chars / this.cps; // a breather: normal spawning resumes after the horde's share of time
    if (this.nextBrute < time + 10) this.nextBrute = time + 12;
    return true;
  }

  walker(alive, force = {}) {
    const r = this.rng.random();
    let type = force.type || 'walker';
    if (force.type) {
      /* keep the forced type */
    } else if (this.level >= 2 && r < 0.15) type = 'runner';
    else if (this.level >= 3 && r < 0.27) type = 'tank';
    else if (this.level >= 4 && r < 0.39) type = 'armored';
    const kind = { runner: 'short', tank: 'long', armored: 'medium' }[type] || this.rng.pick(['short', 'medium', 'medium', 'long']);

    // prefer a first letter no other zombie uses, so the target lock is never ambiguous
    // (the picker falls back to other word lengths, so a big horde can still get unique letters)
    const unused = (t) => !alive.some((z) => z.text[0] === t[0] || z.text === t);
    const text = this.picker.word(kind, unused);

    const busy = new Set(alive.filter((z) => z.x > SPAWN_X - 260).map((z) => z.lane));
    const free = [0, 1, 2].filter((l) => !busy.has(l));
    const lane = force.lane ?? this.rng.pick(free.length ? free : [0, 1, 2]);
    const cfg = ZOMBIE_TYPES[type];
    const T = travelTime(this.level) * cfg.travel;
    return makeZombie({ text, type, lane, speed: DISTANCE / T, size: cfg.size }, this.rng);
  }

  brute() {
    const s = this.content === 'words' ? this.picker.phrase() : this.picker.sentence();
    const text = typeof s === 'string' ? s : s.text;
    const author = typeof s === 'string' ? null : s.author;
    const T = (text.length / this.cps) * 1.3 + 4; // a little extra time to read a long text
    return makeZombie({ text, author, type: 'brute', lane: 1, speed: DISTANCE / T, size: 1 }, this.rng);
  }
}

export function makeZombie({ text, author = null, type, lane, speed, size }, rng = defaultRng) {
  const L = LANES[lane];
  const z = {
    text, author, type, lane, speed,
    typed: 0,
    x: SPAWN_X,
    y: L.y,
    s: L.s * size * (type === 'brute' ? 1 : 0.95),
    t: rng.rand(0, 6),
    push: 0,
    hit: 0,
    dead: false,
    doomed: false, // fully typed, waiting for the last shot to land
    deathT: 0,
    inFlight: 0,
    mask: null,
  };
  if (type === 'armored' && text.length >= 5) {
    z.mask = Array(text.length).fill(false);
    for (let n = 2; n > 0; ) {
      const i = 1 + Math.floor(rng.random() * (text.length - 1)); // first letter always visible
      if (!z.mask[i]) {
        z.mask[i] = true;
        n--;
      }
    }
  }
  return z;
}
