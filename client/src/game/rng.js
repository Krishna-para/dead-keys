// Random numbers that can be replayed.
// A normal game uses Math.random. A race gives every player the same seed, so the word picker and the spawner
// make the same choices in the same order on every screen (same words, zombie types, lanes and hidden letters).
// Visual effects (sparks, shake, sounds) still use Math.random: they never change the game.

/** mulberry32: a small, fast generator. The same seed always gives the same sequence in [0, 1). */
export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Helpers bound to one source of randomness. */
export function makeRng(random = Math.random) {
  const rand = (a, b) => a + random() * (b - a);
  return {
    random,
    rand,
    randInt: (a, b) => Math.floor(rand(a, b + 1)),
    pick: (arr) => arr[Math.floor(random() * arr.length)],
  };
}

export const defaultRng = makeRng(Math.random);
