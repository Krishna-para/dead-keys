import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const KEY = 'tn.settings.v2';

export const DEFAULT_SETTINGS = {
  content: 'words',
  options: { punctuation: false, numbers: false, capitals: false },
  session: '60',
  speed: 'level', // see SPEEDS in data/options.js
  ramp: false, // zombies speed up every 20 seconds
  levels: {}, // the level picked in each mode; a mode not in here opens at your current level
  environment: 'tactical',
  character: 'shadow',
  color: 'auto',
  weapon: 'smg',
  sound: true,
  sfxVolume: 0.8,
  ambienceVolume: 0.5,
  // online: everything on by default, each can be turned off in Settings
  showOnline: true, // appear in the "Online now" list (you are still counted)
  allowChallenges: true, // other players can challenge you to a race
  showInFeed: true, // your level clears and personal bests appear in the activity feed
};

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) || {};
    const { level: _oldLevel, ...rest } = saved; // the old single level belonged to the 10-level path
    return {
      ...DEFAULT_SETTINGS,
      ...rest,
      options: { ...DEFAULT_SETTINGS.options, ...saved.options },
      levels: { ...DEFAULT_SETTINGS.levels, ...saved.levels },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

const SettingsContext = createContext(null);

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(load);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {
      /* ignore */
    }
    document.documentElement.dataset.theme = settings.environment; // switches every colour and font
  }, [settings]);

  const update = useCallback((patch) => setSettings((s) => ({ ...s, ...patch })), []);
  const value = useMemo(() => ({ settings, update }), [settings, update]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export const useSettingsContext = () => useContext(SettingsContext);
