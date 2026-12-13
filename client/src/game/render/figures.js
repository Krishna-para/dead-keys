// Silhouette characters: dark bodies with a thin rim light and glowing eyes.
import { hexA, roundRect } from '../utils.js';

const P = (d) => new Path2D(d);

// ---------- ninja (local units: centre x = 100, feet y = 336) ----------
const NINJA = {
  head: P('M127 60 A27 27 0 1 1 73 60 A27 27 0 1 1 127 60 Z'),
  torso: P('M68 92 L134 92 L146 206 L56 206 Z'),
  legL: P('M60 204 L94 204 L86 336 L62 336 Z'),
  legR: P('M108 204 L142 204 L160 336 L134 336 Z'),
  backArm: P('M74 100 L50 168 L62 174 L88 112 Z'),
  arm: P('M0 -9 L104 -7 L104 7 L0 11 Z'), // drawn rotated from the shoulder
  belt: P('M60 168 L142 168 L143 178 L59 178 Z'),
};
const SHOULDER = { x: 122, y: 106 };
const ARM_LEN = 104;
const WEAPON_TIP = { smg: 60, shuriken: 18, kunai: 40 };

/** World position where a shot leaves the weapon. */
export function muzzle(x, feetY, s, aim, recoil, weapon) {
  const len = ARM_LEN - recoil * 10 + (WEAPON_TIP[weapon] ?? 60);
  const lx = SHOULDER.x + Math.cos(aim) * len;
  const ly = SHOULDER.y + Math.sin(aim) * len;
  return { x: x - 100 * s + lx * s, y: feetY - 336 * s + ly * s };
}

/** Converts a world point into the aim angle from the ninja's shoulder. */
export function aimAt(x, feetY, s, target) {
  const sx = x - 100 * s + SHOULDER.x * s;
  const sy = feetY - 336 * s + SHOULDER.y * s;
  return Math.atan2(target.y - sy, target.x - sx);
}

function drawWeapon(c, weapon, color, t, flash) {
  c.lineWidth = 1.5;
  c.strokeStyle = color;
  if (weapon === 'shuriken') {
    c.translate(10, 0);
    c.rotate(t * 6);
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 ? 4 : 13;
      const a = (i * Math.PI) / 4;
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
    c.fillStyle = '#C9D3DC';
    c.fill();
    c.stroke();
    return;
  }
  if (weapon === 'kunai') {
    c.fillStyle = '#C9D3DC';
    c.beginPath();
    c.moveTo(2, 0);
    c.lineTo(18, -5);
    c.lineTo(40, 0);
    c.lineTo(18, 5);
    c.closePath();
    c.fill();
    c.stroke();
    return;
  }
  // SMG
  c.fillStyle = '#10151A';
  roundRect(c, -4, -8, 48, 15, 2);
  c.fill();
  c.stroke();
  c.fillRect(10, 6, 9, 18); // magazine
  c.strokeRect(10, 6, 9, 18);
  c.fillRect(44, -4, 16, 7); // barrel
  if (flash > 0) {
    c.fillStyle = hexA('#FFE3A3', Math.min(1, flash * 2));
    c.fillRect(48, -2, 10, 3);
  }
}

/**
 * o = { t, aim, recoil, color, theme, weapon, jammed, flash }
 * (x, feetY) = where the ninja stands, s = scale.
 */
export function drawNinja(c, x, feetY, s, o) {
  const { theme } = o;
  const t = o.t || 0;
  const bob = Math.sin(t * 2.2) * 1.5;
  c.save();
  c.translate(x - 100 * s, feetY - 336 * s);
  c.scale(s, s);

  // shadow on the ground
  c.fillStyle = 'rgba(0,0,0,0.55)';
  c.beginPath();
  c.ellipse(108, 338, 70, 9, 0, 0, Math.PI * 2);
  c.fill();

  c.translate(0, bob);
  // headband tails, waving
  c.fillStyle = o.color;
  const w1 = Math.sin(t * 5) * 6, w2 = Math.sin(t * 5 + 1.3) * 8;
  c.beginPath();
  c.moveTo(80, 52);
  c.bezierCurveTo(56, 44 + w1, 30, 62 + w2, 2, 50 + w2);
  c.bezierCurveTo(28, 74 + w1, 52, 64, 80, 64);
  c.closePath();
  c.globalAlpha = 0.85;
  c.fill();
  c.globalAlpha = 1;

  c.fillStyle = theme.body;
  c.strokeStyle = theme.rim;
  c.lineWidth = 1.6;
  for (const part of [NINJA.backArm, NINJA.legL, NINJA.legR, NINJA.torso, NINJA.head]) {
    c.fill(part);
    c.stroke(part);
  }
  c.fillStyle = hexA(o.color, 0.5);
  c.fill(NINJA.belt);

  // visor
  c.save();
  c.shadowColor = o.color;
  c.shadowBlur = 10;
  c.fillStyle = o.color;
  roundRect(c, 86, 54, 28, 4, 2);
  c.fill();
  c.restore();

  // aiming arm + weapon
  c.save();
  c.translate(SHOULDER.x, SHOULDER.y);
  c.rotate(o.aim || 0);
  c.translate(-(o.recoil || 0) * 10, 0);
  c.fillStyle = theme.body;
  c.strokeStyle = theme.rim;
  c.fill(NINJA.arm);
  c.stroke(NINJA.arm);
  c.translate(ARM_LEN, 0);
  drawWeapon(c, o.weapon, o.jammed ? theme.danger : o.color, t, o.flash || 0);
  c.restore();

  c.restore();
}

// ---------- zombies (local units: centre x = 56, feet y = 216) ----------
const ZOMBIE = {
  head: P('M70 40 A18 18 0 1 1 34 40 A18 18 0 1 1 70 40 Z'),
  torso: P('M40 58 Q28 120 44 152 L82 152 Q88 100 70 60 Z'),
  armFront: P('M48 74 L-4 92 L0 102 L52 88 Z'),
  armBack: P('M58 80 L6 104 L10 114 L62 94 Z'),
  leg: P('M-7 0 L-12 66 L1 66 L8 2 Z'),
  plate: P('M44 78 L78 78 L76 112 L46 112 Z'),
};
const BRUTE = {
  head: P('M126 58 A30 30 0 1 1 66 58 A30 30 0 1 1 126 58 Z'),
  torso: P('M44 92 Q20 190 48 250 L156 250 Q176 170 140 94 Q96 78 44 92 Z'),
  armFront: P('M52 112 L-30 150 L-26 168 L60 138 Z'),
  armBack: P('M70 128 L-20 184 L-12 198 L80 150 Z'),
  leg: P('M-14 0 L-22 76 L4 76 L16 0 Z'),
};

/** Local chest point (bullets aim here). */
export function chestOf(z) {
  return z.type === 'brute'
    ? { x: z.x + (96 - 100) * z.s, y: z.y - (322 - 150) * z.s }
    : { x: z.x + (58 - 56) * z.s, y: z.y - (216 - 100) * z.s };
}

/** Top of the head, for placing word labels. */
export const headTop = (z) => (z.type === 'brute' ? z.y - 300 * z.s : z.y - 206 * z.s);

export function drawZombie(c, z, theme) {
  const brute = z.type === 'brute';
  const speed = { runner: 11, brute: 3.2, tank: 4 }[z.type] || 5.5;
  const ph = z.t * speed;
  const swing = Math.sin(ph) * (z.type === 'runner' ? 0.5 : 0.32);
  const bob = Math.abs(Math.sin(ph)) * (brute ? 4 : 3);
  const k = z.dead ? Math.min(1, z.deathT / 0.5) : 0;

  c.save();
  c.translate(z.x - (brute ? 100 : 56) * z.s, z.y - (brute ? 322 : 216) * z.s);
  c.scale(z.s, z.s);
  if (z.type === 'tank') {
    c.translate(56, 0);
    c.scale(1.25, 1);
    c.translate(-56, 0);
  }
  c.globalAlpha = 1 - k;

  // shadow
  c.fillStyle = 'rgba(0,0,0,0.5)';
  c.beginPath();
  c.ellipse(brute ? 100 : 60, brute ? 322 : 216, brute ? 80 : 40, brute ? 10 : 7, 0, 0, Math.PI * 2);
  c.fill();

  const F = brute ? BRUTE : ZOMBIE;
  const hips = brute ? [[72, 246], [132, 246]] : [[50, 150], [74, 150]];
  const body = z.hit > 0 ? (theme.id === 'horror' ? '#2A1212' : '#1B2A33') : theme.body;
  c.fillStyle = body;
  c.strokeStyle = theme.rim;
  c.lineWidth = brute ? 2 : 1.6;

  // legs swing around the hips
  hips.forEach(([hx, hy], i) => {
    c.save();
    c.translate(hx, hy);
    c.rotate(i ? -swing : swing);
    c.fill(F.leg);
    c.stroke(F.leg);
    c.restore();
  });

  c.save();
  c.translate(0, -bob - k * 30);
  if (z.type === 'runner') c.rotate(-0.08);
  c.save();
  c.translate(0, Math.sin(ph + 1) * 4);
  c.fill(F.armBack);
  c.stroke(F.armBack);
  c.restore();
  c.fill(F.torso);
  c.stroke(F.torso);
  if (z.type === 'armored') {
    c.strokeStyle = '#8FA3B8';
    c.lineWidth = 2;
    c.stroke(ZOMBIE.plate);
    c.strokeStyle = theme.rim;
  }
  c.fill(F.head);
  c.stroke(F.head);
  c.save();
  c.translate(0, Math.sin(ph) * 5);
  c.fill(F.armFront);
  c.stroke(F.armFront);
  c.restore();

  // glowing eyes
  c.save();
  c.shadowColor = theme.eye;
  c.shadowBlur = 10;
  c.fillStyle = theme.eye;
  const [e1, e2, ey, er] = brute ? [84, 102, 54, 4.2] : [44, 55, 38, 2.8];
  c.beginPath();
  c.arc(e1, ey, er, 0, Math.PI * 2);
  c.arc(e2, ey, er, 0, Math.PI * 2);
  c.fill();
  if (brute && theme.id === 'tactical') {
    c.strokeStyle = theme.accent;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(96, 170, 7, 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();
  c.restore();

  c.restore();
}
