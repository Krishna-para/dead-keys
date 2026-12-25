// Dead Keys needs a real keyboard. On a phone (touch screen, no mouse) the game pages show this screen instead of
// a game that doesn't respond. Visitors can copy or share the link to open later on a computer, or look around anyway
// (the leaderboard, profiles and sign-in work on phones, and a Bluetooth keyboard works in the game).
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

const KEY = 'tn.phoneOk';
const GAME_PAGES = [/^\/$/, /^\/setup$/, /^\/play$/, /^\/race(\/.*)?$/];

/** A touch screen without a mouse or trackpad: a phone or a tablet on its own. */
function isTouchOnly() {
  try {
    return window.matchMedia('(hover: none) and (pointer: coarse)').matches && !window.matchMedia('(any-pointer: fine)').matches;
  } catch {
    return false;
  }
}

function dismissed() {
  try {
    return sessionStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export default function PhoneNotice() {
  const { pathname } = useLocation();
  const [touch, setTouch] = useState(isTouchOnly);
  const [ok, setOk] = useState(dismissed);
  const [copied, setCopied] = useState('');

  // a tablet can gain a mouse or keyboard case: check again when that changes
  useEffect(() => {
    const mq = window.matchMedia?.('(any-pointer: fine)');
    const update = () => setTouch(isTouchOnly());
    mq?.addEventListener?.('change', update);
    return () => mq?.removeEventListener?.('change', update);
  }, []);

  if (!touch || ok || !GAME_PAGES.some((re) => re.test(pathname))) return null;

  const url = window.location.origin + (pathname.startsWith('/race/') ? pathname : '');
  const canShare = typeof navigator.share === 'function';

  const share = async () => {
    try {
      if (canShare) {
        await navigator.share({ title: 'Dead Keys', text: 'A zombie game you play by typing. Open it on a computer:', url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied('Link copied. Open it on your laptop or computer.');
    } catch {
      setCopied(''); // the share sheet was closed
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied('Link copied. Open it on your laptop or computer.');
    } catch {
      setCopied(url);
    }
  };
  const lookAround = () => {
    try {
      sessionStorage.setItem(KEY, '1');
    } catch {
      /* private browsing: just this page */
    }
    setOk(true);
  };

  return (
    <div className="phone-notice" role="dialog" aria-modal="true" aria-labelledby="phone-title">
      <div className="pn-card">
        <div className="pn-logo">DEAD <span>KEYS</span></div>
        <svg className="pn-keys" viewBox="0 0 120 64" aria-hidden="true">
          <rect x="2" y="2" width="116" height="60" rx="8" fill="none" stroke="currentColor" strokeWidth="3" />
          {[0, 1, 2].map((r) =>
            Array.from({ length: 9 - r }, (_, c) => (
              <rect key={`${r}-${c}`} x={12 + r * 5 + c * 11} y={12 + r * 13} width="8" height="8" rx="2" fill="currentColor" opacity={r === 1 && c === 3 ? 1 : 0.45} />
            )),
          )}
          <rect x="34" y="50" width="52" height="6" rx="2" fill="currentColor" opacity="0.45" />
        </svg>
        <h1 id="phone-title">Grab a keyboard.</h1>
        <p>Dead Keys is a typing game: every key you press fires a shot at a zombie. Open it on a <b>laptop or computer</b> to play.</p>
        <button type="button" className="pn-main" onClick={canShare ? share : copy}>
          {canShare ? 'Send the link to myself' : 'Copy link'}
        </button>
        {canShare && (
          <button type="button" className="pn-link" onClick={copy}>Copy link instead</button>
        )}
        {copied && <p className="pn-done" role="status">{copied}</p>}
        <button type="button" className="pn-ghost" onClick={lookAround}>Look around anyway</button>
        <p className="pn-small">The leaderboard and profiles work on phones. Got a Bluetooth keyboard? Look around anyway and play.</p>
      </div>
    </div>
  );
}
