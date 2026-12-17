import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../services/api.js';
import { emptyTotals, loadLocalProgress, mergeRun, saveLocalProgress } from '../services/progressStore.js';

const ProgressContext = createContext(null);

export function ProgressProvider({ children }) {
  const [progress, setProgressState] = useState(loadLocalProgress);
  const [online, setOnline] = useState(true);
  const ref = useRef(progress);

  const setProgress = useCallback((p) => {
    const { cleared, ...clean } = p; // "cleared" belongs to one run, not to the saved progress
    ref.current = clean;
    setProgressState(clean);
    saveLocalProgress(clean);
  }, []);

  /** Loads progress from the server again (after signing in or out). */
  const reload = useCallback(
    () =>
      api
        .getProgress()
        .then((p) => {
          setProgress(p);
          setOnline(true);
        })
        .catch(() => setOnline(false)),
    [setProgress],
  );
  useEffect(() => {
    reload();
  }, [reload]);

  /** Saves a finished run and returns { cleared, progress }. Works offline too. */
  const submitRun = useCallback(
    async (run) => {
      const payload = {
        mode: run.mode, session: run.session, level: run.level, completed: run.completed, score: run.score,
        wpm: run.wpm, accuracy: run.accuracy, maxCombo: run.maxCombo, kills: run.kills, duration: run.duration,
        correct: run.correct, wrong: run.wrong, keys: run.keys,
      };
      try {
        const { newBadges = [], ...p } = await api.postRun(payload);
        setProgress(p);
        setOnline(true);
        return { cleared: p.cleared, progress: p, newBadges };
      } catch {
        setOnline(false);
        const p = mergeRun(ref.current, payload);
        setProgress(p);
        return { cleared: p.cleared, progress: p };
      }
    },
    [setProgress],
  );

  const resetProgress = useCallback(async () => {
    try {
      setProgress(await api.resetProgress());
    } catch {
      setProgress({ ...ref.current, totals: emptyTotals(), keys: {}, history: [] });
    }
  }, [setProgress]);

  const rename = useCallback(
    async (name) => {
      setProgress(await api.setName(name)); // throws a readable message if the name is rejected
    },
    [setProgress],
  );

  const value = useMemo(
    () => ({ progress, online, submitRun, resetProgress, rename, reload, setProgress }),
    [progress, online, submitRun, resetProgress, rename, reload, setProgress],
  );
  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export const useProgressContext = () => useContext(ProgressContext);
