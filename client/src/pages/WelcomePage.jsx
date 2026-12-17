// After the first sign-in (and later as "Edit profile"):
//   1. pick a callsign  (the ninja shoots a zombie for every letter, and we check if the name is free)
//   2. pick a picture   (ninja colour, Google photo, or upload your own)
//   3. your progress    (what came across from guest play, counted up, plus first badges)   [welcome only]
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import ShootingScene from '../components/ShootingScene.jsx';
import Avatar from '../components/Avatar.jsx';
import PictureCrop from '../components/PictureCrop.jsx';
import { useAccount } from '../context/AccountContext.jsx';
import { useProgress } from '../hooks/useProgress.js';
import { api } from '../services/api.js';
import { BADGES, NINJA_COLORS } from '../../../shared/badges.js';
import { getLevel, MAX_LEVEL } from '../data/levels.js';
import { toast } from '../utils.js';

export default function WelcomePage({ edit = false }) {
  const { account, ready, update, uploadPicture, signOut, deleteAccount } = useAccount();
  const navigate = useNavigate();
  const { state } = useLocation();
  const scene = useRef(null);
  const [step, setStep] = useState(1);

  if (!ready) return null;
  if (!account) return <Navigate to="/signin" replace />;

  const steps = edit ? ['Callsign', 'Picture'] : ['Callsign', 'Picture', 'Your progress'];
  const finish = () => navigate(state?.from && state.from !== '/signin' ? state.from : '/', { replace: true });

  return (
    <>
      <ShootingScene ref={scene} maxZombies={6} spawnEvery={1.1} />
      <div className="signin-shade" />
      {edit && <Link to={`/p/${encodeURIComponent(account.name)}`} className="back signin-back">← PROFILE</Link>}

      <div className="signin welcome">
        <div className="menu-kicker">{edit ? 'EDIT PROFILE' : `WELCOME · STEP ${step} OF 3`}</div>
        <ol className="steps" aria-label="Steps">
          {steps.map((s, i) => (
            <li key={s} className={i + 1 === step ? 'on' : i + 1 < step ? 'done' : ''}>
              {edit ? (
                <button type="button" onClick={() => setStep(i + 1)} aria-current={i + 1 === step ? 'step' : undefined}>{s}</button>
              ) : (
                <span aria-current={i + 1 === step ? 'step' : undefined}>{i + 1 < step ? '✓ ' : ''}{s}</span>
              )}
            </li>
          ))}
        </ol>

        {step === 1 && <CallsignStep key="name" scene={scene} account={account} update={update} edit={edit} onNext={() => setStep(2)} />}
        {step === 2 && (
          <PictureStep key="pic" scene={scene} account={account} update={update} uploadPicture={uploadPicture} edit={edit}
            onBack={() => setStep(1)} onNext={() => (edit ? navigate(`/p/${encodeURIComponent(account.name)}`) : setStep(3))} />
        )}
        {step === 3 && <ProgressStep scene={scene} account={account} moved={state?.moved || 0} onDone={finish} />}

        {edit && (
          <div className="acct-danger">
          <button
            type="button"
            className="link"
            onClick={async () => {
              await signOut();
              toast('Signed out. You are playing as a guest now.');
              navigate('/', { replace: true });
            }}
          >
            Sign out
          </button>
          <button
            type="button"
            className="link danger-link"
            onClick={async () => {
              const typed = window.prompt(`This deletes your account, runs, pictures, badges and race results for good.\n\nType your callsign (${account.name}) to confirm:`);
              if (typed?.trim().toLowerCase() !== account.name.toLowerCase()) return;
              await deleteAccount();
              toast('Your account and all its data were deleted.');
              navigate('/', { replace: true });
            }}
          >
            Delete my account
          </button>
          <Link to="/privacy" className="link">Privacy</Link>
          </div>
        )}
      </div>
    </>
  );
}

// ---------- 1. callsign ----------
function CallsignStep({ scene, account, update, edit, onNext }) {
  const [name, setName] = useState(account.name);
  const [check, setCheck] = useState({ state: 'idle' }); // idle | checking | free | taken | bad
  const [saving, setSaving] = useState(false);
  const input = useRef(null);

  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, []);

  useEffect(() => {
    const n = name.trim();
    if (n.toLowerCase() === account.name.toLowerCase() && account.nameSet) return setCheck({ state: 'free', mine: true });
    if (!n) return setCheck({ state: 'idle' });
    setCheck({ state: 'checking' });
    const timer = setTimeout(async () => {
      try {
        const r = await api.checkCallsign(n);
        setCheck(r.error ? { state: 'bad', text: r.error } : { state: r.free ? 'free' : 'taken' });
      } catch {
        setCheck({ state: 'idle' });
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [name, account.name, account.nameSet]);

  const onChange = (e) => {
    const v = e.target.value.replace(/\s/g, '');
    if (v.length > name.length) scene.current?.fire(); // a shot for every letter
    setName(v);
  };

  const save = async (e) => {
    e.preventDefault();
    if (check.state !== 'free') return;
    setSaving(true);
    try {
      if (name !== account.name || !account.nameSet) await update({ name });
      scene.current?.burst();
      if (edit) toast('Callsign saved');
      onNext();
    } catch (err) {
      setCheck({ state: 'bad', text: err.message });
    }
    setSaving(false);
  };

  const msg = {
    idle: '3 to 16 letters, numbers, "_" or "-".',
    checking: 'Checking…',
    free: check.mine ? 'This is your callsign.' : `✓ ${name} is free`,
    taken: `✕ ${name} is taken. Try another.`,
    bad: `✕ ${check.text}`,
  }[check.state];

  return (
    <form onSubmit={save}>
      <h1 className="signin-title small">Pick your callsign</h1>
      <p className="signin-lead">This is the name everyone sees on the leaderboard, in races and on your profile. Each callsign belongs to one player only.</p>
      <div className={`callsign ${check.state}`}>
        <input ref={input} className="input callsign-input" value={name} maxLength={16} spellCheck={false} autoComplete="off"
          aria-label="Callsign" aria-describedby="callsign-msg" onChange={onChange} />
        <div id="callsign-msg" className="callsign-msg" aria-live="polite">{msg}</div>
      </div>
      <div className="welcome-actions">
        <button type="submit" className="btn primary big" disabled={check.state !== 'free' || saving}>{edit ? 'Save callsign' : 'Next'}</button>
      </div>
    </form>
  );
}

// ---------- 2. picture ----------
function PictureStep({ scene, account, update, uploadPicture, edit, onBack, onNext }) {
  const [choice, setChoice] = useState(account.choice === 'upload' && account.uploadHidden ? 'ninja' : account.choice || 'ninja');
  const [color, setColor] = useState(account.color || 'cyan');
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const fileInput = useRef(null);
  const preview = choice === 'google' ? { kind: 'google', url: account.googlePicture, color } : choice === 'upload' ? { ...account.avatar, kind: 'upload', color } : { kind: 'ninja', color };

  const pickColor = (c) => {
    setColor(c);
    setChoice('ninja');
    scene.current?.fire();
  };
  const save = async () => {
    setSaving(true);
    try {
      await update({ avatar: choice, color });
      scene.current?.burst();
      if (edit) toast('Picture saved');
      onNext();
    } catch (err) {
      toast(err.message);
    }
    setSaving(false);
  };

  return (
    <div>
      <h1 className="signin-title small">Pick your picture</h1>
      <div className="pic-row">
        <Avatar avatar={preview} size={96} className="pic-preview" />
        <p className="signin-lead" style={{ margin: 0 }}>Shown next to your callsign everywhere in the game.</p>
      </div>

      <div className="pic-options" role="radiogroup" aria-label="Picture">
        <div className={`pic-opt ${choice === 'ninja' ? 'on' : ''}`}>
          <button type="button" role="radio" aria-checked={choice === 'ninja'} className="pic-head" onClick={() => setChoice('ninja')}>
            <b>Ninja</b><span className="muted">pick a colour</span>
          </button>
          <div className="swatches">
            {Object.entries(NINJA_COLORS).map(([key, hex]) => (
              <button key={key} type="button" className={`swatch ${color === key ? 'on' : ''}`} style={{ background: hex }}
                aria-label={`${key} ninja`} aria-pressed={color === key} onClick={() => pickColor(key)} />
            ))}
          </div>
        </div>

        {account.hasGoogle && (
          <button type="button" role="radio" aria-checked={choice === 'google'} className={`pic-opt pic-head ${choice === 'google' ? 'on' : ''}`} onClick={() => setChoice('google')}>
            <Avatar avatar={{ kind: 'google', url: account.googlePicture, color }} size={36} />
            <span><b>My Google photo</b><span className="muted"> · only shown if you pick it</span></span>
          </button>
        )}

        <div className={`pic-opt ${choice === 'upload' ? 'on' : ''}`}>
          <button
            type="button"
            role="radio"
            aria-checked={choice === 'upload'}
            className="pic-head"
            onClick={() => (account.hasUpload && !account.uploadHidden ? setChoice('upload') : fileInput.current?.click())}
          >
            {account.hasUpload && !account.uploadHidden ? <Avatar avatar={{ ...account.avatar, kind: 'upload', url: account.avatar.url || `/api/avatars/${encodeURIComponent(account.name)}` }} size={36} /> : <span className="up-ic" aria-hidden="true">⤒</span>}
            <span><b>Upload a photo</b><span className="muted"> · from your phone or computer</span></span>
          </button>
          <button type="button" className="link" onClick={() => fileInput.current?.click()}>{account.hasUpload ? 'Change' : 'Choose…'}</button>
          <input ref={fileInput} type="file" accept="image/*" hidden onChange={(e) => { setFile(e.target.files?.[0] || null); e.target.value = ''; }} />
        </div>
        {account.uploadHidden && <p className="muted small-note">Your uploaded picture was hidden after reports from other players. You can upload a different one.</p>}
      </div>

      <div className="welcome-actions">
        {!edit && <button type="button" className="btn" onClick={onBack}>Back</button>}
        <button type="button" className="btn primary big" disabled={saving} onClick={save}>{edit ? 'Save picture' : 'Next'}</button>
      </div>

      {file && (
        <PictureCrop
          file={file}
          onCancel={() => setFile(null)}
          onSave={async (blob) => {
            await uploadPicture(blob);
            setFile(null);
            setChoice('upload');
            scene.current?.burst();
          }}
        />
      )}
    </div>
  );
}

// ---------- 3. progress ----------
function useCountUp(target, { duration = 1100, delay = 0 } = {}) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return setV(target);
    let raf;
    const start = performance.now() + delay;
    const tick = (now) => {
      const k = Math.min(1, Math.max(0, (now - start) / duration));
      setV(Math.round(target * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, delay]);
  return v;
}

function ProgressStep({ scene, account, moved, onDone }) {
  const { progress } = useProgress();
  const [badges, setBadges] = useState([]);
  const t = progress.totals;
  const levels = t.levels || {};
  const topMode = Object.keys(levels).sort((a, b) => levels[b] - levels[a])[0] || 'words';
  const top = levels[topMode] || 0;
  const rank = top >= MAX_LEVEL ? 'Legend' : getLevel(Math.min(top + 1, MAX_LEVEL), topMode).name;
  const runs = useCountUp(t.runs || 0, { delay: 200 });
  const lvl = useCountUp(top, { delay: 400 });
  const wpm = useCountUp(Math.round(t.bestWpm || 0), { delay: 600 });

  useEffect(() => {
    api.getProfile(account.name).then((p) => {
      const list = p.badges.map((b) => BADGES.find((x) => x.id === b.id)).filter(Boolean);
      setBadges(list);
      list.forEach((b, i) =>
        setTimeout(() => {
          scene.current?.fire();
          scene.current?.pop(`${b.icon} ${b.name}`);
        }, 1500 + i * 450),
      );
    }).catch(() => {});
  }, [account.name, scene]);

  return (
    <div>
      <h1 className="signin-title small">{t.runs ? 'Your progress is safe' : 'A fresh start'}</h1>
      <p className="signin-lead">
        {moved ? `${moved} run${moved === 1 ? '' : 's'} you played as a guest ${moved === 1 ? 'is' : 'are'} now in your account. ` : ''}
        Everything you play from now on is saved, on every device you sign in on.
      </p>
      <div className="count-grid">
        <div className="count"><b>{lvl}</b><span className="label">Top level</span></div>
        <div className="count"><b>{runs}</b><span className="label">Runs</span></div>
        <div className="count"><b>{wpm}</b><span className="label">Best WPM</span></div>
      </div>
      <div className="rank-reveal">
        <Avatar avatar={account.avatar} size={52} />
        <div>
          <div className="label">{account.name}</div>
          <div className="rank-name">{rank}</div>
        </div>
      </div>
      {badges.length > 0 && (
        <div className="badge-pop" aria-label="Badges earned">
          {badges.map((b, i) => (
            <span key={b.id} className="badge-chip" style={{ animationDelay: `${1.5 + i * 0.45}s` }} title={b.hint}>
              <span aria-hidden="true">{b.icon}</span> {b.name}
            </span>
          ))}
        </div>
      )}
      <div className="welcome-actions">
        <button type="button" className="btn primary big" onClick={onDone}>Let's play</button>
        <Link to={`/p/${encodeURIComponent(account.name)}`} className="link">See my profile →</Link>
      </div>
    </div>
  );
}
