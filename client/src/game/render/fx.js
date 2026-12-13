import { hexA, lerp, rand, roundRect } from '../utils.js';

const GRAVITY = 1500;

/** Short-lived effects: muzzle flashes, casings, sparks, smoke, impacts, texts, lightning. */
export class Effects {
  constructor() {
    this.flashes = [];
    this.casings = [];
    this.sparks = [];
    this.smoke = [];
    this.impacts = [];
    this.floats = [];
    this.bolts = [];
    this.bits = [];
    this.rings = [];
  }

  muzzleFlash(x, y, angle) {
    this.flashes.push({ x, y, angle, life: 0, max: 0.06, r: rand(18, 26), spikes: rand(0, Math.PI) });
    if (Math.random() < 0.5) this.smoke.push({ x, y, r: rand(4, 8), vx: rand(-10, 20), vy: rand(-40, -20), life: 0, max: rand(0.5, 0.9) });
  }

  casing(x, y, floorY) {
    this.casings.push({ x, y, vx: rand(-180, -60), vy: rand(-420, -300), rot: rand(0, 6), vr: rand(-30, 30), floorY: floorY + rand(-6, 10), life: 0, bounces: 0 });
    if (this.casings.length > 40) this.casings.shift();
  }

  impact(x, y, dirX, dirY, color) {
    this.impacts.push({ x, y, life: 0, max: 0.09, r: rand(14, 22) });
    for (let i = 0; i < 7; i++) {
      const a = Math.atan2(-dirY, -dirX) + rand(-0.9, 0.9);
      const v = rand(180, 520);
      this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: rand(0.12, 0.3), color });
    }
  }

  dissolve(x, y, w, h, color, n = 40) {
    for (let i = 0; i < n; i++) {
      this.bits.push({
        x: x + rand(-w / 2, w / 2), y: y - rand(0, h), vx: rand(-60, 120), vy: rand(-160, -20),
        size: rand(2, 5), life: 0, max: rand(0.5, 1.1), color: Math.random() < 0.25 ? color : '#05070A',
      });
    }
    if (this.bits.length > 600) this.bits.splice(0, this.bits.length - 600);
  }

  float(x, y, text, color = '#fff', size = 20) {
    this.floats.push({ x, y, text, color, size, life: 0, max: 0.9 });
  }

  bolt(x1, y1, x2, y2) {
    this.bolts.push({ x1, y1, x2, y2, life: 0, max: 0.25, j: Array.from({ length: 20 }, () => rand(-16, 16)) });
  }

  ring(x, y, color) {
    this.rings.push({ x, y, color, life: 0, max: 0.5 });
  }

  update(dt) {
    const age = (list) => list.filter((p) => (p.life += dt) < p.max);
    this.flashes = age(this.flashes);
    this.impacts = age(this.impacts);
    this.bolts = age(this.bolts);
    this.rings = age(this.rings);
    for (const s of this.sparks) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 900 * dt;
    }
    this.sparks = age(this.sparks);
    for (const s of this.smoke) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.r += 22 * dt;
    }
    this.smoke = age(this.smoke);
    for (const b of this.bits) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 300 * dt;
    }
    this.bits = age(this.bits);
    for (const f of this.floats) f.y -= 34 * dt;
    this.floats = age(this.floats);
    for (const k of this.casings) {
      k.life += dt;
      if (k.bounces < 2) {
        k.vy += GRAVITY * dt;
        k.x += k.vx * dt;
        k.y += k.vy * dt;
        k.rot += k.vr * dt;
        if (k.y > k.floorY) {
          k.y = k.floorY;
          k.vy *= -0.35;
          k.vx *= 0.5;
          k.vr *= 0.4;
          k.bounces++;
          k.landed = true;
        }
      }
    }
    this.casings = this.casings.filter((k) => k.life < 2.2);
  }

  /** Effects that sit behind the characters (casings on the ground, smoke). */
  drawBack(c) {
    for (const k of this.casings) {
      c.save();
      c.globalAlpha = Math.min(1, (2.2 - k.life) / 0.6);
      c.translate(k.x, k.y);
      c.rotate(k.rot);
      c.fillStyle = '#C9A253';
      c.fillRect(-5, -2, 10, 4);
      c.fillStyle = '#8A6A2A';
      c.fillRect(3, -2, 2, 4);
      c.restore();
    }
    for (const s of this.smoke) {
      c.fillStyle = `rgba(160,168,178,${0.16 * (1 - s.life / s.max)})`;
      c.beginPath();
      c.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      c.fill();
    }
  }

  /** Effects in front of everything. */
  drawFront(c) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (const f of this.flashes) {
      const k = 1 - f.life / f.max;
      const g = c.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 1.6);
      g.addColorStop(0, `rgba(255,255,255,${k})`);
      g.addColorStop(0.35, `rgba(255,217,138,${0.85 * k})`);
      g.addColorStop(1, 'rgba(255,138,61,0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(f.x, f.y, f.r * 1.6, 0, Math.PI * 2);
      c.fill();
      c.save(); // star-shaped burst pointing forward
      c.translate(f.x, f.y);
      c.rotate(f.angle);
      c.fillStyle = `rgba(255,241,201,${k})`;
      c.beginPath();
      c.moveTo(-4, 0);
      c.lineTo(8, -7);
      c.lineTo(f.r * 1.4, 0);
      c.lineTo(8, 7);
      c.closePath();
      c.moveTo(0, 0);
      c.lineTo(10, -f.r * 0.7);
      c.lineTo(6, 0);
      c.lineTo(10, f.r * 0.7);
      c.closePath();
      c.fill();
      c.restore();
    }
    for (const i of this.impacts) {
      const k = 1 - i.life / i.max;
      const g = c.createRadialGradient(i.x, i.y, 0, i.x, i.y, i.r);
      g.addColorStop(0, `rgba(255,255,255,${k})`);
      g.addColorStop(0.3, `rgba(255,225,163,${0.8 * k})`);
      g.addColorStop(1, 'rgba(255,138,61,0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(i.x, i.y, i.r, 0, Math.PI * 2);
      c.fill();
    }
    c.lineCap = 'round';
    for (const s of this.sparks) {
      const k = 1 - s.life / s.max;
      c.strokeStyle = hexA(s.color, k);
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(s.x, s.y);
      c.lineTo(s.x - s.vx * 0.025, s.y - s.vy * 0.025);
      c.stroke();
    }
    for (const r of this.rings) {
      const k = r.life / r.max;
      c.strokeStyle = hexA(r.color, 1 - k);
      c.lineWidth = 3;
      c.beginPath();
      c.arc(r.x, r.y, 20 + k * 140, 0, Math.PI * 2);
      c.stroke();
    }
    for (const b of this.bolts) {
      c.globalAlpha = 1 - b.life / b.max;
      for (const [width, color] of [[9, 'rgba(255,225,77,0.35)'], [2.5, '#fff']]) {
        c.lineWidth = width;
        c.strokeStyle = color;
        c.beginPath();
        for (let i = 0; i <= 8; i++) {
          const k = i / 8;
          const mid = i > 0 && i < 8;
          const x = lerp(b.x1, b.x2, k) + (mid ? b.j[i] : 0);
          const y = lerp(b.y1, b.y2, k) + (mid ? b.j[i + 10] : 0);
          if (i) c.lineTo(x, y);
          else c.moveTo(x, y);
        }
        c.stroke();
      }
      c.globalAlpha = 1;
    }
    c.restore();

    for (const b of this.bits) {
      c.globalAlpha = Math.max(0, 1 - b.life / b.max);
      c.fillStyle = b.color;
      c.fillRect(b.x, b.y, b.size, b.size);
    }
    c.globalAlpha = 1;

    c.save();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (const f of this.floats) {
      c.globalAlpha = Math.max(0, 1 - f.life / f.max);
      c.font = `700 ${f.size}px "JetBrains Mono", monospace`;
      c.fillStyle = f.color;
      c.fillText(f.text, f.x, f.y);
    }
    c.restore();
  }
}

/** A projectile in flight. */
export function drawShot(c, b) {
  const ang = Math.atan2(b.vy, b.vx);
  c.save();
  c.translate(b.x, b.y);
  if (b.weapon === 'shuriken') {
    c.rotate(b.spin);
    c.fillStyle = '#D6DEE6';
    c.strokeStyle = b.color;
    c.lineWidth = 1.5;
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 ? 4 : 13;
      const a = (i * Math.PI) / 4;
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
    return;
  }
  c.rotate(ang);
  if (b.weapon === 'kunai') {
    const g = c.createLinearGradient(-60, 0, 0, 0);
    g.addColorStop(0, 'rgba(220,230,240,0)');
    g.addColorStop(1, 'rgba(220,230,240,0.5)');
    c.fillStyle = g;
    c.fillRect(-60, -1, 60, 2);
    c.fillStyle = '#E2E9F0';
    c.beginPath();
    c.moveTo(-14, 0);
    c.lineTo(2, -5);
    c.lineTo(22, 0);
    c.lineTo(2, 5);
    c.closePath();
    c.fill();
    c.restore();
    return;
  }
  // tracer round
  c.globalCompositeOperation = 'lighter';
  const len = Math.min(140, b.travelled);
  const g = c.createLinearGradient(-len, 0, 0, 0);
  g.addColorStop(0, 'rgba(255,181,71,0)');
  g.addColorStop(0.7, 'rgba(255,201,112,0.55)');
  g.addColorStop(1, 'rgba(255,244,220,1)');
  c.fillStyle = g;
  c.fillRect(-len, -1.6, len, 3.2);
  c.fillStyle = 'rgba(255,201,112,0.25)';
  c.beginPath();
  c.arc(6, 0, 9, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#FFF4DC';
  roundRect(c, -2, -3, 16, 6, 3);
  c.fill();
  c.restore();
}
