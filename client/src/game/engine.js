import { H, JAM_TIME, KILL_X, LANES, MAX_LIVES, NINJA_SCALE, NINJA_X, W } from './constants.js';
import { clamp, lerp, rand } from './utils.js';
import { Sound } from './audio.js';
import { attachInput } from './input.js';
import { RunTracker, globalAvg, weakness } from './keyStats.js';
import { killPoints, letterPoints, multiplier } from './scoring.js';
import { Spawner } from './spawner.js';
import { createPicker } from './content/picker.js';
import { defaultRng, makeRng, seededRandom } from './rng.js';
import { getTheme } from './themes/index.js';
import { RAMP } from '../data/options.js';
import { Effects, drawShot } from './render/fx.js';
import { aimAt, chestOf, drawNinja, drawZombie, muzzle } from './render/figures.js';
import { drawLabel, drawReticle, layoutLabels, shownChar } from './render/labels.js';

const NINJA_Y = LANES[1].y;
const SHOT_SPEED = { smg: 2600, shuriken: 1500, kunai: 1900 };
const INTRO = 2.2; // seconds of "get ready" before the first zombie

/**
 * The game. It knows nothing about React: give it a canvas, a config and callbacks.
 *
 * cfg: { content, options, session, speed, speedMult, ramp, level, targetWpm, levelName, environment, character, weapon,
 *        color, sound, sfxVolume, ambienceVolume, keys, pixelRatio, seed?, race? }
 * seed: every player in a race gets the same seed, so the same words and zombies (no weak-key practice then).
 * race: a multiplayer race; it cannot be paused, because the other players keep going.
 * callbacks: { onHud(snapshot), onBanner({ title, sub }), onPause(bool), onGameOver(result) }
 */
export class Game {
  constructor(canvas, cfg, callbacks = {}) {
    this.canvas = canvas;
    this.cfg = cfg;
    this.cb = callbacks;
    this.pr = cfg.pixelRatio || 1;
    canvas.width = Math.round(W * this.pr);
    canvas.height = Math.round(H * this.pr);
    this.ctx = canvas.getContext('2d');

    this.theme = getTheme(cfg.environment);
    this.scene = this.theme.build(this.pr);
    this.sound = new Sound({ enabled: cfg.sound !== false, sfx: cfg.sfxVolume, ambience: cfg.ambienceVolume, environment: this.theme.id });

    const keys = cfg.keys || {};
    const gAvg = globalAvg(keys);
    const rng = cfg.seed != null ? makeRng(seededRandom(cfg.seed)) : defaultRng;
    const weightOf = cfg.seed != null ? null : (ch) => weakness(keys, ch, gAvg);
    const picker = createPicker(cfg.content, cfg.options || {}, weightOf, rng);
    this.duration = cfg.session === 'endless' ? null : Number(cfg.session);
    this.hordes = new Map(); // id -> { size, killed, lost }
    this.spawner = new Spawner({
      content: cfg.content,
      level: cfg.level,
      targetWpm: cfg.targetWpm,
      picker,
      rng,
      duration: this.duration,
      onHordeWarning: (size) => {
        this.cb.onBanner?.({ title: 'Horde incoming', sub: `${size} zombies at once`, small: true, warn: true });
        this.sound.growl({ gain: 0.12, pitch: 0.65, dur: 1.2 });
        this.shake = Math.max(this.shake, 0.15);
      },
      onHorde: (id, size) => this.hordes.set(id, { size, killed: 0, lost: 0 }),
    });
    this.speedMult = cfg.speedMult || 1; // Normal / Fast / Insane
    this.rampStep = 0; // how many 20-second speed-ups have happened

    this.tracker = new RunTracker();
    this.fx = new Effects();
    this.status = 'play'; // 'play' | 'pause' | 'over' | 'destroyed'
    this.clock = 0; // always runs (animations)
    this.time = -INTRO; // game time; negative during the intro
    this.zombies = [];
    this.shots = [];
    this.lives = MAX_LIVES;
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.kills = 0;
    this.gaps = 0; // finished texts: each counts one character, like the space between words in a typing test
    this.target = null;
    this.jam = 0;
    this.slow = 0;
    this.shake = 0;
    this.flash = 0;
    this.ninja = { aim: 0.1, recoil: 0, glow: 0 };
    this.lastKeyAt = 0;
    this.growlAt = 0;
    this.hudAt = 0;
    this.timers = [];
    this.disposers = [];
    this.frame = this.frame.bind(this);
  }

  // ---------- lifecycle ----------
  start() {
    this.disposers.push(attachInput(this));
    const onHidden = () => document.hidden && this.pause();
    document.addEventListener('visibilitychange', onHidden);
    this.disposers.push(() => document.removeEventListener('visibilitychange', onHidden));
    this.ensureAudio();
    this.cb.onBanner?.({ title: `Level ${this.cfg.level} · ${this.cfg.levelName}`, sub: `Target ${this.cfg.targetWpm} WPM` });
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
    this.emitHud(true);
  }

  /** Starts sound as soon as the browser allows it (first click or key press). */
  ensureAudio() {
    if (this.sound.unlock() && !this.sound.ambience && this.status === 'play') this.sound.startAmbience();
  }

  destroy() {
    this.status = 'destroyed';
    cancelAnimationFrame(this.raf);
    this.disposers.forEach((fn) => fn());
    this.timers.forEach(clearTimeout);
    this.sound.close();
  }

  pause() {
    if (this.status !== 'play' || this.cfg.race) return; // the other racers keep going
    this.status = 'pause';
    this.sound.ctx?.suspend().catch(() => {});
    this.cb.onPause?.(true);
    this.emitHud(true);
  }

  resume() {
    if (this.status !== 'pause') return;
    this.status = 'play';
    this.last = performance.now();
    this.sound.ctx?.resume().catch(() => {});
    this.cb.onPause?.(false);
    this.emitHud(true);
  }

  togglePause() {
    if (this.status === 'play') this.pause();
    else if (this.status === 'pause') this.resume();
  }

  /** Ends the run now (Quit). */
  quit() {
    if (this.status === 'play' || this.status === 'pause') this.finish(false, true);
  }

  frame(ts) {
    if (this.status === 'destroyed') return;
    const dt = Math.min(0.05, (ts - this.last) / 1000 || 0);
    this.last = ts;
    this.clock += dt;
    if (this.status === 'play') this.update(dt);
    else if (this.status === 'over') {
      this.fx.update(dt);
      for (const z of this.zombies) if (z.dead) z.deathT += dt;
    }
    this.render();
    this.raf = requestAnimationFrame(this.frame);
  }

  /** Extra speed from the 20-second ramp (1 when the ramp is off). */
  get rampMult() {
    return Math.min(RAMP.max, 1 + this.rampStep * RAMP.step);
  }

  /** Total walking-speed multiplier: speed mode x ramp. */
  get walkMult() {
    return this.speedMult * this.rampMult;
  }

  get elapsed() {
    return Math.max(0, this.time);
  }

  get wpm() {
    return this.elapsed > 3 ? (this.tracker.correct + this.gaps) / 5 / (this.elapsed / 60) : 0;
  }

  // ---------- simulation ----------
  update(dt) {
    this.time += dt;
    this.jam = Math.max(0, this.jam - dt);
    this.slow = Math.max(0, this.slow - dt);
    this.shake = Math.max(0, this.shake - dt * 2.4);
    this.flash = Math.max(0, this.flash - dt * 2.5);
    this.ninja.recoil = Math.max(0, this.ninja.recoil - dt * 14);
    this.ninja.glow = Math.max(0, this.ninja.glow - dt * 10);

    if (this.duration && this.time >= this.duration) {
      this.finish(true);
      return;
    }

    if (this.time >= 0) this.spawner.update(this.time, this.zombies, (z) => this.zombies.push(z));

    if (this.cfg.ramp && this.time > 0) {
      const step = Math.floor(this.time / RAMP.every);
      if (step > this.rampStep && this.rampMult < RAMP.max) {
        this.rampStep = step;
        this.cb.onBanner?.({ title: 'Speed up', sub: `Horde speed x${this.walkMult.toFixed(2)}`, small: true });
        this.sound.growl({ gain: 0.09, pitch: 0.75, dur: 0.9 });
      }
    }

    const slowMul = (this.slow > 0 ? 0.45 : 1) * this.walkMult;
    for (const z of this.zombies) {
      z.t += dt * (z.dead ? 0 : slowMul);
      z.hit = Math.max(0, z.hit - dt);
      if (z.dead) {
        z.deathT += dt;
        continue;
      }
      if (!z.doomed) z.x -= z.speed * slowMul * dt;
      if (z.push > 0) {
        const step = Math.min(z.push, 300 * dt);
        z.x += step;
        z.push -= step;
      }
      if (!z.doomed && z.x < KILL_X) this.hurt(z);
    }
    this.zombies = this.zombies.filter((z) => !(z.dead && z.deathT > 0.6));

    // growl when something gets close
    const closest = this.zombies.find((z) => !z.dead && z.x < NINJA_X + 420);
    if (closest && this.clock - this.growlAt > 2.5) {
      this.growlAt = this.clock;
      this.sound.growl({ gain: 0.05, pitch: closest.type === 'brute' ? 0.7 : 1 });
    }

    this.updateShots(dt);

    // aim at the target (or the nearest zombie)
    const t = this.liveTarget();
    const look = t || this.zombies.filter((z) => !z.dead).sort((a, b) => a.x - b.x)[0];
    const aim = look ? clamp(aimAt(NINJA_X, NINJA_Y, NINJA_SCALE, chestOf(look)), -0.6, 0.45) : 0.1;
    this.ninja.aim = lerp(this.ninja.aim, aim, 1 - Math.exp(-18 * dt));

    this.fx.update(dt);
    this.emitHud(false);
  }

  updateShots(dt) {
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const b = this.shots[i];
      const p = chestOf(b.target);
      const dx = p.x - b.x;
      const dy = p.y - b.y;
      const dist = Math.hypot(dx, dy) || 1;
      const step = b.speed * dt;
      b.vx = dx / dist;
      b.vy = dy / dist;
      b.spin += dt * 28;
      if (dist <= step + 6) {
        this.shots.splice(i, 1);
        this.land(b);
      } else {
        b.x += b.vx * step;
        b.y += b.vy * step;
        b.travelled += step;
      }
    }
  }

  liveTarget() {
    return this.target && !this.target.dead && !this.target.doomed ? this.target : null;
  }

  // ---------- events (called by input.js) ----------
  onHit(z, ch) {
    const now = performance.now();
    const dt = z.typed > 0 && this.lastKeyAt ? now - this.lastKeyAt : 0;
    this.lastKeyAt = now;
    this.tracker.record(ch, true, dt, this.elapsed);

    z.typed++;
    this.combo++;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.score += letterPoints(this.combo, this.cfg.character);
    if (ch !== ' ') this.fire(z);
    if (z.typed >= z.text.length) {
      z.doomed = true;
      this.gaps++;
      this.target = null;
      if (z.inFlight === 0) this.kill(z); // e.g. text ending in a space
    }
    this.emitHud(true);
  }

  onMiss(expected) {
    if (expected == null) this.tracker.missUnknown(this.elapsed);
    else this.tracker.record(expected, false, 0, this.elapsed);
    this.combo = 0;
    this.jam = JAM_TIME;
    this.shake = Math.max(this.shake, 0.12);
    this.fx.float(NINJA_X + 40, NINJA_Y - 300, 'JAM', this.theme.danger, 18);
    this.sound.jam();
    this.emitHud(true);
  }

  fire(z) {
    const weapon = this.cfg.weapon;
    const m = muzzle(NINJA_X, NINJA_Y, NINJA_SCALE, this.ninja.aim, 0, weapon);
    this.shots.push({ x: m.x, y: m.y, vx: 1, vy: 0, target: z, weapon, color: this.cfg.color, speed: SHOT_SPEED[weapon] || 2600, travelled: 0, spin: 0 });
    z.inFlight++;
    this.ninja.recoil = 1;
    this.ninja.glow = 1;
    if (weapon === 'smg') {
      this.fx.muzzleFlash(m.x, m.y, this.ninja.aim);
      this.fx.casing(m.x - 40, m.y - 8, NINJA_Y);
      if (Math.random() < 0.35) this.sound.casing();
    }
    this.sound.shot(weapon);
  }

  land(b) {
    const z = b.target;
    z.inFlight = Math.max(0, z.inFlight - 1);
    if (z.dead) return;
    const p = chestOf(z);
    this.fx.impact(p.x + rand(-6, 6), p.y + rand(-10, 10), b.vx, b.vy, b.weapon === 'smg' ? '#FFD98A' : '#E6EEF5');
    z.hit = 0.08;
    z.push = Math.min(z.push + (b.weapon === 'kunai' ? 12 : 5), z.type === 'brute' ? 20 : 40);
    this.sound.hit();
    if (z.doomed && z.inFlight === 0) this.kill(z);
  }

  kill(z) {
    z.dead = true;
    z.deathT = 0;
    this.kills++;
    if (z.horde) this.hordes.get(z.horde).killed++;
    const pts = killPoints(z, this.combo, this.cfg.character);
    this.score += pts;
    const p = chestOf(z);
    const brute = z.type === 'brute';
    this.fx.dissolve(z.x, z.y, (brute ? 150 : 70) * z.s, (brute ? 300 : 200) * z.s, this.theme.eye, brute ? 110 : 45);
    this.fx.float(p.x, p.y - (brute ? 190 : 110) * z.s, `+${pts}`, '#FFFFFF', brute ? 26 : 20);
    this.shake = Math.max(this.shake, brute ? 0.55 : 0.12);
    if (brute) this.sound.bruteKill();
    else this.sound.kill();

    switch (this.cfg.character) {
      case 'ice':
        this.slow = 1.2;
        this.fx.ring(p.x, p.y, '#8FE3FF');
        break;
      case 'thunder':
        for (const o of this.zombies.filter((q) => !q.dead && q !== z).sort((a, b) => a.x - b.x).slice(0, 2)) {
          const oc = chestOf(o);
          this.fx.bolt(p.x, p.y, oc.x, oc.y);
          o.push = Math.min(o.push + 60, 90);
          o.hit = 0.12;
        }
        break;
      case 'fire':
        this.fx.impact(p.x, p.y, -1, 0, '#FF8A3D');
        break;
      default:
    }
  }

  hurt(z) {
    z.dead = true;
    z.deathT = 0;
    if (z.horde) this.hordes.get(z.horde).lost++;
    if (this.target === z) this.target = null;
    this.lives--;
    this.combo = 0;
    this.shake = 0.6;
    this.flash = 0.9;
    this.fx.dissolve(z.x, z.y, 80 * z.s, 200 * z.s, this.theme.danger, 40);
    this.fx.float(NINJA_X + 40, NINJA_Y - 310, '-1', this.theme.danger, 26);
    this.sound.hurt();
    if (this.lives <= 0) this.finish(false);
    this.emitHud(true);
  }

  finish(completed, quit = false) {
    if (this.status === 'over') return;
    this.status = 'over';
    this.target = null;
    this.sound.stopAmbience();
    if (!completed) this.sound.gameOver();
    const result = this.buildResult(completed, quit);
    this.emitHud(true);
    this.timers.push(setTimeout(() => this.cb.onGameOver?.(result), quit ? 0 : 900));
  }

  buildResult(completed, quit) {
    const duration = Math.max(0.1, this.elapsed);
    return {
      mode: this.cfg.content,
      session: this.cfg.session,
      speed: this.cfg.speed || 'level',
      ramp: !!this.cfg.ramp,
      level: this.cfg.level,
      targetWpm: this.cfg.targetWpm,
      completed,
      quit,
      livesLeft: Math.max(0, this.lives),
      score: this.score,
      wpm: Math.round(this.wpm * 10) / 10,
      rawWpm: Math.round(((this.tracker.correct + this.gaps + this.tracker.wrong) / 5 / (duration / 60)) * 10) / 10,
      accuracy: Math.round(this.tracker.accuracy * 10) / 10,
      consistency: this.tracker.consistency(duration),
      maxCombo: this.maxCombo,
      kills: this.kills,
      // a horde still walking in when the timer ends is not counted either way
      hordes: [...this.hordes.values()].filter((h) => h.killed + h.lost === h.size || !completed).length,
      hordesCleared: [...this.hordes.values()].filter((h) => h.killed === h.size).length,
      duration: Math.round(duration * 10) / 10,
      correct: this.tracker.correct,
      wrong: this.tracker.wrong,
      keys: this.tracker.keys,
      worst: this.tracker.worst(3),
      timeline: this.tracker.timeline(duration),
      typoTimes: this.tracker.typos.slice(),
    };
  }

  /** Sends a snapshot to React (about 10 times a second unless forced). */
  emitHud(force) {
    const now = performance.now();
    if (!force && now - this.hudAt < 100) return;
    this.hudAt = now;
    const t = this.liveTarget();
    this.cb.onHud?.({
      status: this.status,
      score: this.score,
      combo: this.combo,
      mult: multiplier(this.combo, this.cfg.character),
      wpm: Math.round(this.wpm),
      accuracy: Math.round(this.tracker.accuracy),
      lives: Math.max(0, this.lives),
      maxLives: MAX_LIVES,
      jammed: this.jam > 0,
      elapsed: this.elapsed,
      timeLeft: this.duration ? Math.max(0, this.duration - this.elapsed) : null,
      progress: this.duration ? clamp(this.elapsed / this.duration, 0, 1) : null,
      kills: this.kills,
      chars: this.tracker.correct + this.gaps, // correct characters typed (a racer's position on the race track)
      speed: this.walkMult,
      intro: this.time < 0,
      target: t
        ? {
            text: Array.from({ length: t.text.length }, (_, i) => shownChar(t, i)).join(''),
            typed: t.typed,
            brute: t.type === 'brute',
            author: t.author,
          }
        : null,
    });
  }

  // ---------- drawing ----------
  render() {
    const c = this.ctx;
    c.setTransform(this.pr, 0, 0, this.pr, 0, 0);
    c.save();
    if (this.shake > 0) c.translate(rand(-1, 1) * this.shake * 10, rand(-1, 1) * this.shake * 10);
    this.scene.back(c, this.clock);
    this.fx.drawBack(c);

    const t = this.liveTarget();
    const items = this.zombies.map((z) => ({ y: z.y, draw: () => drawZombie(c, z, this.theme) }));
    items.push({
      y: NINJA_Y + 0.1,
      draw: () =>
        drawNinja(c, NINJA_X, NINJA_Y, NINJA_SCALE, {
          theme: this.theme,
          color: this.cfg.color,
          weapon: this.cfg.weapon,
          aim: this.ninja.aim,
          recoil: this.ninja.recoil,
          flash: this.ninja.glow,
          jammed: this.jam > 0,
          t: this.clock,
        }),
    });
    items.sort((a, b) => a.y - b.y).forEach((i) => i.draw());

    this.scene.front(c, this.clock);
    for (const b of this.shots) drawShot(c, b);
    if (t) drawReticle(c, t, this.theme, this.clock, chestOf(t));
    this.fx.drawFront(c);

    const labels = layoutLabels(this.zombies);
    for (const z of this.zombies) if (z !== t) drawLabel(c, z, labels.get(z), this.theme, false);
    if (t) drawLabel(c, t, labels.get(t), this.theme, true);
    c.restore();

    if (this.flash > 0) {
      c.fillStyle = `rgba(200,20,30,${this.flash * 0.22})`;
      c.fillRect(0, 0, W, H);
    }
  }
}
