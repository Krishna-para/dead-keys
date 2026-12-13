import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import PageHead from '../components/PageHead.jsx';
import LevelPath from '../components/LevelPath.jsx';
import { CONTENTS, ENVIRONMENTS, RAMP, SESSIONS, SPEEDS, TOGGLES, getSpeed } from '../data/options.js';
import { travelTime } from '../game/constants.js';
import { getLevel } from '../data/levels.js';
import { useSettings } from '../hooks/useSettings.js';
import { useProgress } from '../hooks/useProgress.js';

export default function SetupPage() {
  const navigate = useNavigate();
  const { settings, update } = useSettings();
  const { progress, unlocked } = useProgress();
  const level = Math.min(settings.level, unlocked);
  const L = getLevel(level);
  const codeMode = settings.content === 'code';

  useEffect(() => {
    if (settings.level > unlocked) update({ level: unlocked });
  }, [settings.level, unlocked, update]);

  return (
    <div className="page">
      <PageHead title="Mission setup" right={`LEVEL ${level} · ${L.name.toUpperCase()}`} />
      <div className="setup-grid">
        <div className="setup-left">
          <section>
            <div className="label" style={{ marginBottom: 10 }}>01 · What to type</div>
            <div className="grid2">
              {CONTENTS.map((c) => (
                <button key={c.value} type="button" className={`card ${settings.content === c.value ? 'on' : ''}`} onClick={() => update({ content: c.value })} aria-pressed={settings.content === c.value}>
                  <div className="card-title">{c.label}</div>
                  <div className="card-desc">{c.desc}</div>
                </button>
              ))}
            </div>
          </section>

          <section>
            <div className="label" style={{ marginBottom: 10 }}>02 · Options {codeMode && <span style={{ textTransform: 'none', letterSpacing: 0 }}>(not used in Code)</span>}</div>
            <div className="chips">
              {TOGGLES.map((t) => {
                const on = settings.options[t.key];
                return (
                  <button key={t.key} type="button" className={`chip ${on ? 'on' : ''}`} disabled={codeMode} style={codeMode ? { opacity: 0.4 } : undefined}
                    onClick={() => update({ options: { ...settings.options, [t.key]: !on } })} aria-pressed={on}>
                    {on ? '■' : '□'} {t.label}
                  </button>
                );
              })}
            </div>
          </section>

          <section>
            <div className="label" style={{ marginBottom: 10 }}>03 · Session</div>
            <div className="chips">
              {SESSIONS.map((s) => (
                <button key={s.value} type="button" className={`chip ${settings.session === s.value ? 'on' : ''}`} onClick={() => update({ session: s.value })} aria-pressed={settings.session === s.value}>
                  {s.label}
                </button>
              ))}
            </div>
          </section>

          <section>
            <div className="label" style={{ marginBottom: 10 }}>04 · Environment</div>
            <div className="grid2">
              {ENVIRONMENTS.map((e) => (
                <button key={e.value} type="button" className={`card env-card ${settings.environment === e.value ? 'on' : ''}`} onClick={() => update({ environment: e.value })} aria-pressed={settings.environment === e.value}>
                  <div className="thumb" style={{ background: e.thumb }} />
                  <div className="meta">
                    <span className="card-title" style={{ fontSize: 15 }}>{e.label}</span>
                    <span className="mono" style={{ fontSize: 11, color: e.color }}>{e.tag}</span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
            <div className="label">Level path · reach pro speed</div>
            <div className="muted" style={{ fontSize: 12 }}>Clear a level: hit its target WPM at 95%+ accuracy</div>
          </div>
          <LevelPath selected={level} unlocked={unlocked} cleared={progress.totals.levelCleared} bestWpm={progress.totals.bestWpm} onSelect={(n) => update({ level: n })} />

          <div style={{ marginTop: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
            <div className="label">05 · Zombie speed</div>
            <div className="muted" style={{ fontSize: 12 }}>
              A zombie reaches you in {(travelTime(level) / getSpeed(settings.speed).mult).toFixed(1)} s
              {settings.ramp && `, then ${Math.round(RAMP.step * 100)}% faster every ${RAMP.every} s`}
            </div>
          </div>
          <div className="chips">
            {SPEEDS.map((sp) => (
              <button key={sp.value} type="button" className={`chip ${settings.speed === sp.value ? 'on' : ''}`} onClick={() => update({ speed: sp.value })} aria-pressed={settings.speed === sp.value}>
                {sp.label}
              </button>
            ))}
            <button type="button" className={`chip ${settings.ramp ? 'on' : ''}`} style={{ marginLeft: 'auto' }} onClick={() => update({ ramp: !settings.ramp })} aria-pressed={settings.ramp}>
              {settings.ramp ? '■' : '□'} Speed up every {RAMP.every}s
            </button>
          </div>
          <div style={{ marginTop: 'auto', paddingTop: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 24 }}>
            <div className="muted" style={{ fontSize: 13, lineHeight: 1.5, maxWidth: 420 }}>
              Professional typists sit around 65–75 WPM. Zombies arrive exactly as fast as someone typing at {L.wpm} WPM can clear them.
            </div>
            <button type="button" className="btn primary big" onClick={() => navigate('/play')}>Deploy ▸</button>
          </div>
        </div>
      </div>
    </div>
  );
}
