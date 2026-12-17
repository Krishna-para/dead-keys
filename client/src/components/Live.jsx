// Small live pieces used on the menu and the race page.
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useLive } from '../context/LiveContext.jsx';
import { CONTENTS } from '../data/options.js';
import Avatar from './Avatar.jsx';

const modeLabel = (m) => CONTENTS.find((c) => c.value === m)?.label || m;
const LENGTH = { 60: '1 min', 120: '2 min', 240: '4 min' };

/** "● 37 PLAYING NOW" for the menu's top bar. Opens the Online page. */
export function LiveCount() {
  const { connected, summary } = useLive();
  if (!connected || !summary) return <span className="offline-note">● OFFLINE · SAVED LOCALLY</span>;
  return (
    <Link to="/online" className="live-count" title="See who's online">
      <i className="live-dot" /> <b>{summary.online}</b> PLAYING NOW
    </Link>
  );
}

/** Asks the server for the online list every few seconds while it is on screen. */
export function useOnlineList(ms = 5000) {
  const { who, connected } = useLive();
  const [list, setList] = useState(null);
  useEffect(() => {
    if (!connected) return undefined;
    let alive = true;
    const load = async () => {
      const res = await who();
      if (alive && res.ok) setList(res);
    };
    load();
    const t = setInterval(load, ms);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [who, connected, ms]);
  return list;
}

function statusText(p) {
  if ((p.state === 'race' || p.state === 'solo') && p.mode) return `${p.text} · ${modeLabel(p.mode)} L${p.level}`;
  return p.text;
}

/** The "Online now" list with a Challenge button for each player. */
export function OnlineList({ className = '' }) {
  const { challenge, outgoing } = useLive();
  const list = useOnlineList();
  const [sending, setSending] = useState('');
  const players = list ? list.players : [];
  const more = list ? list.others : 0;

  const send = async (p) => {
    setSending(p.handle);
    await challenge(p);
    setSending('');
  };
  const tip = (p) => (p.you ? '' : p.state === 'race' || p.state === 'solo' ? `${p.name} is in a game. Try again soon.` : p.state === 'lobby' ? `${p.name} is in a race lobby.` : `${p.name} is not taking challenges.`);

  return (
    <div className={`online ${className}`}>
      <div className="online-head">
        <span className="label">Online now</span>
      </div>
      {!list && <div className="online-empty muted">Connecting…</div>}
      {list && (
        <ul className="online-list">
          {players.map((p) => (
            <li key={p.handle} className={`online-row ${p.you ? 'you' : ''}`}>
              <span className="online-av">
                <Avatar avatar={p.avatar} size={34} />
                <i className={`st st-${p.state}`} aria-hidden="true" />
              </span>
              <div className="online-text">
                <div className="online-name">
                  {p.profile ? <Link to={`/p/${encodeURIComponent(p.name)}`} className="name-link">{p.name}</Link> : p.name}
                  {!p.profile && !p.you && <span className="tag guest">GUEST</span>}
                  {p.you && <span className="tag">YOU</span>}
                  {p.best && <span className="lvl">LVL {p.best.level}</span>}
                </div>
                <div className="online-status">{statusText(p)}</div>
              </div>
              {!p.you && (
                <button
                  type="button"
                  className="btn mini"
                  disabled={!p.challengeable || !!outgoing || sending === p.handle}
                  title={p.challengeable ? `Challenge ${p.name} to a race` : tip(p)}
                  onClick={() => send(p)}
                >
                  {outgoing?.name === p.name ? 'Sent' : 'Challenge'}
                </button>
              )}
            </li>
          ))}
          {players.length <= 1 && <li className="online-empty muted">No one else is online right now. Share the game with a friend!</li>}
        </ul>
      )}
      {list && more > 0 && (
        <div className="online-foot">
          <span className="muted">+{more} more online{list.others ? ' (some players keep themselves hidden)' : ''}</span>
        </div>
      )}
    </div>
  );
}

const ICON = { level: '▲', rank: '★', pb: '⚡', race: '⚑', win: '🏆', badge: '🎖️' };
const ago = (t) => {
  const s = Math.max(0, Math.round((Date.now() - t) / 1000));
  return s < 60 ? 'just now' : s < 3600 ? `${Math.floor(s / 60)}m ago` : `${Math.floor(s / 3600)}h ago`;
};

/** Live activity: the latest level clears, new ranks, personal bests and races. */
export function ActivityFeed() {
  const { feed } = useLive();
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30_000); // refreshes the "2m ago" times
    return () => clearInterval(t);
  }, []);
  if (feed.length === 0) return <p className="muted feed-empty">Nothing yet. Clear a level or win a race and it shows up here.</p>;
  return (
    <ul className="feed" aria-live="polite">
      {feed.map((l, i) => (
        <li key={`${l.at}-${l.text}`} className={`feed-row k-${l.kind} ${i === 0 ? 'new' : ''}`}>
          <span className="ic" aria-hidden="true">{l.icon || ICON[l.kind] || '•'}</span>
          <span className="feed-text">
            <span>{l.text}</span>
            <span className="feed-meta">{l.detail} · {ago(l.at)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** "Riya challenged you" — shown on any page except during a game. Disappears after 15 seconds. */
export function ChallengePopup() {
  const { incoming, answer, activity } = useLive();
  const { pathname } = useLocation();
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (!incoming) return undefined;
    const update = () => setLeft(Math.max(0, incoming.expiresAt - Date.now()));
    update();
    const t = setInterval(update, 200);
    return () => clearInterval(t);
  }, [incoming]);

  const inGame = pathname === '/play' || activity?.state === 'race' || activity?.state === 'solo';
  if (!incoming || inGame || left <= 0) return null;
  const s = incoming.settings;
  return (
    <div className="challenge-pop" role="alertdialog" aria-label={`${incoming.from} challenged you to a race`}>
      <div className="label accent">Race challenge</div>
      <div className="cp-title"><b>{incoming.from}</b> challenged you</div>
      <div className="cp-meta mono">{modeLabel(s.content)} · level {s.level} · {LENGTH[s.duration]}</div>
      <div className="cp-actions">
        <button type="button" className="btn primary" onClick={() => answer(true)}>Accept</button>
        <button type="button" className="btn" onClick={() => answer(false)}>Decline</button>
      </div>
      <div className="cp-bar"><span style={{ width: `${(left / 15000) * 100}%` }} /></div>
    </div>
  );
}

/** An on/off switch row for Settings. */
export function Switch({ label, hint, on, onChange }) {
  return (
    <button type="button" role="switch" aria-checked={on} className={`switch-row ${on ? 'on' : ''}`} onClick={() => onChange(!on)}>
      <span className="sw-text">
        <span className="sw-label">{label}</span>
        <span className="sw-hint">{hint}</span>
      </span>
      <span className="sw" aria-hidden="true"><span /></span>
    </button>
  );
}
