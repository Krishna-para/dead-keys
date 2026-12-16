import { Link } from 'react-router-dom';
import PageHead from '../components/PageHead.jsx';
import { ActivityFeed, OnlineList } from '../components/Live.jsx';
import { useLive } from '../context/LiveContext.jsx';

/** Everything live in one place: the numbers, who is online (with Challenge), and what just happened. */
export default function OnlinePage() {
  const { connected, summary } = useLive();
  const tiles = summary
    ? [
        { label: 'Playing now', value: summary.online, accent: true },
        { label: 'Racing', value: summary.racing },
        { label: 'Playing solo', value: summary.solo },
        { label: 'Peak today', value: summary.peakToday },
      ]
    : [];

  return (
    <div className="page">
      <PageHead title="Online" right={connected ? 'LIVE' : 'CONNECTING…'} />
      {!connected && <div className="race-warn">Can't reach the server. Retrying…</div>}

      <div className="live-tiles">
        {tiles.map((t) => (
          <div key={t.label} className="live-tile">
            <span className="label">{t.label}</span>
            <b className={t.accent ? 'accent' : ''}>{t.value}</b>
          </div>
        ))}
      </div>

      <div className="online-grid">
        <section className="rl-card online-card">
          <OnlineList />
          <p className="online-help muted">
            Press <b>Challenge</b> to invite someone to a race. They get 15 seconds to say yes.{' '}
            <Link to="/race" className="link">Or find a random race →</Link>
          </p>
        </section>
        <section className="rl-card online-card">
          <div className="online-head"><span className="label">Live activity</span></div>
          <ActivityFeed />
        </section>
      </div>
    </div>
  );
}
