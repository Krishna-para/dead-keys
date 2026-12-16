import { defaultRng } from '../rng.js';
import { CODE_LINES, CODE_TOKENS, COMMON, NUMBER_SENTENCES, QUOTES, SENTENCES } from './lists.js';

const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);
const stripPunctuation = (s) => s.replace(/[.,;:!?'"()\-%]/g, '').replace(/\s+/g, ' ').trim();
const always = () => true;

/**
 * A shuffle bag: every item comes up once before any item can come back.
 * take(filter) returns an unused item that passes the filter, or null if there is none.
 * take(filter, { refill: true }) puts the filter's items back in the bag first when they are all used up.
 */
export function createBag(list, weightOf = null, rng = defaultRng) {
  const used = new Set();

  function choose(items) {
    if (!weightOf) return rng.pick(items);
    const weights = items.map(weightOf);
    let r = rng.random() * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < items.length; i++) {
      r -= weights[i];
      if (r <= 0) return items[i];
    }
    return items[items.length - 1];
  }

  return {
    take(filter = always, { refill = false } = {}) {
      let pool = list.filter((x) => !used.has(x) && filter(x));
      if (!pool.length && refill) {
        pool = list.filter(filter);
        for (const x of pool) used.delete(x);
      }
      if (!pool.length) return null;
      const x = choose(pool);
      used.add(x);
      return x;
    },
    get used() {
      return used.size;
    },
  };
}

/**
 * Builds the text for zombies from the chosen content and options.
 * options: { punctuation, numbers, capitals }
 * weightOf(char) -> 0..3, higher for keys the player struggles with (null: no weak-key practice, as in races).
 * rng: where the randomness comes from (a seeded one in races, so every player gets the same words).
 */
export function createPicker(content, options, weightOf, rng = defaultRng) {
  // weak keys nudge the order words come out of the bag; they never make a word repeat sooner
  const wordWeight = weightOf && ((w) => {
    let sum = 0;
    for (const ch of w) sum += weightOf(ch.toLowerCase());
    return 1 + (sum / w.length) * 3;
  });
  const words = createBag(content === 'code' ? CODE_TOKENS : COMMON, wordWeight, rng);
  const sentences = createBag(SENTENCES, null, rng);
  const numberSentences = createBag(NUMBER_SENTENCES, null, rng);
  const quotes = createBag(QUOTES, null, rng);
  const codeLines = createBag(CODE_LINES, null, rng);

  function styleWord(w) {
    if (options.numbers && rng.random() < 0.15) return String(rng.randInt(2, 999));
    let out = w;
    if (options.capitals && rng.random() < 0.25) out = cap(out);
    if (options.punctuation && rng.random() < 0.2) out += rng.pick([',', '.', ';', '!', '?', ':']);
    return out;
  }

  function styleSentence(s) {
    let out = s;
    if (!options.punctuation) out = stripPunctuation(out);
    out = options.capitals ? cap(out) : out.toLowerCase();
    return out;
  }

  const fits = {
    short: (w) => w.length <= 4,
    medium: (w) => w.length >= 5 && w.length <= 6,
    long: (w) => w.length >= 7,
    any: always,
  };

  return {
    /**
     * A single word. kind: 'short' (<=4) | 'medium' (5-6) | 'long' (7+) | 'any'
     * accept(text) lets the caller reject words (for example a first letter another zombie already uses).
     * Only the word that is returned counts as used.
     */
    word(kind = 'any', accept = always) {
      if (content === 'code') {
        return words.take(accept) ?? words.take(accept, { refill: true }) ?? words.take(always, { refill: true });
      }
      const inKind = fits[kind] || always;
      const base =
        words.take((w) => inKind(w) && accept(w)) ?? // the right length, not used yet
        words.take(accept) ?? // any length, not used yet
        words.take((w) => inKind(w) && accept(w), { refill: true }) ?? // this length again, all used up
        words.take(always, { refill: true });
      const styled = styleWord(base);
      return accept(styled) ? styled : base;
    },

    /** A long text for a brute. */
    sentence() {
      if (content === 'code') return codeLines.take(always, { refill: true });
      if (content === 'quotes') {
        const [q, author] = quotes.take(always, { refill: true });
        return { text: styleSentence(q), author };
      }
      const bag = options.numbers && rng.random() < 0.5 ? numberSentences : sentences;
      return styleSentence(bag.take(always, { refill: true }));
    },

    /** A short phrase for the boss in Words mode. */
    phrase() {
      return [this.word('medium'), this.word('short'), this.word('medium')].join(' ');
    },
  };
}
