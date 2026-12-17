// The rooftop scene for the sign-in and welcome pages: zombies walk in from the right and the ninja shoots them.
// The page calls scene.current.fire() (one shot at the nearest zombie, e.g. for every letter typed),
// burst() (clears every zombie, e.g. after signing in) or pop(text) (floating text over the ninja).
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { H, W } from '../game/constants.js';
import { getTheme } from '../game/themes/index.js';
import { aimAt, chestOf, drawNinja, drawZombie, muzzle } from '../game/render/figures.js';
import { Effects } from '../game/render/fx.js';
import { useSettings } from '../hooks/useSettings.js';
import { gearColor } from '../data/characters.js';
import { Sound } from '../game/audio.js';

const NINJA = { x: 780, y: 590, s: 1 };
const TYPES = ['walker', 'walker', 'runner'];

const ShootingScene = forwardRef(function ShootingScene({ autoFire = 0, maxZombies = 4, spawnEvery = 1.6 }, ref) {
  const canvasRef = useRef(null);
  const api = useRef({});
  const { settings } = useSettings();
  const latest = useRef(settings);
  latest.current = settings;

  useImperativeHandle(ref, () => ({
    fire: () => api.current.fire?.(),
    burst: () => api.current.burst?.(),
    pop: (text, color) => api.current.pop?.(text, color),
  }));

  useEffect(() => {
    const canvas = canvasRef.current;
    const shown = canvas.getBoundingClientRect().width || W;
    const pr = Math.min(2, Math.max(1, (shown / W) * (window.devicePixelRatio || 1)));
    canvas.width = Math.round(W * pr);
    canvas.height = Math.round(H * pr);
    const c = canvas.getContext('2d');
    const theme = getTheme(latest.current.environment);
    const scene = theme.build(pr);
    const fx = new Effects();
    const s0 = latest.current;
    const sound = new Sound({ enabled: s0.sound !== false, sfx: s0.sfxVolume, ambience: 0, environment: theme.id });
    const tracers = [];
    const zombies = [];
    const queue = []; // shots waiting (a burst fires them one after another)
    let t = 0;
    let last = performance.now();
    let spawnIn = 0.2;
    let autoIn = autoFire || Infinity;
    let recoil = 0;
    let aim = -0.05;
    let raf;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const spawn = (x) => {
      const type = TYPES[Math.floor(Math.random() * TYPES.length)];
      const depth = Math.random();
      zombies.push({ x: x ?? W - 30 + Math.random() * 60, y: 520 + depth * 60, s: 0.7 + depth * 0.25, type, t: Math.random() * 3, dead: false, deathT: 0, hit: 0, speed: type === 'runner' ? 95 : 45 });
      zombies.sort((a, b) => a.y - b.y);
    };
    // start with a few already on the roof
    spawn(1120);
    spawn(1290);

    const target = () => zombies.filter((z) => !z.dead).sort((a, b) => a.x - b.x)[0];
    // loud = a shot the player caused (typing, signing in); the scene's own idle shots stay quiet
    const shoot = (loud = false) => {
      const z = target();
      const weapon = latest.current.weapon || 'smg';
      if (!z) {
        recoil = 1;
        const m = muzzle(NINJA.x, NINJA.y, NINJA.s, aim, 0, weapon);
        fx.muzzleFlash(m.x, m.y, aim);
        return;
      }
      const p = chestOf(z);
      aim = Math.max(-0.6, Math.min(0.45, aimAt(NINJA.x, NINJA.y, NINJA.s, p)));
      const m = muzzle(NINJA.x, NINJA.y, NINJA.s, aim, 0, weapon);
      recoil = 1;
      fx.muzzleFlash(m.x, m.y, aim);
      fx.casing(m.x - 40, m.y - 8, NINJA.y);
      tracers.push({ x1: m.x, y1: m.y, x2: p.x, y2: p.y, life: 0.07 });
      fx.impact(p.x, p.y, 1, 0, '#E6EEF5');
      z.hit = 0.15;
      z.dead = true;
      z.deathT = 0;
      fx.dissolve(z.x, z.y, 70 * z.s, 200 * z.s, theme.eye, 45);
      if (loud && sound.unlock()) {
        sound.shot(weapon);
        sound.kill();
      }
    };

    api.current = {
      fire: () => shoot(true),
      burst: () => {
        const n = Math.max(3, zombies.filter((z) => !z.dead).length);
        for (let i = 0; i < n; i++) queue.push(i * 0.11);
      },
      pop: (text, color = theme.accent || '#fff') => fx.float(NINJA.x + 20, NINJA.y - 380, text, color, 30),
    };

    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      recoil = Math.max(0, recoil - dt * 10);

      // spawning, walking, auto fire, queued burst shots
      spawnIn -= dt;
      if (spawnIn <= 0 && zombies.filter((z) => !z.dead).length < maxZombies) {
        spawn();
        spawnIn = spawnEvery * (0.7 + Math.random() * 0.6);
      }
      for (const z of zombies) {
        if (z.dead) z.deathT += dt;
        else {
          z.t += dt * 0.6;
          z.x = Math.max(1000, z.x - z.speed * dt * (reduceMotion ? 0.3 : 1)); // they stop short of the ninja
        }
        z.hit = Math.max(0, z.hit - dt);
      }
      for (let i = zombies.length - 1; i >= 0; i--) if (zombies[i].dead && zombies[i].deathT > 0.6) zombies.splice(i, 1);
      autoIn -= dt;
      const close = target();
      if (autoIn <= 0 && close && close.x < 1250) {
        shoot();
        autoIn = autoFire * (0.8 + Math.random() * 0.4);
      }
      for (let i = queue.length - 1; i >= 0; i--) {
        queue[i] -= dt;
        if (queue[i] <= 0) {
          queue.splice(i, 1);
          shoot(true);
        }
      }
      const tgt = target();
      if (tgt && !recoil) aim += (Math.max(-0.6, Math.min(0.45, aimAt(NINJA.x, NINJA.y, NINJA.s, chestOf(tgt)))) - aim) * Math.min(1, dt * 6);

      const s = latest.current;
      c.setTransform(pr, 0, 0, pr, 0, 0);
      c.clearRect(0, 0, W, H);
      scene.back(c, t);
      fx.drawBack(c);
      for (const z of zombies) drawZombie(c, z, theme);
      c.save();
      c.strokeStyle = '#FFF4D6';
      c.lineWidth = 2;
      for (let i = tracers.length - 1; i >= 0; i--) {
        const tr = tracers[i];
        c.globalAlpha = Math.max(0, tr.life / 0.07);
        c.beginPath();
        c.moveTo(tr.x1, tr.y1);
        c.lineTo(tr.x2, tr.y2);
        c.stroke();
        tr.life -= dt;
        if (tr.life <= 0) tracers.splice(i, 1);
      }
      c.restore();
      drawNinja(c, NINJA.x, NINJA.y, NINJA.s, { theme, color: gearColor(s.color, s.environment), weapon: s.weapon, aim, recoil, flash: recoil, t });
      scene.front(c, t);
      fx.update(dt);
      fx.drawFront(c);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      sound.close();
    };
  }, [autoFire, maxZombies, spawnEvery, settings.environment]);

  return <canvas ref={canvasRef} className="scene-canvas" style={{ width: W, height: H }} aria-hidden="true" />;
});

export default ShootingScene;
