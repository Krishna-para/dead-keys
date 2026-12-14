import { useEffect, useState } from 'react';
import { LEVELS_PER_RANK, RANKS, levelsFor, rankOf } from '../data/levels.js';

/**
 * The 28-level ladder of one mode, grouped into 7 ranks of 4 levels.
 * Rank tabs on top; the 4 levels of the open rank below. Click a cleared or current level to select it.
 */
export default function LevelPath({ mode, selected, unlocked, cleared, bestWpm, onSelect, compact = false }) {
  const levels = levelsFor(mode);
  const focus = selected || unlocked;
  const [rank, setRank] = useState(rankOf(focus));
  useEffect(() => setRank(rankOf(focus)), [focus, mode]);

  const shown = levels.slice(rank * LEVELS_PER_RANK, (rank + 1) * LEVELS_PER_RANK);

  return (
    <div className="levels">
      <div className="rank-tabs" role="tablist" aria-label="Ranks">
        {RANKS.map((name, i) => {
          const first = i * LEVELS_PER_RANK + 1;
          const last = first + LEVELS_PER_RANK - 1;
          const state = cleared >= last ? 'done' : unlocked >= first ? 'open' : 'locked';
          return (
            <button
              key={name}
              type="button"
              role="tab"
              aria-selected={rank === i}
              className={`rank-tab ${rank === i ? 'on' : ''} ${state}`}
              onClick={() => setRank(i)}
              title={`${name}: levels ${first}–${last}`}
            >
              <span className="rk">{name}</span>
              <span className="rn">{first}–{last}</span>
            </button>
          );
        })}
      </div>

      {shown.map((l) => {
        const done = l.n <= cleared;
        const open = l.n <= unlocked;
        const pct = done ? 100 : open ? Math.min(99, (bestWpm / l.wpm) * 100) : 0;
        const status = done ? 'CLEARED' : open ? (l.n === unlocked ? 'CURRENT' : 'OPEN') : 'LOCKED';
        return (
          <button
            key={l.n}
            type="button"
            className={`level-row ${selected === l.n ? 'on' : ''}`}
            disabled={!open}
            onClick={() => onSelect(l.n)}
            aria-pressed={selected === l.n}
          >
            <span className="num">{String(l.n).padStart(2, '0')}</span>
            <span className="nm">{l.name}</span>
            {!compact && (
              <span className="bar">
                <span style={{ width: `${pct}%`, background: done ? 'var(--ok)' : undefined }} />
              </span>
            )}
            <span className="wpm">{l.wpm} WPM</span>
            <span className="st" style={{ color: done ? 'var(--ok)' : open ? 'var(--accent)' : 'var(--dim)' }}>{status}</span>
          </button>
        );
      })}

      <div className="levels-foot mono">
        {cleared} / {levels.length} CLEARED{rank < RANKS.length - 1 && ` · NEXT RANK AT LEVEL ${(rank + 1) * LEVELS_PER_RANK + 1}`}
      </div>
    </div>
  );
}
