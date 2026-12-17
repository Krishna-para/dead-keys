// Google's own "Continue with Google" button (Google Identity Services). When the player picks an account,
// Google gives us a signed "credential" that the server checks before signing them in.
import { useEffect, useRef, useState } from 'react';
import { useAccount } from '../context/AccountContext.jsx';

const SCRIPT = 'https://accounts.google.com/gsi/client';
let loading = null;
function loadGoogle() {
  if (window.google?.accounts?.id) return Promise.resolve();
  loading ||= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SCRIPT;
    s.async = true;
    s.onload = resolve;
    s.onerror = () => {
      loading = null;
      reject(new Error('Could not load Google sign-in. Check your connection or ad blocker.'));
    };
    document.head.appendChild(s);
  });
  return loading;
}

let handler = null; // Google keeps one callback per page; it calls whichever button is on screen now

export default function GoogleButton({ onCredential, width = 340 }) {
  const { config, ready } = useAccount();
  const box = useRef(null);
  const [error, setError] = useState('');
  const [testName, setTestName] = useState('');
  handler = onCredential;

  useEffect(() => {
    if (!config.googleClientId) return;
    let alive = true;
    loadGoogle()
      .then(() => {
        if (!alive || !box.current) return;
        window.google.accounts.id.initialize({
          client_id: config.googleClientId,
          callback: (r) => handler?.(r.credential),
          ux_mode: 'popup',
          auto_select: false,
          itp_support: true,
          context: 'signin',
        });
        window.google.accounts.id.renderButton(box.current, {
          type: 'standard', theme: 'filled_black', size: 'large', text: 'continue_with', shape: 'rectangular', logo_alignment: 'left', width,
        });
      })
      .catch((err) => alive && setError(err.message));
    return () => {
      alive = false;
    };
  }, [config.googleClientId, width]);

  if (!ready) return <div className="gbtn-wait" style={{ width }} />;

  return (
    <div className="gbtn">
      {config.googleClientId ? <div ref={box} className="gbtn-box" style={{ minHeight: 44, width }} /> : null}
      {!config.googleClientId && !config.fakeGoogle && (
        <p className="gbtn-off">Google sign-in isn't switched on for this server yet. You can keep playing as a guest.</p>
      )}
      {error && <p className="gbtn-off">{error}</p>}
      {config.fakeGoogle && (
        <form
          className="gbtn-test"
          onSubmit={(e) => {
            e.preventDefault();
            const n = testName.trim().replace(/[^\w-]/g, '') || 'tester';
            onCredential(`fake:${n}:${n}@test.local`);
          }}
        >
          <span className="label">Local test sign-in</span>
          <input className="input" value={testName} placeholder="any name" aria-label="Test account name" onChange={(e) => setTestName(e.target.value)} />
          <button type="submit" className="btn">Sign in</button>
        </form>
      )}
    </div>
  );
}
