export const WEAPONS = [
  { id: 'smg', name: 'SMG · 9mm', level: 1, desc: 'Fast tracer rounds, shell casings, hard hits.' },
  { id: 'shuriken', name: 'Shuriken', level: 4, desc: 'Silent spinning steel. Whooshes instead of bangs.' },
  { id: 'kunai', name: 'Kunai', level: 9, desc: 'Thrown blades that pin zombies back.' },
];
export const getWeapon = (id) => WEAPONS.find((w) => w.id === id) || WEAPONS[0];
