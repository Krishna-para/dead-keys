import { H, HORIZON, W } from '../constants.js';
import { seeded } from '../utils.js';
import { makeLayer, scroll } from './layer.js';

function skyline(g, rng, { minH, maxH, color, windows, windowColor, windowAlpha }) {
  let x = -10;
  while (x < W) {
    const w = 40 + rng() * 90;
    const h = minH + rng() * (maxH - minH);
    g.fillStyle = color;
    g.fillRect(x, HORIZON - h, w, h + 2);
    if (rng() < 0.25) g.fillRect(x + w / 2 - 1, HORIZON - h - 22, 2, 22); // antenna
    if (windows) {
      g.fillStyle = windowColor;
      for (let wy = HORIZON - h + 10; wy < HORIZON - 12; wy += 16) {
        for (let wx = x + 8; wx < x + w - 10; wx += 12) {
          if (rng() < 0.07) {
            g.globalAlpha = windowAlpha * (0.4 + rng() * 0.6);
            g.fillRect(wx, wy, 4, 6);
          }
        }
      }
      g.globalAlpha = 1;
    }
    x += w + 4 + rng() * 14;
  }
}

export const tactical = {
  id: 'tactical',
  accent: '#3FD0E6',
  eye: '#3FD0E6',
  body: '#04060A',
  rim: 'rgba(63,208,230,0.38)',
  typed: '#7FE3A5',
  text: '#E6EAF0',
  muted: '#8A94A3',
  labelBg: 'rgba(6,9,12,0.88)',
  danger: '#FF5A5F',
  font: '"JetBrains Mono", ui-monospace, Consolas, monospace',
  headFont: '"Chakra Petch", system-ui, sans-serif',

  build(pr) {
    const sky = makeLayer(pr, (g) => {
      const bg = g.createRadialGradient(W * 0.6, H * 0.55, 40, W * 0.6, H * 0.55, W * 0.75);
      bg.addColorStop(0, '#152330');
      bg.addColorStop(1, '#0A0C0F');
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);
    });
    const far = makeLayer(pr, (g) => skyline(g, seeded(3), { minH: 120, maxH: 260, color: '#0D1218', windows: true, windowColor: '#3FD0E6', windowAlpha: 0.25 }));
    const near = makeLayer(pr, (g) => skyline(g, seeded(9), { minH: 70, maxH: 190, color: '#0F151B', windows: true, windowColor: '#9FE9F5', windowAlpha: 0.35 }));
    const ground = makeLayer(pr, (g) => {
      const gr = g.createLinearGradient(0, HORIZON, 0, H);
      gr.addColorStop(0, '#0A0E12');
      gr.addColorStop(1, '#050608');
      g.fillStyle = gr;
      g.fillRect(0, HORIZON, W, H - HORIZON);
      g.fillStyle = 'rgba(63,208,230,0.3)';
      g.fillRect(0, HORIZON, W, 1);
      g.fillStyle = 'rgba(63,208,230,0.05)';
      for (const y of [520, 590, 660]) g.fillRect(0, y, W, 1);
    });

    return {
      back(c, t) {
        c.drawImage(sky, 0, 0, W, H);
        // searchlight sweeping behind the city
        const a = -Math.PI / 2 + Math.sin(t * 0.25) * 0.55;
        c.save();
        c.globalCompositeOperation = 'lighter';
        const bx = W * 0.72, by = HORIZON - 120;
        const beam = c.createRadialGradient(bx, by, 10, bx, by, 520);
        beam.addColorStop(0, 'rgba(63,208,230,0.10)');
        beam.addColorStop(1, 'rgba(63,208,230,0)');
        c.fillStyle = beam;
        c.beginPath();
        c.moveTo(bx, by);
        c.arc(bx, by, 520, a - 0.07, a + 0.07);
        c.closePath();
        c.fill();
        c.restore();
        scroll(c, far, t * 3);
        scroll(c, near, t * 7);
        c.drawImage(ground, 0, 0, W, H);
      },
      front(c, t) {
        // low drifting haze over the street
        for (let k = 0; k < 2; k++) {
          const x = ((t * (12 + k * 8) + k * 700) % (W + 800)) - 400;
          const g = c.createRadialGradient(x, HORIZON + 40, 10, x, HORIZON + 40, 380);
          g.addColorStop(0, 'rgba(120,170,190,0.06)');
          g.addColorStop(1, 'rgba(120,170,190,0)');
          c.fillStyle = g;
          c.fillRect(x - 380, HORIZON - 120, 760, 300);
        }
      },
    };
  },
};
