import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PageHead from '../components/PageHead.jsx';
import Avatar from '../components/Avatar.jsx';
import { CONTENTS } from '../data/options.js';
import { api } from '../services/api.js';
import { useProgress } from '../hooks/useProgress.js';
import { useAccount } from '../context/AccountContext.jsx';

const BOARDS = [
  { id: 'all', label: 'All time', note: 'RANKED BY LEVEL · THEN WPM' },
  { id: 'week', label: 'This week', note: 'BEST WPM THIS WEEK · 90%+ ACCURACY' },
  { id: 'races', label: 'Race wins', note: 'RACES WON AGAINST OTHER PLAYERS' },
];

function resetsIn(ms) {
  const h = Math.max(0, Math.round((ms - Date.now()) / 3_600_000));
  return h >= 24 ? `${Math.floor(h / 24)}d ${h % 24}h` : `${h}h`;
}

export default function LeaderboardPage() {
  const { progress } = useProgress();
  const { account, ready } = useAccount();
  const [board, setBoard] = useState('all');
  const [mode, setMode] = useState('words');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!account) return undefined;
    let cancelled = false;
    setData(null);
    setError('');
    api
      .getLeaderboard(board, mode)
      .then((d) => !cancelled && setData(d))
      .catch((err) => !cancelled && setError(err.status ? err.message : 'The leaderboard needs the server. Start it with "npm run dev".'));
    return () => {
      cancelled = true;
    };
  }, [board, mode, account, progress.totals.runs]);

  const info = BOARDS.find((b) => b.id === board);

  if (ready && !account) {
    return (
      <div className="page">
        <PageHead title="Leaderboard" />
        <div className="lock">
          <div className="lock-ic" aria-hidden="true">🔒</div>
          <h2>Only signed-in players can see the leaderboard</h2>
          <p className="muted">Sign in with Google to see where you rank. Everything you played as a guest comes with you.</p>
          <Link to="/signin" state={{ from: '/leaderboard' }} className="btn primary big">Sign in to see the leaderboard</Link>
          <Link to="/" className="link">Keep playing as a guest →</Link>
        </div>
      </div>
    );
  }

  const cols = board === 'races' ? ['#', 'NINJA', 'WINS', 'RACES', 'BEST RACE WPM'] : board === 'week' ? ['#', 'NINJA', 'BEST WPM', 'ACCURACY', 'RUNS THIS WEEK'] : ['#', 'NINJA', 'LEVEL', 'BEST WPM', 'ACCURACY', 'RUNS'];

  return (
    <div className="page">
      <PageHead title="Leaderboard" right={info.note} />
      <div className="lb-bar">
        <div className="tabs" role="tablist" aria-label="Leaderboard">
          {BOARDS.map((b) => (
            <button key={b.id} type="button" role="tab" aria-selected={board === b.id} className={`tab ${board === b.id ? 'on' : ''}`} onClick={() => setBoard(b.id)}>
              {b.label}
            </button>
          ))}
        </div>
        {board !== 'races' && (
          <div className="chips">
            {CONTENTS.map((c) => (
              <button key={c.value} type="button" className={`chip ${mode === c.value ? 'on' : ''}`} onClick={() => setMode(c.value)} aria-pressed={mode === c.value}>
                {c.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div style={{ marginTop: 14, flex: 1, overflow: 'auto' }}>
        {error && <p className="muted">{error}</p>}
        {!error && data === null && <p className="muted">Loading…</p>}
        {!error && data?.rows.length === 0 && (
          <p className="muted">
            {board === 'week' ? 'Nobody has played this mode this week yet. Be the first!' : board === 'races' ? 'No race wins yet. Win a race to appear here.' : 'No runs in this mode yet. Be the first.'}
          </p>
        )}
        {!error && data?.rows.length > 0 && (
          <table className="lb">
            <thead><tr>{cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
            <tbody>
              {data.rows.map((r) => <Row key={r.rank} r={r} board={board} />)}
              {data.you && !data.rows.some((r) => r.isYou) && (
                <>
                  <tr className="gap" aria-hidden="true"><td colSpan={cols.length}>· · ·</td></tr>
                  <Row r={data.you} board={board} />
                </>
              )}
            </tbody>
          </table>
        )}
      </div>
      {!error && data?.total > 0 && (
        <div className="lb-foot mono">
          {data.total.toLocaleString()} {data.total === 1 ? 'PLAYER' : 'PLAYERS'}{board !== 'races' ? ` IN ${mode.toUpperCase()}` : ''}
          {data.you ? ` · YOU ARE #${data.you.rank}` : board === 'races' ? ' · WIN A RACE TO GET RANKED' : ' · PLAY A RUN TO GET RANKED'}
          {data.resetsAt ? ` · RESETS IN ${resetsIn(data.resetsAt)}` : ' · UPDATES EVERY FEW SECONDS'}
        </div>
      )}
    </div>
  );
}

function Row({ r, board }) {
  const who = (
    <td className="nm">
      <Link to={`/p/${encodeURIComponent(r.name)}`} className="lb-who">
        <Avatar avatar={r.avatar} size={26} />
        <span>{r.name}{r.isYou && ' (you)'}</span>
      </Link>
    </td>
  );
  const rank = <td className={`rk rk-${r.rank}`}>{r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : String(r.rank).padStart(2, '0')}</td>;
  if (board === 'races') {
    return <tr className={r.isYou ? 'you' : ''}>{rank}{who}<td>{r.wins}</td><td>{r.races}</td><td>{Math.round(r.wpm)}</td></tr>;
  }
  if (board === 'week') {
    return <tr className={r.isYou ? 'you' : ''}>{rank}{who}<td>{Math.round(r.wpm)}</td><td>{Math.round(r.accuracy)}%</td><td>{r.runs}</td></tr>;
  }
  return (
    <tr className={r.isYou ? 'you' : ''}>
      {rank}
      {who}
      <td>{r.level > 0 ? <>{r.level} <span className="lb-lvl">· {r.levelName}</span></> : <span className="lb-lvl">Not cleared yet</span>}</td>
      <td>{Math.round(r.wpm)}</td>
      <td>{Math.round(r.accuracy)}%</td>
      <td>{r.runs}</td>
    </tr>
  );
}
