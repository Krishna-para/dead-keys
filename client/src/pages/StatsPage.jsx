import PageHead from '../components/PageHead.jsx';
import WpmChart from '../components/WpmChart.jsx';
import KeyHeatmap from '../components/KeyHeatmap.jsx';
import LevelPath from '../components/LevelPath.jsx';
import { useState } from 'react';
import { MAX_LEVEL, getLevel } from '../data/levels.js';
import { CONTENTS } from '../data/options.js';
import { showKey, weakestKeys } from '../game/keyStats.js';
import { useProgress } from '../hooks/useProgress.js';
import { useSettings } from '../hooks/useSettings.js';

export default function StatsPage() {
  const { settings, update } = useSettings();
  const [pathMode, setPathMode] = useState(settings.content);
  const { progress, unlocked, cleared, resetProgress } = useProgress(pathMode);
  const t = progress.totals;
  const weak = weakestKeys(progress.keys, 4);
  const hist = progress.history;
  const target = getLevel(unlocked, pathMode).wpm;
  const short = { words: 'W', sentences: 'S', quotes: 'Q', code: 'C' };
  const tiles = [
    ['Runs', t.runs],
    ['Best WPM', Math.round(t.bestWpm)],
    ['Best accuracy', t.bestAccuracy ? `${Math.round(t.bestAccuracy)}%` : '—'],
    ['Levels · W S Q C', CONTENTS.map((c) => `${short[c.value]}${t.levels?.[c.value] || 0}`).join(' ')],
    ['Total kills', t.kills.toLocaleString()],
    ['Time typing', `${Math.round((t.seconds || 0) / 60)} min`],
  ];

  const reset = async () => {
    if (window.confirm('Delete all your runs, key statistics and level progress? This cannot be undone.')) await resetProgress();
  };

  return (
    <div className="page">
      <PageHead title="Stats" right={`${hist.length} RECENT RUNS`} />
      <div style={{ marginTop: 20, display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 10 }}>
        {tiles.map(([label, value]) => (
          <div className="tile" key={label}><div className="label">{label}</div><b>{value}</b></div>
        ))}
      </div>
      <div style={{ marginTop: 16, display: 'grid', gridTemplateColumns: '1fr 500px', gap: 20, flex: 1, minHeight: 0 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="panel">
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="label">WPM · last {hist.length} runs</span>
              <span className="legend-line"><span className="accent">━ WPM</span><span>┅ CURRENT TARGET {target}</span></span>
            </div>
            <div style={{ marginTop: 8 }}>
              {hist.length ? (
                <WpmChart points={hist.map((h) => Math.round(h.wpm))} target={target} height={170} xLabels={['older', 'latest']} label="Words per minute of your recent runs" />
              ) : (
                <div className="muted" style={{ height: 170, display: 'grid', placeItems: 'center' }}>Play a run to see your progress here.</div>
              )}
            </div>
          </div>
          <div className="panel" style={{ display: 'flex', gap: 24, alignItems: 'center' }}>
            <KeyHeatmap keys={progress.keys} />
            <div style={{ flex: 1 }}>
              <div className="label">Focus keys</div>
              <div className="mono" style={{ marginTop: 8, fontSize: 22 }}>
                {weak.length ? weak.map((k) => showKey(k.key).toUpperCase()).join('  ') : '—'}
              </div>
              <p className="muted" style={{ marginTop: 8, fontSize: 13, lineHeight: 1.5 }}>
                {weak.length ? 'These keys appear more often in your runs until they improve.' : 'Not enough data yet.'}
              </p>
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <div className="label">Level path · {cleared} / {MAX_LEVEL}</div>
            <div className="chips">
              {CONTENTS.map((c) => (
                <button key={c.value} type="button" className={`chip ${pathMode === c.value ? 'on' : ''}`} style={{ padding: '4px 10px', fontSize: 12 }}
                  onClick={() => setPathMode(c.value)} aria-pressed={pathMode === c.value}>
                  {c.label}
                </button>
              ))}
            </div>
          </div>
          <LevelPath mode={pathMode} selected={0} unlocked={unlocked} cleared={cleared} bestWpm={t.bestWpmByMode?.[pathMode] || 0}
            onSelect={(n) => update({ content: pathMode, levels: { ...settings.levels, [pathMode]: n } })} compact />
          <div style={{ marginTop: 'auto', paddingTop: 12, textAlign: 'right' }}>
            <button type="button" className="btn danger" onClick={reset}>Reset data</button>
          </div>
        </div>
      </div>
    </div>
  );
}
