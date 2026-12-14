// level = level you must have UNLOCKED (in any mode) to use it.
export const CHARACTERS = [
  { id: 'shadow', name: 'Shadow', level: 1, desc: 'Balanced fighter. The best way to learn the game.' },
  { id: 'fire', name: 'Fire', level: 6, desc: 'Incendiary rounds: +50% points for words of 6+ letters.' },
  { id: 'ice', name: 'Ice', level: 12, desc: 'Every kill chills the horde: zombies slow for 1.2 seconds.' },
  { id: 'thunder', name: 'Thunder', level: 18, desc: 'Combo multiplier grows twice as fast. Kills shock nearby zombies.' },
];

export const getCharacter = (id) => CHARACTERS.find((c) => c.id === id) || CHARACTERS[0];

// Colour of the ninja's headband, scarf and visor glow. 'auto' uses the environment's colour.
export const gearColor = (color, environment) => (color && color !== 'auto' ? color : environment === 'horror' ? '#E0444B' : '#3FD0E6');
export const SWATCHES = ['auto', '#3FD0E6', '#E0444B', '#FF8A3D', '#7FE3A5', '#F2D16B', '#B08CFF', '#E6EAF0'];
