import { useEffect, useState } from 'react';
import PageHead from '../components/PageHead.jsx';
import { CONTENTS } from '../data/options.js';
import { api } from '../services/api.js';
import { useProgress } from '../hooks/useProgress.js';
import { toast } from '../utils.js';

export default function LeaderboardPage() {
  const { progress, rename, online } = useProgress();
  const [mode, setMode] = useState('words');
  const [board, setBoard] = useState(null); // { rows, you, total }
  const [error, setError] = useState('');
  const [name, setName] = useState(progress.player?.name || '');

  useEffect(() => setName(progress.player?.name || ''), [progress.player?.name]);

  useEffect(() => {
    let cancelled = false;
    setBoard(null);
    setError('');
    api
      .getLeaderboard(mode)
      .then((d) => !cancelled && setBoard(d))
      .catch(() => !cancelled && setError('The leaderboard needs the server. Start it with "npm run dev".'));
    return () => {
      cancelled = true;
    };
  }, [mode, progress.totals.runs]);

  const save = async (e) => {
    e.preventDefault();
    try {
      await rename(name);
      toast('Name saved');
    } catch (err) {
      toast(err.message);
    }
  };

  return (
    <div className="page">
      <PageHead title="Leaderboard" right="RANKED BY LEVEL · THEN WPM" />
      <div style={{ marginTop: 22, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 20 }}>
        <div className="chips">
          {CONTENTS.map((c) => (
            <button key={c.value} type="button" className={`chip ${mode === c.value ? 'on' : ''}`} onClick={() => setMode(c.value)} aria-pressed={mode === c.value}>
              {c.label}
            </button>
          ))}
        </div>
        {online && (
          <form className="field" onSubmit={save}>
            <label className="label" htmlFor="pname">Callsign</label>
            <input id="pname" className="input" value={name} maxLength={20} onChange={(e) => setName(e.target.value)} />
            <button className="btn" type="submit">Save</button>
          </form>
        )}
      </div>
      <div style={{ marginTop: 18, flex: 1, overflow: 'auto' }}>
        {error && <p className="muted">{error}</p>}
        {!error && board === null && <p className="muted">Loading…</p>}
        {!error && board?.rows.length === 0 && <p className="muted">No runs in this mode yet. Be the first.</p>}
        {!error && board?.rows.length > 0 && (
          <table className="lb">
            <thead>
              <tr><th>#</th><th>NINJA</th><th>LEVEL</th><th>BEST WPM</th><th>ACCURACY</th><th>RUNS</th></tr>
            </thead>
            <tbody>
              {board.rows.map((r) => <Row key={r.rank} r={r} />)}
              {board.you && !board.rows.some((r) => r.isYou) && (
                <>
                  <tr className="gap" aria-hidden="true"><td colSpan={6}>· · ·</td></tr>
                  <Row r={board.you} />
                </>
              )}
            </tbody>
          </table>
        )}
      </div>
      {!error && board?.total > 0 && (
        <div className="lb-foot mono">
          {board.total.toLocaleString()} {board.total === 1 ? 'PLAYER' : 'PLAYERS'} IN {mode.toUpperCase()}
          {board.you ? ` · YOU ARE #${board.you.rank}` : ' · PLAY A RUN TO GET RANKED'} · UPDATES EVERY FEW SECONDS
        </div>
      )}
    </div>
  );
}

function Row({ r }) {
  return (
    <tr className={r.isYou ? 'you' : ''}>
      <td>{String(r.rank).padStart(2, '0')}</td>
      <td className="nm">{r.name}{r.isYou && ' (you)'}</td>
      <td>{r.level > 0 ? <>{r.level} <span className="lb-lvl">· {r.levelName}</span></> : <span className="lb-lvl">Not cleared yet</span>}</td>
      <td>{Math.round(r.wpm)}</td>
      <td>{Math.round(r.accuracy)}%</td>
      <td>{r.runs}</td>
    </tr>
  );
}
