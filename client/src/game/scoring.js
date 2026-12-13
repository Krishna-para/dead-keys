export function multiplier(combo, characterId) {
  const step = characterId === 'thunder' ? 5 : 10; // Thunder builds combos twice as fast
  return Math.min(1 + Math.floor(combo / step) * 0.5, 5);
}

export const letterPoints = (combo, characterId) => Math.round(10 * multiplier(combo, characterId));

export function killPoints(z, combo, characterId) {
  let pts = z.text.length * 10 * multiplier(combo, characterId);
  if (characterId === 'fire' && z.text.length >= 6) pts *= 1.5;
  if (z.type === 'tank') pts *= 1.3;
  if (z.type === 'brute') pts *= 2;
  return Math.round(pts);
}
