import { H, HORIZON, W } from '../constants.js';
import { seeded } from '../utils.js';
import { makeGrain, makeLayer, scroll } from './layer.js';

function deadTree(g, x, h, rng) {
  g.save();
  g.translate(x, HORIZON);
  g.strokeStyle = g.fillStyle;
  g.lineCap = 'round';
  const branch = (len, width, angle, depth) => {
    if (depth === 0 || len < 8) return;
    g.save();
    g.rotate(angle);
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -len);
    g.stroke();
    g.translate(0, -len);
    branch(len * (0.6 + rng() * 0.15), width * 0.65, -0.5 - rng() * 0.3, depth - 1);
    branch(len * (0.55 + rng() * 0.15), width * 0.6, 0.4 + rng() * 0.4, depth - 1);
    g.restore();
  };
  branch(h, 9, 0, 6);
  g.restore();
}

function ruins(g, rng) {
  g.fillStyle = '#0E0A0A';
  let x = -20;
  while (x < W) {
    const kind = rng();
    if (kind < 0.35) {
      const w = 60 + rng() * 90, h = 80 + rng() * 140;
      g.fillRect(x, HORIZON - h, w, h); // broken wall
      g.clearRect(x + w * 0.3, HORIZON - h, w * 0.25, h * 0.35);
      x += w + 30 + rng() * 60;
    } else if (kind < 0.6) {
      const w = 70 + rng() * 40, h = 120 + rng() * 80; // arch
      g.beginPath();
      g.moveTo(x, HORIZON);
      g.lineTo(x, HORIZON - h + w / 2);
      g.arc(x + w / 2, HORIZON - h + w / 2, w / 2, Math.PI, 0);
      g.lineTo(x + w, HORIZON);
      g.lineTo(x + w - 14, HORIZON);
      g.lineTo(x + w - 14, HORIZON - h + w / 2);
      g.arc(x + w / 2, HORIZON - h + w / 2, w / 2 - 14, 0, Math.PI, true);
      g.lineTo(x + 14, HORIZON);
      g.closePath();
      g.fill();
      x += w + 40 + rng() * 60;
    } else {
      deadTree(g, x + 20, 60 + rng() * 70, rng);
      x += 90 + rng() * 80;
    }
  }
}

function graves(g, rng) {
  g.fillStyle = '#100B0B';
  for (let x = 30; x < W; x += 70 + rng() * 120) {
    const y = HORIZON + 6 + rng() * 26;
    if (rng() < 0.5) {
      g.fillRect(x, y - 40, 12, 40); // cross
      g.fillRect(x - 10, y - 30, 32, 9);
    } else {
      g.beginPath(); // headstone
      g.moveTo(x, y);
      g.lineTo(x, y - 28);
      g.arc(x + 13, y - 28, 13, Math.PI, 0);
      g.lineTo(x + 26, y);
      g.closePath();
      g.fill();
    }
  }
}

export const horror = {
  id: 'horror',
  accent: '#E0444B',
  eye: '#FF4A50',
  body: '#030202',
  rim: 'rgba(224,68,75,0.26)',
  typed: '#F2ECE6',
  text: '#E8E2DC',
  muted: '#A89A92',
  labelBg: 'rgba(5,3,3,0.86)',
  danger: '#FF4A50',
  font: '"JetBrains Mono", ui-monospace, Consolas, monospace',
  headFont: 'Oswald, "Arial Narrow", sans-serif',

  build(pr) {
    const sky = makeLayer(pr, (g) => {
      const bg = g.createRadialGradient(W * 0.78, 170, 20, W * 0.78, 170, W * 0.8);
      bg.addColorStop(0, '#2B1A1A');
      bg.addColorStop(0.3, '#130B0B');
      bg.addColorStop(1, '#070606');
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);
      const halo = g.createRadialGradient(W * 0.78, 170, 50, W * 0.78, 170, 220);
      halo.addColorStop(0, 'rgba(160,90,80,0.25)');
      halo.addColorStop(1, 'rgba(160,90,80,0)');
      g.fillStyle = halo;
      g.fillRect(0, 0, W, H);
      g.fillStyle = '#3B2625';
      g.beginPath();
      g.arc(W * 0.78, 170, 64, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(0,0,0,0.18)'; // craters
      for (const [dx, dy, r] of [[-20, -12, 12], [18, 14, 9], [-6, 24, 6], [22, -22, 7]]) {
        g.beginPath();
        g.arc(W * 0.78 + dx, 170 + dy, r, 0, Math.PI * 2);
        g.fill();
      }
    });
    const back = makeLayer(pr, (g) => ruins(g, seeded(21)));
    const ground = makeLayer(pr, (g) => {
      g.fillStyle = '#050404';
      g.fillRect(0, HORIZON, W, H - HORIZON);
      g.fillStyle = 'rgba(193,39,45,0.22)';
      g.fillRect(0, HORIZON, W, 1);
      graves(g, seeded(5));
    });
    const clouds = makeLayer(pr, (g) => {
      const rng = seeded(77);
      for (let i = 0; i < 14; i++) {
        const x = rng() * W, y = 60 + rng() * 200, r = 80 + rng() * 140;
        const cg = g.createRadialGradient(x, y, 10, x, y, r);
        cg.addColorStop(0, 'rgba(30,18,18,0.55)');
        cg.addColorStop(1, 'rgba(30,18,18,0)');
        g.fillStyle = cg;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      }
    });
    const grain = makeGrain();
    const vignette = makeLayer(pr, (g) => {
      const v = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62);
      v.addColorStop(0, 'rgba(0,0,0,0)');
      v.addColorStop(1, 'rgba(0,0,0,0.72)');
      g.fillStyle = v;
      g.fillRect(0, 0, W, H);
    });

    return {
      back(c, t) {
        c.drawImage(sky, 0, 0, W, H);
        scroll(c, clouds, t * 6);
        c.drawImage(back, 0, 0, W, H);
        c.drawImage(ground, 0, 0, W, H);
        // fog behind the figures
        const x = ((t * 10) % (W + 900)) - 450;
        const fg = c.createRadialGradient(x, HORIZON + 10, 10, x, HORIZON + 10, 500);
        fg.addColorStop(0, 'rgba(90,64,60,0.18)');
        fg.addColorStop(1, 'rgba(90,64,60,0)');
        c.fillStyle = fg;
        c.fillRect(x - 500, HORIZON - 200, 1000, 400);
      },
      front(c, t) {
        // ground fog in front of the feet
        const band = c.createLinearGradient(0, HORIZON + 20, 0, H);
        band.addColorStop(0, 'rgba(70,50,48,0)');
        band.addColorStop(0.45, `rgba(70,50,48,${0.18 + Math.sin(t * 0.6) * 0.04})`);
        band.addColorStop(1, 'rgba(7,6,6,0)');
        c.fillStyle = band;
        c.fillRect(0, HORIZON + 20, W, H - HORIZON - 20);
        for (let k = 0; k < 3; k++) {
          const x = ((t * (16 + k * 9) + k * 520) % (W + 700)) - 350;
          const g = c.createRadialGradient(x, HORIZON + 70 + k * 20, 10, x, HORIZON + 70 + k * 20, 300);
          g.addColorStop(0, 'rgba(110,80,76,0.14)');
          g.addColorStop(1, 'rgba(110,80,76,0)');
          c.fillStyle = g;
          c.fillRect(x - 300, HORIZON - 80, 600, 360);
        }
        c.drawImage(vignette, 0, 0, W, H);
        // film grain
        c.save();
        c.globalAlpha = 0.06;
        c.globalCompositeOperation = 'overlay';
        const ox = Math.floor(Math.random() * 192), oy = Math.floor(Math.random() * 192);
        c.translate(-ox, -oy);
        c.fillStyle = c.createPattern(grain, 'repeat');
        c.fillRect(0, 0, W + 192, H + 192);
        c.restore();
      },
    };
  },
};
