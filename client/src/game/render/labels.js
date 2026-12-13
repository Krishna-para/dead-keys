import { W } from '../constants.js';
import { clamp, hexA } from '../utils.js';
import { headTop } from './figures.js';

const TAG_FONT = 17;
const PLATE_FONT = 18;
const CHAR_W = 0.6; // monospace character width as a share of the font size
const PLATE_MAX_CHARS = 50;
const TOP = 118; // keep labels below the top HUD
const BOTTOM = 584; // and above the typing bar

/** The character shown at position i (armored zombies hide some letters). */
export function shownChar(z, i) {
  if (i < z.typed) return z.text[i];
  if (z.mask && z.mask[i]) return '_';
  return z.text[i];
}

/** Splits a long text into lines (by words) and remembers where each line starts. */
function wrap(text, max) {
  const lines = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(text.length, start + max);
    if (end < text.length) {
      const sp = text.lastIndexOf(' ', end);
      if (sp > start) end = sp + 1;
    }
    lines.push({ start, end });
    start = end;
  }
  return lines;
}

/** Places every label, pushing overlapping ones upward (closest zombie stays put). */
export function layoutLabels(zombies) {
  const placed = [];
  const out = new Map();
  for (const z of zombies.filter((q) => !q.dead).sort((a, b) => a.x - b.x)) {
    let r;
    if (z.type === 'brute') {
      const lines = wrap(z.text, PLATE_MAX_CHARS);
      const longest = Math.max(...lines.map((l) => l.end - l.start));
      const w = Math.max(260, longest * PLATE_FONT * CHAR_W + 32);
      const h = 34 + lines.length * 26 + 14;
      r = { kind: 'plate', w, h, lines };
    } else {
      r = { kind: 'tag', w: z.text.length * TAG_FONT * CHAR_W + 22, h: 30 };
    }
    r.x = clamp(z.x - r.w / 2, 10, W - r.w - 10);
    const preferred = Math.max(TOP, headTop(z) - 16 - r.h);
    const hitAt = (y) => placed.find((p) => r.x < p.x + p.w + 6 && r.x + r.w + 6 > p.x && y < p.y + p.h + 14 && y + r.h + 14 > p.y);
    // try moving up past any label in the way; if that runs into the HUD, move down instead
    let y = preferred;
    for (let i = 0; i < 8 && hitAt(y); i++) y = hitAt(y).y - r.h - 14;
    if (y < TOP) {
      y = preferred;
      for (let i = 0; i < 8 && hitAt(y); i++) y = hitAt(y).y + hitAt(y).h + 14;
    }
    r.y = Math.min(y, BOTTOM - r.h);
    placed.push(r);
    out.set(z, r);
  }
  return out;
}

function drawChars(c, z, from, to, x, y, size, theme, isTarget) {
  const cw = size * CHAR_W;
  for (let i = from; i < to; i++) {
    const cx = x + (i - from) * cw;
    if (i < z.typed) c.fillStyle = theme.typed;
    else if (isTarget && i === z.typed) {
      c.fillStyle = theme.accent;
      c.fillRect(cx - 1, y - size * 0.62, cw + 2, size * 1.24);
      c.fillStyle = '#05070A';
    } else c.fillStyle = isTarget ? '#C3CAD4' : theme.muted;
    const ch = shownChar(z, i);
    c.fillText(ch === ' ' && isTarget && i === z.typed ? '·' : ch, cx, y);
  }
}

export function drawLabel(c, z, r, theme, isTarget) {
  if (!r || z.dead) return;
  c.save();
  c.textBaseline = 'middle';
  c.textAlign = 'left';
  c.fillStyle = theme.labelBg;
  c.fillRect(r.x, r.y, r.w, r.h);
  c.lineWidth = isTarget ? 1.6 : 1;
  c.strokeStyle = isTarget ? theme.accent : 'rgba(255,255,255,0.14)';
  if (theme.id === 'horror') {
    c.fillStyle = isTarget ? theme.accent : 'rgba(224,68,75,0.35)';
    c.fillRect(r.x, r.y + r.h - 1, r.w, 1);
    if (isTarget) c.fillRect(r.x, r.y, r.w, 1);
  } else {
    c.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
  }

  if (r.kind === 'tag') {
    c.font = `500 ${TAG_FONT}px ${theme.font}`;
    drawChars(c, z, 0, z.text.length, r.x + 11, r.y + r.h / 2 + 1, TAG_FONT, theme, isTarget);
    const tag = { runner: 'RUNNER', tank: 'TANK', armored: 'ARMORED' }[z.type];
    if (tag) {
      c.font = `600 10px ${theme.font}`;
      c.fillStyle = hexA(theme.accent, 0.8);
      c.fillText(tag, r.x, r.y - 8);
    }
  } else {
    c.font = `500 10px ${theme.font}`;
    c.fillStyle = theme.accent;
    c.fillText(isTarget ? 'BRUTE · LOCKED' : 'BRUTE', r.x + 16, r.y + 16);
    c.fillStyle = theme.muted;
    c.textAlign = 'right';
    c.fillText(`${z.typed} / ${z.text.length}`, r.x + r.w - 16, r.y + 16);
    c.textAlign = 'left';
    c.font = `500 ${PLATE_FONT}px ${theme.font}`;
    r.lines.forEach((l, li) => drawChars(c, z, l.start, l.end, r.x + 16, r.y + 44 + li * 26, PLATE_FONT, theme, isTarget));
    const barY = r.y + r.h - 10;
    c.fillStyle = 'rgba(255,255,255,0.08)';
    c.fillRect(r.x + 16, barY, r.w - 32, 3);
    c.fillStyle = theme.accent;
    c.fillRect(r.x + 16, barY, (r.w - 32) * (1 - z.typed / z.text.length), 3);
  }
  c.restore();
}

/** Thin reticle brackets around the locked target. */
export function drawReticle(c, z, theme, t, chest) {
  const r = (z.type === 'brute' ? 70 : 40) * z.s;
  const k = 6 + Math.sin(t * 6) * 2;
  c.save();
  c.strokeStyle = hexA(theme.accent, 0.85);
  c.lineWidth = 2;
  const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  for (const [sx, sy] of corners) {
    const x = chest.x + sx * (r + k), y = chest.y + sy * (r + k);
    c.beginPath();
    c.moveTo(x - sx * 12, y);
    c.lineTo(x, y);
    c.lineTo(x, y - sy * 12);
    c.stroke();
  }
  c.restore();
}
