import { LEVELS } from '../data/levels.js';

/** The 10-level ladder. Click a cleared or current level to select it. */
export default function LevelPath({ selected, unlocked, cleared, bestWpm, onSelect, compact = false }) {
  return (
    <div className="levels">
      {LEVELS.map((l) => {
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
    </div>
  );
}
