import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import ShootingScene from '../components/ShootingScene.jsx';
import GoogleButton from '../components/GoogleButton.jsx';
import { useAccount } from '../context/AccountContext.jsx';
import { useProgress } from '../hooks/useProgress.js';
import { toast } from '../utils.js';

/** Types `text` out one letter at a time (instantly if the player prefers less motion). */
export function useTypewriter(text, { speed = 55, delay = 250 } = {}) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return setN(text.length);
    setN(0);
    let i = 0;
    let timer = setTimeout(function step() {
      i += 1;
      setN(i);
      if (i < text.length) timer = setTimeout(step, speed * (text[i - 1] === ' ' ? 2 : 1));
    }, delay);
    return () => clearTimeout(timer);
  }, [text, speed, delay]);
  return { shown: text.slice(0, n), done: n >= text.length };
}

const PERKS = [
  ['🏆', 'Climb the leaderboard', 'All time, this week and race wins.'],
  ['🪪', 'Your own profile', 'Stats, badges and a link to share.'],
  ['💾', 'Play on any device', 'Your levels follow you everywhere.'],
];

export default function SignInPage() {
  const { account, signIn } = useAccount();
  const { progress } = useProgress();
  const navigate = useNavigate();
  const { state } = useLocation();
  const next = state?.from || '/';
  const scene = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const title = useTypewriter('SAVE YOUR PROGRESS.');

  // every letter of the title is a shot
  useEffect(() => {
    if (title.shown && !title.done && title.shown.slice(-1) !== ' ') scene.current?.fire();
  }, [title.shown, title.done]);

  if (account && !busy) return <Navigate to={`/p/${encodeURIComponent(account.name)}`} replace />;

  const t = progress.totals;
  const topLevel = Math.max(0, ...Object.values(t.levels || {}));

  const onCredential = async (credential) => {
    setBusy(true);
    setError('');
    try {
      const res = await signIn(credential);
      scene.current?.burst();
      await new Promise((r) => setTimeout(r, 650)); // let the last zombies drop
      if (res.isNew || !res.account.nameSet) {
        navigate('/welcome', { replace: true, state: { moved: res.moved, from: next } });
      } else {
        toast(res.moved ? `Welcome back, ${res.account.name}! ${res.moved} guest runs were added to your account.` : `Welcome back, ${res.account.name}!`);
        navigate(next, { replace: true });
      }
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <>
      <ShootingScene ref={scene} autoFire={1.5} />
      <div className="signin-shade" />
      <Link to="/" className="back signin-back">← MENU</Link>

      <div className="signin">
        <div className="menu-kicker">DEAD KEYS · ACCOUNT</div>
        <h1 className="signin-title" aria-label="Save your progress.">
          {title.shown}
          <span className={`caret ${title.done ? 'blink' : ''}`} aria-hidden="true" />
        </h1>
        <p className="signin-lead">
          Sign in to keep your levels safe, get a profile you can share, and see where you rank against everyone else.
        </p>

        <div className={`signin-carry ${t.runs ? '' : 'empty'}`}>
          {t.runs ? (
            <>
              <span className="label">Comes with you</span>
              <div className="carry-stats">
                <span><b>{topLevel}</b> level{topLevel === 1 ? '' : 's'}</span>
                <span><b>{t.runs}</b> run{t.runs === 1 ? '' : 's'}</span>
                <span><b>{Math.round(t.bestWpm)}</b> best WPM</span>
              </div>
            </>
          ) : (
            <span className="muted">New here? Sign in and every run from now on is saved to your account.</span>
          )}
        </div>

        <ul className="perks">
          {PERKS.map(([icon, head, text], i) => (
            <li key={head} style={{ animationDelay: `${0.9 + i * 0.12}s` }}>
              <span className="perk-ic" aria-hidden="true">{icon}</span>
              <span><b>{head}</b><span className="muted"> · {text}</span></span>
            </li>
          ))}
        </ul>

        <div className="signin-actions">
          {busy ? <div className="signin-busy"><span className="spinner" /> Signing you in…</div> : <GoogleButton onCredential={onCredential} />}
          {error && <div className="race-warn" role="alert">{error}</div>}
          <Link to={next} className="link guest-link">Keep playing as a guest →</Link>
        </div>

        <p className="signin-privacy">
          Other players only see your callsign. We never show your email, and your Google photo only if you choose it.{' '}
          <Link to="/privacy" className="link">Privacy policy</Link>
        </p>
      </div>
    </>
  );
}
