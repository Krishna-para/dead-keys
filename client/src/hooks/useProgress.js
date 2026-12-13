import { useMemo } from 'react';
import { useProgressContext } from '../context/ProgressContext.jsx';
import { getLevel, unlockedLevel } from '../data/levels.js';

/** Progress from the server (or the local cache) plus level helpers. */
export function useProgress() {
  const ctx = useProgressContext();
  const unlocked = unlockedLevel(ctx.progress.totals.levelCleared);
  return useMemo(() => ({ ...ctx, unlocked, unlockedInfo: getLevel(unlocked) }), [ctx, unlocked]);
}
