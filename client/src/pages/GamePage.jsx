import { useCallback, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Banner from '../components/Banner.jsx';
import HUD from '../components/HUD.jsx';
import DebriefPage from './DebriefPage.jsx';
import { MAX_LEVEL, getLevel } from '../data/levels.js';
import { getWeapon } from '../data/weapons.js';
import { gearColor } from '../data/characters.js';
import { getSpeed } from '../data/options.js';
import { useGameLoop } from '../hooks/useGameLoop.js';
import { useProgress } from '../hooks/useProgress.js';
import { useSettings } from '../hooks/useSettings.js';
import { useLiveActivity } from '../context/LiveContext.jsx';

export default function GamePage() {
  const navigate = useNavigate();
  const { settings, update } = useSettings();
  const mode = settings.content;
  const { progress, unlocked, submitRun } = useProgress(mode);
  const canvasRef = useRef(null);
  const [runId, setRunId] = useState(0);
  const [result, setResult] = useState(null);
  const [save, setSave] = useState({ saving: false, cleared: false });

  const level = Math.min(settings.levels?.[mode] || unlocked, unlocked);
  const L = getLevel(level, mode);
  useLiveActivity({ state: 'solo', mode, level }); // shows as "Playing solo" in the online list

  // the engine reads a snapshot of these when a run starts
  const latest = useRef({});
  latest.current = { settings, progress, level };

  const getConfig = useCallback(() => {
    const { settings: s, progress: p, level: lv } = latest.current;
    const info = getLevel(lv, s.content);
    return {
      content: s.content, options: s.options, session: s.session,
      speed: s.speed, speedMult: getSpeed(s.speed).mult, ramp: s.ramp,
      level: lv, targetWpm: info.wpm, levelName: info.name,
      environment: s.environment, character: s.character, weapon: s.weapon, color: gearColor(s.color, s.environment),
      sound: s.sound, sfxVolume: s.sfxVolume, ambienceVolume: s.ambienceVolume,
      keys: p.keys,
    };
  }, []);

  const onGameOver = useCallback(
    async (res) => {
      if (res.quit) return;
      setResult(res);
      setSave({ saving: true, cleared: false });
      const { cleared, newBadges = [] } = await submitRun(res);
      setSave({ saving: false, cleared, newBadges });
    },
    [submitRun],
  );

  const { hud, banner, paused, resume } = useGameLoop({ canvasRef, runId, getConfig, onGameOver });

  const again = () => {
    setResult(null);
    setRunId((n) => n + 1);
  };
  const nextLevel = () => {
    update({ levels: { ...settings.levels, [mode]: Math.min(MAX_LEVEL, level + 1) } });
    setResult(null);
    setRunId((n) => n + 1);
  };

  return (
    <>
      <canvas ref={canvasRef} className="game-canvas" />
      {!result && (
        <HUD hud={hud} level={level} levelName={L.name} targetWpm={L.wpm} weaponName={getWeapon(settings.weapon).name} env={settings.environment} />
      )}
      {!result && <Banner banner={banner} />}

      {paused && !result && (
        <div className="overlay">
          <div className="box">
            <h2>PAUSED</h2>
            <div className="stack">
              <button type="button" className="btn primary" onClick={resume} autoFocus>Resume</button>
              <button type="button" className="btn" onClick={again}>Restart</button>
              <button type="button" className="btn" onClick={() => navigate('/setup')}>Change setup</button>
              <button type="button" className="btn" onClick={() => navigate('/')}>Quit to menu</button>
            </div>
          </div>
        </div>
      )}

      {result && (
        <DebriefPage result={result} saving={save.saving} cleared={save.cleared} newBadges={save.newBadges} onAgain={again} onNext={nextLevel}
          onSetup={() => navigate('/setup')} onMenu={() => navigate('/')} />
      )}
    </>
  );
}
