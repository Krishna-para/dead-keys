import { useEffect, useRef } from 'react';
import { H, HORIZON, W } from '../game/constants.js';
import { getTheme } from '../game/themes/index.js';
import { drawNinja, drawZombie, muzzle } from '../game/render/figures.js';
import { Effects } from '../game/render/fx.js';
import { useSettings } from '../hooks/useSettings.js';
import { gearColor } from '../data/characters.js';

/**
 * Animated scene behind the menus (variant "menu"), or a close-up of the ninja for the
 * Loadout screen (variant "preview", which also fires a few shots so you can see the weapon).
 */
export default function SceneBackdrop({ variant = 'menu', width = W, height = H }) {
  const ref = useRef(null);
  const { settings } = useSettings();
  const latest = useRef(settings);
  latest.current = settings;

  useEffect(() => {
    const canvas = ref.current;
    const shown = canvas.getBoundingClientRect().width || width;
    const pr = Math.min(2, Math.max(1, (shown / width) * (window.devicePixelRatio || 1)));
    canvas.width = Math.round(width * pr);
    canvas.height = Math.round(height * pr);
    const c = canvas.getContext('2d');
    const theme = getTheme(settings.environment);
    const scene = theme.build(pr);
    const fx = new Effects();
    const preview = variant === 'preview';
    const ninja = preview ? { x: 610, y: 600, s: 1.25 } : { x: 860, y: 560, s: 0.95 };
    const zombies = preview
      ? []
      : [
          { x: 1190, y: 520, s: 0.78, type: 'walker', t: 0.4 },
          { x: 1320, y: 548, s: 0.9, type: 'walker', t: 2.1 },
          { x: 1080, y: 506, s: 0.7, type: 'runner', t: 1.3 },
        ];
    let raf;
    let last = performance.now();
    let t = 0;
    let nextShot = 1;
    let recoil = 0;

    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      recoil = Math.max(0, recoil - dt * 12);
      const s = latest.current;
      c.setTransform(pr, 0, 0, pr, 0, 0);
      c.clearRect(0, 0, width, height);
      c.save();
      if (preview) c.translate(-(ninja.x - width / 2 + 40), -(HORIZON - height + 120));
      scene.back(c, t);
      fx.drawBack(c);
      for (const z of zombies) {
        z.t += dt * 0.6; // shuffle in place
        drawZombie(c, { ...z, dead: false, hit: 0 }, theme);
      }
      const aim = preview ? -0.05 : -0.08;
      if (preview && t > nextShot) {
        nextShot = t + 0.12 + (Math.random() < 0.3 ? 0.9 : 0);
        recoil = 1;
        if (s.weapon === 'smg') {
          const m = muzzle(ninja.x, ninja.y, ninja.s, aim, 0, s.weapon);
          fx.muzzleFlash(m.x, m.y, aim);
          fx.casing(m.x - 40, m.y - 8, ninja.y);
        }
      }
      drawNinja(c, ninja.x, ninja.y, ninja.s, {
        theme, color: gearColor(s.color, s.environment), weapon: s.weapon, aim, recoil, flash: recoil, t,
      });
      scene.front(c, t);
      fx.update(dt);
      fx.drawFront(c);
      c.restore();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [settings.environment, variant, width, height]);

  return <canvas ref={ref} className="scene-canvas" style={{ width, height }} aria-hidden="true" />;
}
