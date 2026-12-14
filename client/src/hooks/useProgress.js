import { useMemo } from 'react';
import { useProgressContext } from '../context/ProgressContext.jsx';
import { getLevel, unlockedLevel } from '../data/levels.js';
import { useSettings } from './useSettings.js';

/**
 * Progress from the server (or the local cache) plus level helpers.
 * Every mode has its own level path: `mode` defaults to the mode picked in Setup.
 *   cleared:   highest level cleared in that mode
 *   unlocked:  highest level you may play in that mode
 *   gearLevel: highest level unlocked in any mode (characters and weapons unlock with it)
 */
export function useProgress(modeArg) {
  const ctx = useProgressContext();
  const { settings } = useSettings();
  const mode = modeArg || settings.content;
  const t = ctx.progress.totals;
  return useMemo(() => {
    const cleared = t.levels?.[mode] || 0;
    const unlocked = unlockedLevel(cleared);
    const gearLevel = unlockedLevel(t.levelCleared);
    const levelOf = (m) => t.levels?.[m] || 0;
    return { ...ctx, mode, cleared, unlocked, unlockedInfo: getLevel(unlocked, mode), gearLevel, levelOf };
  }, [ctx, mode, t]);
}
