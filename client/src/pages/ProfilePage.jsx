import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import PageHead from '../components/PageHead.jsx';
import Avatar from '../components/Avatar.jsx';
import { useAccount } from '../context/AccountContext.jsx';
import { api } from '../services/api.js';
import { BADGES } from '../../../shared/badges.js';
import { CONTENTS } from '../data/options.js';
import { MAX_LEVEL } from '../data/levels.js';
import { toast } from '../utils.js';

const modeLabel = (m) => CONTENTS.find((c) => c.value === m)?.label || m;
const DAY = 24 * 60 * 60 * 1000;
const fmtDate = (ms) => new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
function fmtTime(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.round((sec % 3600) / 60);
  return h ? `${h}h ${m}m` : `${m}m`;
}

export default function ProfilePage() {
  const { name } = useParams();
  const { account, version } = useAccount();
  const [p, setP] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api.getProfile(name).then(setP).catch((err) => setError(err.status === 404 ? 'notfound' : err.message));
  }, [name]);
  useEffect(() => {
    setP(null);
    setError('');
    load();
  }, [load, version]);

  if (error === 'notfound') {
    return (
      <div className="page">
        <PageHead title="Profile" />
        <div className="lock">
          <div className="lock-ic" aria-hidden="true">?</div>
          <h2>No player called “{name}”</h2>
          <p className="muted">Only signed-in players have a profile. Check the spelling, or find them on the leaderboard.</p>
          <Link to="/leaderboard" className="btn">Leaderboard</Link>
        </div>
      </div>
    );
  }
  if (!p) return <div className="page"><PageHead title="Profile" /><p className="muted" style={{ marginTop: 30 }}>{error || 'Loading…'}</p></div>;

  const share = async () => {
    const url = `${window.location.origin}/p/${encodeURIComponent(p.name)}`;
    try {
      if (navigator.share) await navigator.share({ title: `${p.name} on Dead Keys`, text: `${p.name} types ${Math.round(p.totals.bestWpm)} WPM on Dead Keys. Can you beat that?`, url });
      else {
        await navigator.clipboard.writeText(url);
        toast('Profile link copied');
      }
    } catch {
      /* the share sheet was closed */
    }
  };
  const report = async () => {
    if (!window.confirm(`Report ${p.name}'s picture as rude or unsuitable? After a few reports it's hidden.`)) return;
    try {
      await api.reportPicture(p.name);
      toast('Thanks. The picture has been reported.');
      load();
    } catch (err) {
      toast(err.message);
    }
  };
  const remove = async () => {
    if (!window.confirm(`Remove ${p.name}'s uploaded picture?`)) return;
    await api.removePicture(p.name);
    toast('Picture removed');
    load();
  };

  const earned = new Map(p.badges.map((b) => [b.id, b.earnedAt]));
  const tiles = [
    ['Best WPM', Math.round(p.totals.bestWpm)],
    ['Best accuracy', p.totals.bestAccuracy ? `${Math.round(p.totals.bestAccuracy)}%` : '—'],
    ['Runs', p.totals.runs],
    ['Time played', fmtTime(p.totals.seconds)],
    ['Race wins', `${p.races.wins}`, p.races.finished ? `of ${p.races.finished}` : ''],
  ];

  return (
    <div className="page profile">
      <PageHead title="Profile" right={p.isYou ? 'THIS IS YOU' : 'PLAYER'} />

      <header className="prof-head">
        <Avatar avatar={p.avatar} size={104} className="prof-avatar" />
        <div className="prof-id">
          <div className="label">{modeLabel(p.rank.mode)} · level {p.rank.level} of {MAX_LEVEL}</div>
          <h1 className="prof-name">{p.name}</h1>
          <div className="prof-rank"><span className="accent">{p.rank.name}</span><span className="muted"> · joined {fmtDate(p.joinedAt)}</span></div>
        </div>
        <div className="prof-actions">
          <button type="button" className="btn" onClick={share}>Share</button>
          {p.isYou && <Link to="/account" className="btn">Edit profile</Link>}
          {p.canReport && <button type="button" className="btn ghost" disabled={p.reported} onClick={report}>{p.reported ? 'Reported' : 'Report picture'}</button>}
          {p.canRemovePicture && <button type="button" className="btn ghost danger" onClick={remove}>Remove picture</button>}
        </div>
      </header>

      <div className="live-tiles five">
        {tiles.map(([label, value, sub]) => (
          <div key={label} className="live-tile">
            <span className="label">{label}</span>
            <b>{value}{sub && <small className="muted"> {sub}</small>}</b>
          </div>
        ))}
      </div>

      <div className="prof-grid">
        <section className="rl-card">
          <div className="rl-head"><span className="label">Speed · last 30 days</span><span className="label">best WPM each day</span></div>
          <DailyChart daily={p.daily} />
          <div className="prof-modes">
            {p.modes.map((m) => (
              <div key={m.mode} className="prof-mode">
                <span className="pm-name">{modeLabel(m.mode)}</span>
                <span className="pm-bar"><span style={{ width: `${(m.level / MAX_LEVEL) * 100}%` }} /></span>
                <span className="pm-num mono">{m.level}/{MAX_LEVEL}</span>
                <span className="pm-wpm mono muted">{m.bestWpm ? `${Math.round(m.bestWpm)} WPM` : '—'}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="rl-card">
          <div className="rl-head"><span className="label">Badges</span><span className="label">{p.badges.length} / {BADGES.length}</span></div>
          <ul className="badges">
            {BADGES.map((b) => {
              const at = earned.get(b.id);
              return (
                <li key={b.id} className={`badge ${at ? 'got' : ''}`} title={at ? `${b.hint} Earned ${fmtDate(at)}.` : `Locked: ${b.hint}`}>
                  <span className="b-ic" aria-hidden="true">{at ? b.icon : '🔒'}</span>
                  <span className="b-name">{b.name}</span>
                  <span className="b-hint">{at ? fmtDate(at) : b.hint}</span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}

/** One bar per day for the last 30 days: the best WPM of that day (a small dot when no run). */
function DailyChart({ daily }) {
  const days = Array.from({ length: 30 }, (_, i) => new Date(Date.now() - (29 - i) * DAY).toISOString().slice(0, 10));
  const byDay = new Map(daily.map((d) => [d.day, d]));
  const max = Math.max(40, ...daily.map((d) => d.wpm));
  const top = Math.ceil(max / 20) * 20;
  const W = 600;
  const H = 150;
  const L = 28; // room for the numbers on the left
  const bw = (W - L) / 30;
  const played = daily.filter((d) => d.runs > 0).length;
  return (
    <svg viewBox={`0 0 ${W} ${H + 18}`} className="daily" role="img" aria-label={`Played on ${played} of the last 30 days`}>
      {[0, top / 2, top].map((v) => (
        <g key={v}>
          <line x1={L} x2={W} y1={H - (v / top) * (H - 10)} y2={H - (v / top) * (H - 10)} stroke="var(--line)" />
          <text x={L - 6} y={H - (v / top) * (H - 10) + 3} textAnchor="end" fontFamily="var(--mono)" fontSize="10" fill="var(--muted)">{v}</text>
        </g>
      ))}
      {days.map((day, i) => {
        const d = byDay.get(day);
        const h = d ? Math.max(3, (d.wpm / top) * (H - 10)) : 0;
        return d ? (
          <rect key={day} x={L + i * bw + 3} y={H - h} width={bw - 6} height={h} rx="2" fill={d.wpm ? 'var(--accent)' : 'var(--muted)'} className="bar-in" style={{ animationDelay: `${i * 18}ms` }}>
            <title>{`${day}: ${Math.round(d.wpm)} WPM best, ${d.runs} run${d.runs === 1 ? '' : 's'}`}</title>
          </rect>
        ) : (
          <circle key={day} cx={L + i * bw + bw / 2} cy={H - 2} r="1.5" fill="var(--line-strong)" />
        );
      })}
      <text x={L} y={H + 15} fontFamily="var(--mono)" fontSize="10" fill="var(--muted)">30 days ago</text>
      <text x={W} y={H + 15} textAnchor="end" fontFamily="var(--mono)" fontSize="10" fill="var(--muted)">today</text>
    </svg>
  );
}
