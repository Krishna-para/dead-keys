import { useEffect, useRef, useState } from 'react';
import { Game } from '../game/engine.js';

/**
 * Connects the plain-JS engine to React. A new Game starts whenever `runId` changes.
 * `getConfig` is read once per run, so a run always uses the settings it started with.
 */
export function useGameLoop({ canvasRef, runId, getConfig, onGameOver }) {
  const [hud, setHud] = useState(null);
  const [banner, setBanner] = useState(null);
  const [paused, setPaused] = useState(false);
  const gameRef = useRef(null);
  const latest = useRef({ getConfig, onGameOver });
  latest.current = { getConfig, onGameOver };

  useEffect(() => {
    setHud(null);
    setPaused(false);
    const canvas = canvasRef.current;
    const shown = canvas.getBoundingClientRect().width || 1440; // includes the stage scale
    const pixelRatio = Math.min(2, Math.max(1, (shown / 1440) * (window.devicePixelRatio || 1)));
    const game = new Game(canvas, { ...latest.current.getConfig(), pixelRatio }, {
      onHud: setHud,
      onBanner: (b) => setBanner({ ...b, id: performance.now() }),
      onPause: setPaused,
      onGameOver: (result) => latest.current.onGameOver(result),
    });
    gameRef.current = game;
    game.start();
    if (import.meta.env.DEV) window.__ninja = game; // handy for debugging in the browser console
    return () => game.destroy();
  }, [canvasRef, runId]);

  return {
    hud,
    banner,
    paused,
    resume: () => gameRef.current?.resume(),
    pause: () => gameRef.current?.pause(),
    game: gameRef,
  };
}
