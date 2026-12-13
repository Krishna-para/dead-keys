import { tactical } from './tactical.js';
import { horror } from './horror.js';

export const THEMES = { tactical, horror };
export const getTheme = (id) => THEMES[id] || tactical;
