import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import Avatar from '../components/Avatar.jsx';
import { useAccount } from '../context/AccountContext.jsx';
import { toast } from '../utils.js';
import PageHead from '../components/PageHead.jsx';
import { Switch } from '../components/Live.jsx';
import { ENVIRONMENTS } from '../data/options.js';
import { Sound } from '../game/audio.js';
import { useSettings } from '../hooks/useSettings.js';

export default function SettingsPage() {
  const { settings, update } = useSettings();
  const { account, ready, signOut } = useAccount();
  const sound = useRef(null);

  useEffect(() => () => sound.current?.close(), []);

  const test = (kind) => {
    if (!sound.current) sound.current = new Sound({ environment: settings.environment });
    sound.current.setVolumes({ sfx: settings.sfxVolume, ambience: settings.ambienceVolume });
    sound.current.unlock();
    setTimeout(() => {
      if (kind === 'shot') {
        sound.current.shot(settings.weapon);
        sound.current.casing();
      } else sound.current.growl({ gain: 0.08 });
    }, 30);
  };

  return (
    <div className="page">
      <PageHead title="Settings" />
      <div style={{ marginTop: 28, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 48 }}>
        <section>
          <div className="label" style={{ marginBottom: 10 }}>Environment</div>
          <div className="grid2">
            {ENVIRONMENTS.map((e) => (
              <button key={e.value} type="button" className={`card env-card ${settings.environment === e.value ? 'on' : ''}`} onClick={() => update({ environment: e.value })} aria-pressed={settings.environment === e.value}>
                <div className="thumb" style={{ background: e.thumb, height: 90 }} />
                <div className="meta">
                  <span className="card-title" style={{ fontSize: 15 }}>{e.label}</span>
                  <span className="mono" style={{ fontSize: 11, color: e.color }}>{e.tag}</span>
                </div>
              </button>
            ))}
          </div>
          <div className="label" style={{ marginTop: 34, marginBottom: 4 }}>Online</div>
          <div>
            <Switch label="Show me as online" hint="Your callsign and what you're playing appear on the Online page. You're still counted either way."
              on={settings.showOnline} onChange={(v) => update({ showOnline: v })} />
            <Switch label="Allow challenges" hint="Other players can invite you to a race. You can always say no."
              on={settings.allowChallenges} onChange={(v) => update({ allowChallenges: v })} />
            <Switch label="Show my achievements in the live feed" hint="Your level clears and new best speeds appear in Live activity on the Online page."
              on={settings.showInFeed} onChange={(v) => update({ showInFeed: v })} />
          </div>
        </section>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="label">Account</div>
          {ready && (account ? (
            <div className="acct-row">
              <Avatar avatar={account.avatar} size={46} />
              <div className="acct-text">
                <b>{account.name}</b>
                <span className="muted">{account.email ? `Signed in as ${account.email} (only you see this)` : 'Signed in with Google'}</span>
              </div>
              <Link to="/account" className="btn">Edit profile</Link>
              <button type="button" className="btn ghost" onClick={async () => { await signOut(); toast('Signed out. You are playing as a guest now.'); }}>Sign out</button>
            </div>
          ) : (
            <div className="acct-row">
              <span className="muted acct-text">Playing as a guest. Sign in to keep your progress on every device and appear on the leaderboard.</span>
              <Link to="/signin" state={{ from: '/settings' }} className="btn primary">Sign in</Link>
            </div>
          ))}
          <div className="label" style={{ marginTop: 8 }}>Sound</div>
          <div className="chips">
            <button type="button" className={`chip ${settings.sound ? 'on' : ''}`} onClick={() => update({ sound: true })} aria-pressed={settings.sound}>On</button>
            <button type="button" className={`chip ${!settings.sound ? 'on' : ''}`} onClick={() => update({ sound: false })} aria-pressed={!settings.sound}>Off</button>
          </div>
          <label className="slider">
            <span className="label">Effects</span>
            <input type="range" min="0" max="1" step="0.05" value={settings.sfxVolume} onChange={(e) => update({ sfxVolume: Number(e.target.value) })} />
            <span className="mono">{Math.round(settings.sfxVolume * 100)}%</span>
          </label>
          <label className="slider">
            <span className="label">Ambience</span>
            <input type="range" min="0" max="1" step="0.05" value={settings.ambienceVolume} onChange={(e) => update({ ambienceVolume: Number(e.target.value) })} />
            <span className="mono">{Math.round(settings.ambienceVolume * 100)}%</span>
          </label>
          <div className="chips">
            <button type="button" className="btn" onClick={() => test('shot')}>Test weapon</button>
            <button type="button" className="btn" onClick={() => test('growl')}>Test zombie</button>
          </div>
          <p className="muted" style={{ fontSize: 13, lineHeight: 1.5 }}>
            All sounds are generated in the browser. To use your own recordings, see <span className="mono">client/public/sounds/README.md</span>.
          </p>
        </section>
      </div>
    </div>
  );
}
