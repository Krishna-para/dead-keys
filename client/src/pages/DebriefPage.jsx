import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAccount } from '../context/AccountContext.jsx';
import WpmChart from '../components/WpmChart.jsx';
import KeyHeatmap from '../components/KeyHeatmap.jsx';
import { CLEAR_ACCURACY, MAX_LEVEL, getLevel } from '../data/levels.js';
import { CONTENTS, SESSIONS, getSpeed } from '../data/options.js';
import { showKey } from '../game/keyStats.js';

function reasons(r) {
  const out = [];
  if (r.wpm < r.targetWpm) out.push(`Speed ${Math.round(r.wpm)} WPM, target ${r.targetWpm}`);
  if (r.accuracy < CLEAR_ACCURACY) out.push(`Accuracy ${Math.round(r.accuracy)}%, need ${CLEAR_ACCURACY}%`);
  if (r.session === 'endless' ? r.duration < 60 : !r.completed) out.push(r.session === 'endless' ? 'Survive at least 60 seconds' : 'The horde overran you before time ran out');
  return out;
}

function tip(r) {
  if (r.accuracy < CLEAR_ACCURACY) return 'Slow down a little. Every typo jams your weapon, so clean typing is faster in the end.';
  if (r.wpm < r.targetWpm) return 'Accuracy is good. Now read one word ahead while you type the current one.';
  return 'Great run. Try the next level, or switch on Punctuation and Capitals for a harder mix.';
}

/** Guests who just cleared a level get a gentle "sign in" reminder, at most once a day. */
function SaveNudge({ show }) {
  const { account, ready, config } = useAccount();
  const [on] = useState(() => {
    try {
      return localStorage.getItem('tn.nudgeDay') !== new Date().toDateString();
    } catch {
      return false;
    }
  });
  useEffect(() => {
    if (show && on && ready && !account) {
      try {
        localStorage.setItem('tn.nudgeDay', new Date().toDateString());
      } catch {
        /* ignore */
      }
    }
  }, [show, on, ready, account]);
  if (!show || !on || !ready || account || !(config.googleClientId || config.fakeGoogle)) return null;
  return (
    <div className="nudge" role="note">
      <span>💾 Nice run! Sign in so you never lose your progress.</span>
      <Link to="/signin" className="btn primary">Sign in</Link>
    </div>
  );
}

export default function DebriefPage({ result: r, saving, cleared, newBadges = [], onAgain, onNext, onSetup, onMenu }) {
  const L = getLevel(r.level, r.mode);
  const failed = reasons(r);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Enter' && document.activeElement === document.body) onAgain();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onAgain]);

  const tiles = [
    ['Accuracy', `${Math.round(r.accuracy)}%`, `goal ${CLEAR_ACCURACY}%`],
    ['Raw WPM', Math.round(r.rawWpm), 'typos included'],
    ['Consistency', `${r.consistency}%`, 'steady rhythm'],
    ['Typos', r.wrong, r.worst[0] ? `${r.worst[0].errors} on ${showKey(r.worst[0].key).toUpperCase()}` : 'clean run'],
    ['Kills', r.kills, r.hordes ? `hordes cleared ${r.hordesCleared} / ${r.hordes}` : 'no hordes this run'],
    ['Best combo', r.maxCombo, `score ${r.score.toLocaleString()}`],
  ];
  const modeLabel = CONTENTS.find((c) => c.value === r.mode)?.label;
  const sessionLabel = SESSIONS.find((s) => s.value === r.session)?.label;

  return (
    <div className="page" style={{ background: 'var(--bg)' }}>
      <div className="page-head">
        <button type="button" className="back" onClick={onMenu}>← MENU</button>
        <h1 className="page-title">Mission debrief</h1>
        <div className="mono muted" style={{ fontSize: 12, letterSpacing: '0.1em' }}>{`${modeLabel} · ${sessionLabel} · ${getSpeed(r.speed).label}${r.ramp ? ' · RAMP' : ''}`.toUpperCase()}</div>
      </div>

      <div style={{ marginTop: 22, display: 'grid', gridTemplateColumns: '520px 1fr', gap: 40, alignItems: 'start' }}>
        <div>
          <div className="verdict" style={{ color: saving ? 'var(--muted)' : cleared ? 'var(--ok)' : 'var(--bad)' }}>
            {saving ? 'SAVING RUN…' : cleared ? `■ LEVEL ${r.level} CLEARED` : `■ LEVEL ${r.level} NOT CLEARED`}
          </div>
          <div className="bigwpm"><b>{Math.round(r.wpm)}</b><span>WPM</span></div>
          <div className="muted" style={{ marginTop: 10, fontSize: 14 }}>
            Target was {r.targetWpm} WPM at {CLEAR_ACCURACY}% accuracy. You hit {Math.round(r.wpm)} at {Math.round(r.accuracy)}%.
          </div>
          <div style={{ marginTop: 14, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            {cleared && r.level < MAX_LEVEL && <span className="pill">UNLOCKED · LVL {r.level + 1} {getLevel(r.level + 1, r.mode).name.toUpperCase()}</span>}
            {cleared && r.level === MAX_LEVEL && <span className="pill">GRANDMASTER IV · TOP LEVEL CLEARED</span>}
            {!saving && !cleared && failed.map((f) => <span key={f} className="mono bad" style={{ fontSize: 12 }}>✕ {f}</span>)}
          </div>
          {newBadges.length > 0 && (
            <div className="badge-pop" aria-label="New badges">
              {newBadges.map((b, i) => (
                <span key={b.id} className="badge-chip" style={{ animationDelay: `${0.2 + i * 0.3}s` }} title={b.hint}>
                  <span aria-hidden="true">{b.icon}</span> New badge: {b.name}
                </span>
              ))}
            </div>
          )}
          <SaveNudge show={!saving && cleared} />
        </div>
        <div className="grid3">
          {tiles.map(([label, value, note]) => (
            <div className="tile" key={label}>
              <div className="label">{label}</div>
              <b>{value}</b>
              <small>{note}</small>
            </div>
          ))}
        </div>
      </div>

      <div style={{ marginTop: 20, display: 'grid', gridTemplateColumns: '1fr 520px', gap: 24 }}>
        <div className="panel">
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span className="label">WPM over the run</span>
            <span className="legend-line"><span className="accent">━ YOU</span><span>┅ TARGET {L.wpm}</span><span className="bad">● TYPO</span></span>
          </div>
          <div style={{ marginTop: 10 }}>
            <WpmChart points={r.timeline} target={r.targetWpm} marks={r.typoTimes.map((t) => t / 5)} height={196}
              xLabels={['0s', `${Math.round(r.duration)}s`]} label="Words per minute during the run compared with the target" />
          </div>
        </div>
        <div className="panel">
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span className="label">Error heatmap · this run</span>
            <span className="label">low → high</span>
          </div>
          <div style={{ marginTop: 16 }}><KeyHeatmap keys={r.keys} /></div>
          <div className="muted" style={{ marginTop: 14, fontSize: 13 }}>{tip(r)}</div>
        </div>
      </div>

      <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
        <button type="button" className="btn" onClick={onMenu}>Menu</button>
        <button type="button" className="btn" onClick={onSetup}>Setup</button>
        <button type="button" className={`btn ${cleared && r.level < MAX_LEVEL ? '' : 'primary'}`} onClick={onAgain}>Retry</button>
        {cleared && r.level < MAX_LEVEL && <button type="button" className="btn primary" onClick={onNext}>Next level ▸</button>}
      </div>
    </div>
  );
}
