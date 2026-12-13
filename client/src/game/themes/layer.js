import { H, W } from '../constants.js';

/** An off-screen canvas in battlefield coordinates, drawn once and reused every frame. */
export function makeLayer(pr, draw, w = W, h = H) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * pr);
  c.height = Math.round(h * pr);
  const g = c.getContext('2d');
  g.scale(pr, pr);
  draw(g);
  return c;
}

/** Film grain tile, used by the horror theme. */
export function makeGrain(size = 192) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

/** Draws a layer twice side by side so it can scroll forever. */
export function scroll(c, img, offset) {
  const x = -(offset % W);
  c.drawImage(img, x, 0, W, H);
  c.drawImage(img, x + W, 0, W, H);
}
