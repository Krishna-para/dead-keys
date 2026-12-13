export const CONTENTS = [
  { value: 'words', label: 'Words', desc: 'Single words on every zombie. Best for raw speed.' },
  { value: 'sentences', label: 'Sentences', desc: 'A brute carries a full sentence. Spaces and rhythm.' },
  { value: 'quotes', label: 'Quotes', desc: 'Longer famous lines. Endurance and flow.' },
  { value: 'code', label: 'Code', desc: 'Brackets, operators and symbols for developers.' },
];

export const SESSIONS = [
  { value: '30', label: '30s' },
  { value: '60', label: '60s' },
  { value: '120', label: '120s' },
  { value: 'endless', label: 'Endless' },
];

// How fast zombies walk. "By level" is the level's own pace; the others multiply it.
export const SPEEDS = [
  { value: 'level', label: 'By level', mult: 1 },
  { value: 'normal', label: 'Normal', mult: 1.35 },
  { value: 'fast', label: 'Fast', mult: 1.7 },
  { value: 'insane', label: 'Insane', mult: 2.2 },
];
export const getSpeed = (v) => SPEEDS.find((s) => s.value === v) || SPEEDS[0];

// Speed-up during a run: +8% every 20 seconds, up to +60%.
export const RAMP = { every: 20, step: 0.08, max: 1.6 };

export const TOGGLES = [
  { key: 'punctuation', label: 'Punctuation' },
  { key: 'numbers', label: 'Numbers' },
  { key: 'capitals', label: 'Capitals' },
];

export const ENVIRONMENTS = [
  { value: 'tactical', label: 'Tactical City', tag: 'cyan', thumb: 'linear-gradient(180deg,#16222B,#0A0C0F)', color: '#3FD0E6' },
  { value: 'horror', label: 'Dark Horror', tag: 'blood red', thumb: 'linear-gradient(180deg,#2A1414,#070606)', color: '#E0444B' },
];
