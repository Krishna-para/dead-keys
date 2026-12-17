import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { LiveCount } from '../components/Live.jsx';
import { useLive } from '../context/LiveContext.jsx';
import { useAccount } from '../context/AccountContext.jsx';
import Avatar from '../components/Avatar.jsx';
import { MAX_LEVEL, getLevel } from '../data/levels.js';
import { CONTENTS } from '../data/options.js';
import { useProgress } from '../hooks/useProgress.js';
import { showKey, weakestKeys } from '../game/keyStats.js';

const ITEMS = [
  { to: '/setup', label: 'Play' },
  { to: '/race', label: 'Race a friend' },
  { to: '/online', label: 'Online' },
  { to: '/setup', label: 'Levels' },
  { to: '/loadout', label: 'Loadout' },
  { to: '/stats', label: 'Stats' },
  { to: '/leaderboard', label: 'Leaderboard' },
  { to: '/settings', label: 'Settings' },
  { to: '/how-to-play', label: 'How to play' },
];

export default function MenuPage() {
  const { progress, unlocked, cleared, mode } = useProgress(); // the mode picked in Setup
  const { summary } = useLive();
  const { account, ready } = useAccount();
  const nav = useRef(null);
  const t = progress.totals;
  const current = getLevel(unlocked, mode);
  const next = unlocked > cleared ? current : null;
  const best = t.bestWpmByMode?.[mode] || 0;
  const modeLabel = CONTENTS.find((c) => c.value === mode)?.label || mode;
  const weak = weakestKeys(progress.keys, 3);

  // arrow keys move through the menu, Enter opens the item
  useEffect(() => {
    const links = () => [...nav.current.querySelectorAll('a')];
    links()[0]?.focus();
    const onKey = (e) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault();
      const all = links();
      const i = all.indexOf(document.activeElement);
      const n = e.key === 'ArrowDown' ? (i + 1) % all.length : (i - 1 + all.length) % all.length;
      all[n].focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <>
      <div className="menu-top">
        <div className="brand">
          <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
            <path d="M11 1 L14 8 L21 11 L14 14 L11 21 L8 14 L1 11 L8 8 Z" fill="none" stroke="var(--accent)" strokeWidth="1.6" />
          </svg>
          DEAD KEYS
        </div>
        <div className="top-stats">
          <span>BEST <b>{Math.round(t.bestWpm)} WPM</b></span>
          <span>ACC <b>{t.bestAccuracy ? `${Math.round(t.bestAccuracy)}%` : '—'}</b></span>
          <span>{modeLabel.toUpperCase()} <b>{cleared} / {MAX_LEVEL}</b></span>
          <LiveCount />
          {ready && (account ? (
            <Link to={`/p/${encodeURIComponent(account.name)}`} className="me-chip" title="Your profile">
              <Avatar avatar={account.avatar} size={28} />
              <span>{account.name}</span>
            </Link>
          ) : (
            <Link to="/signin" className="signin-chip">Sign in</Link>
          ))}
        </div>
      </div>

      <div className="menu-left">
        <div className="menu-kicker">ZOMBIE TYPING DEFENSE</div>
        <div className="menu-title">Type fast.<br />Stay alive.</div>
        <nav className="menu-nav" ref={nav} aria-label="Main menu">
          {ITEMS.map((it, i) => (
            <Link key={it.label} to={it.to} className="menu-item">
              <span className="tick" />
              {it.label}
              {i === 0 && <span className="sub">{modeLabel.toUpperCase()} · LEVEL {unlocked} · {current.wpm} WPM</span>}
              {it.to === '/online' && summary && <span className="sub"><i className="live-dot" /> {summary.online} PLAYING NOW</span>}
            </Link>
          ))}
        </nav>
      </div>

      <div className="operator">
        <div className="row"><span style={{ letterSpacing: '0.18em' }}>{current.name.toUpperCase()}</span><span>{modeLabel.toUpperCase()} · LVL {unlocked} / {MAX_LEVEL}</span></div>
        {account ? (
          <Link to={`/p/${encodeURIComponent(account.name)}`} className="name name-row">
            <Avatar avatar={account.avatar} size={34} />
            {account.name.toUpperCase()}
          </Link>
        ) : (
          <div className="name">{(progress.player?.name || 'Ninja').toUpperCase()}</div>
        )}
        {next ? (
          <>
            <div className="row" style={{ marginTop: 16 }}>
              <span>NEXT: CLEAR {current.wpm} WPM @ 95%</span>
              <span style={{ color: 'var(--text)' }}>{Math.round(best)} / {current.wpm}</span>
            </div>
            <div className="bar" style={{ marginTop: 8 }}><span style={{ width: `${Math.min(100, (best / current.wpm) * 100)}%` }} /></div>
          </>
        ) : (
          <div className="row" style={{ marginTop: 16 }}><span className="ok">ALL {MAX_LEVEL} {modeLabel.toUpperCase()} LEVELS CLEARED</span></div>
        )}
        <div style={{ marginTop: 14, fontSize: 13 }} className="muted">
          {weak.length ? (
            <>Focus keys: <b className="mono" style={{ color: 'var(--text)' }}>{weak.map((k) => showKey(k.key).toUpperCase()).join('  ')}</b></>
          ) : (
            'Play a run and the game will find the keys you need to practise.'
          )}
        </div>
      </div>

      <div className="menu-foot">↑ ↓ NAVIGATE    ENTER SELECT</div>
    </>
  );
}
