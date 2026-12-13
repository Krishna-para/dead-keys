import { clamp } from './utils.js';

// Stats per key: { a: attempts, e: errors, t: total ms between keystrokes, n: how many were timed }

export function globalAvg(keys) {
  let t = 0;
  let n = 0;
  for (const k of Object.values(keys)) {
    t += k.t || 0;
    n += k.n || 0;
  }
  return n > 10 ? t / n : 350;
}

/** 0 (strong key) .. 3 (very weak key). Unknown keys get a small default weight. */
export function weakness(keys, c, gAvg) {
  const k = keys[c];
  if (!k || k.a < 4) return 0.25;
  const err = k.e / k.a;
  const avg = k.n ? k.t / k.n : gAvg;
  const slow = Math.max(0, avg / gAvg - 1);
  return clamp(err * 5 + slow * 1.2, 0, 3);
}

/** The keys that need the most practice, for the menu and stats screens. */
export function weakestKeys(keys, count = 3, minAttempts = 5) {
  const g = globalAvg(keys);
  return Object.entries(keys)
    .filter(([, k]) => k.a >= minAttempts)
    .map(([key, k]) => ({
      key,
      attempts: Math.round(k.a),
      errors: Math.round(k.e),
      errPct: Math.round((k.e / k.a) * 100),
      avgMs: k.n ? Math.round(k.t / k.n) : null,
      score: weakness(keys, key, g),
    }))
    .filter((x) => x.score >= 0.4)
    .sort((a, b) => b.score - a.score)
    .slice(0, count);
}

export const showKey = (k) => (k === ' ' ? 'space' : k);

/** Collects the numbers of one run. Times are in seconds of game time. */
export class RunTracker {
  constructor() {
    this.correct = 0;
    this.wrong = 0;
    this.keys = {};
    this.recent = []; // last 40 keystrokes: 1 = correct, 0 = typo
    this.hits = []; // game time of each correct keystroke
    this.typos = []; // game time of each typo
  }

  /** A keystroke aimed at `key`. dt = ms since the previous correct keystroke in the same word (0 if none). */
  record(key, ok, dt = 0, now = 0) {
    const k = this.keys[key] || (this.keys[key] = { a: 0, e: 0, t: 0, n: 0 });
    k.a++;
    if (ok) {
      this.correct++;
      this.hits.push(now);
      if (dt > 0 && dt < 1500) {
        k.t += dt;
        k.n++;
      }
    } else {
      k.e++;
      this.wrong++;
      this.typos.push(now);
    }
    this._push(ok);
  }

  /** A key that matched no zombie at all. */
  missUnknown(now = 0) {
    this.wrong++;
    this.typos.push(now);
    this._push(false);
  }

  _push(ok) {
    this.recent.push(ok ? 1 : 0);
    if (this.recent.length > 40) this.recent.shift();
  }

  get accuracy() {
    const total = this.correct + this.wrong;
    return total ? (this.correct / total) * 100 : 100;
  }

  /** WPM in 5-second steps, for the debrief chart. The last step absorbs any leftover second. */
  timeline(duration, step = 5) {
    const n = Math.max(1, Math.round(duration / step));
    const buckets = new Array(n).fill(0);
    for (const t of this.hits) buckets[Math.min(n - 1, Math.floor(t / step))]++;
    return buckets.map((chars, i) => {
      const len = i === n - 1 ? Math.max(1, duration - i * step) : step;
      return Math.round((chars / 5) * (60 / len));
    });
  }

  /** 100 = perfectly even speed, lower = bursts and pauses. */
  consistency(duration) {
    const tl = this.timeline(duration);
    if (tl.length < 2) return 100;
    const mean = tl.reduce((a, b) => a + b, 0) / tl.length;
    if (!mean) return 0;
    const sd = Math.sqrt(tl.reduce((a, b) => a + (b - mean) ** 2, 0) / tl.length);
    return Math.round(Math.max(0, 100 - (sd / mean) * 100));
  }

  /** Keys you mistyped most during this run. */
  worst(count = 3) {
    return Object.entries(this.keys)
      .filter(([, k]) => k.e > 0)
      .sort((a, b) => b[1].e - a[1].e || b[1].e / b[1].a - a[1].e / a[1].a)
      .slice(0, count)
      .map(([key, k]) => ({ key, errors: k.e, attempts: k.a }));
  }
}
