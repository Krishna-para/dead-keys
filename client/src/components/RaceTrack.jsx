import { racerColor } from '../data/raceColors.js';

/**
 * The live race track (top left during a race). One lane per racer.
 * A marker moves along each lane with the characters that racer has typed correctly.
 * The dashed line is the target pace: a racer typing at exactly the level's target WPM stays on it,
 * ahead of it means faster than the target.
 * The track is a bit longer than the target pace needs, so faster racers have room to pull ahead.
 */
const ROOM_AHEAD = 1.35;

export default function RaceTrack({ players, live, myId, myHud, targetWpm, duration, elapsed, compact = false }) {
  const trackChars = ((targetWpm * 5) / 60) * duration * ROOM_AHEAD;
  const pacePct = Math.min(100, ((elapsed / duration) * 100) / ROOM_AHEAD);

  const rows = players
    .filter((p) => p.racing)
    .map((p) => {
      const mine = p.id === myId;
      const s = (mine ? myHud : live[p.id]) || {};
      let state = '';
      if (p.gaveUp || (!p.connected && !s.finished)) state = 'LEFT';
      else if (s.finished) state = (s.lives ?? 1) > 0 ? 'FINISHED' : 'OUT';
      return {
        id: p.id, name: p.name, mine, color: racerColor(p.slot), state,
        wpm: s.wpm ?? 0, acc: s.accuracy ?? 100,
        pct: Math.min(100, ((s.chars ?? 0) / trackChars) * 100),
      };
    })
    .sort((a, b) => b.pct - a.pct || b.wpm - a.wpm);

  return (
    <div className={`race-track ${compact ? 'compact' : ''}`} aria-label="Live race positions">
      <div className="rt-head">
        <span className="label">Race · live</span>
        <span className="rt-legend"><i /> target pace {targetWpm} WPM</span>
      </div>
      {rows.map((r, i) => (
        <div key={r.id} className={`rt-row ${r.mine ? 'you' : ''} ${r.state ? 'done' : ''}`} style={{ '--c': r.color }}>
          <span className="rt-pos">{i + 1}</span>
          <span className="rt-name">{r.name}{r.mine && <em> you</em>}</span>
          <span className="rt-lane">
            <span className="rt-fill" style={{ width: `${r.pct}%` }} />
            <span className="rt-pace" style={{ left: `${pacePct}%` }} />
            <span className="rt-marker" style={{ left: `${r.pct}%` }} />
            {r.state && <span className="rt-state">{r.state}</span>}
          </span>
          <span className="rt-wpm">{Math.round(r.wpm)}</span>
          <span className={`rt-acc ${r.acc < 90 ? 'low' : ''}`}>{Math.round(r.acc)}%</span>
        </div>
      ))}
    </div>
  );
}
