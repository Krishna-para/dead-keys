import { pick, randInt } from '../utils.js';
import { CODE_LINES, CODE_TOKENS, COMMON, NUMBER_SENTENCES, QUOTES, SENTENCES } from './lists.js';

const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);
const stripPunctuation = (s) => s.replace(/[.,;:!?'"()\-%]/g, '').replace(/\s+/g, ' ').trim();

/**
 * Builds the text for zombies from the chosen content and options.
 * options: { punctuation, numbers, capitals }
 * weightOf(char) -> 0..3, higher for keys the player struggles with.
 */
export function createPicker(content, options, weightOf) {
  const recent = [];
  const remember = (t) => {
    recent.push(t);
    if (recent.length > 12) recent.shift();
    return t;
  };

  function weighted(list) {
    const pool = list.filter((x) => !recent.includes(x));
    const items = pool.length ? pool : list;
    const weights = items.map((w) => {
      let sum = 0;
      for (const ch of w) sum += weightOf(ch.toLowerCase());
      return 1 + (sum / w.length) * 3;
    });
    let r = Math.random() * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < items.length; i++) {
      r -= weights[i];
      if (r <= 0) return items[i];
    }
    return items[items.length - 1];
  }

  function styleWord(w) {
    if (options.numbers && Math.random() < 0.15) return String(randInt(2, 999));
    let out = w;
    if (options.capitals && Math.random() < 0.25) out = cap(out);
    if (options.punctuation && Math.random() < 0.2) out += pick([',', '.', ';', '!', '?', ':']);
    return out;
  }

  function styleSentence(s) {
    let out = s;
    if (!options.punctuation) out = stripPunctuation(out);
    out = options.capitals ? cap(out) : out.toLowerCase();
    return out;
  }

  return {
    /** A single word. kind: 'short' (<=4) | 'medium' (5-6) | 'long' (7+) | 'any' */
    word(kind = 'any') {
      if (content === 'code') return remember(weighted(CODE_TOKENS));
      const fits = {
        short: (w) => w.length <= 4,
        medium: (w) => w.length >= 5 && w.length <= 6,
        long: (w) => w.length >= 7,
        any: () => true,
      }[kind];
      const list = COMMON.filter(fits);
      return remember(styleWord(weighted(list.length ? list : COMMON)));
    },

    /** A long text for a brute. */
    sentence() {
      if (content === 'code') return remember(pick(CODE_LINES.filter((l) => !recent.includes(l))) || pick(CODE_LINES));
      if (content === 'quotes') {
        const [q, author] = pick(QUOTES.filter(([t]) => !recent.includes(t))) || pick(QUOTES);
        remember(q);
        return { text: styleSentence(q), author };
      }
      const list = options.numbers && Math.random() < 0.5 ? NUMBER_SENTENCES : SENTENCES;
      const s = pick(list.filter((x) => !recent.includes(x))) || pick(list);
      remember(s);
      return styleSentence(s);
    },

    /** A short phrase for the boss in Words mode. */
    phrase() {
      return [this.word('medium'), this.word('short'), this.word('medium')].join(' ');
    },
  };
}
