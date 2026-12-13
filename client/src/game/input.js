/**
 * Keyboard handling.
 * The first character you type locks onto the nearest zombie whose text starts with it.
 * After that only that zombie's next character counts; anything else is a typo and jams the weapon.
 */
export function attachInput(game) {
  const onKey = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; // keep browser shortcuts working
    game.ensureAudio();
    if (e.key === 'Escape') {
      e.preventDefault();
      game.togglePause();
      return;
    }
    if (game.status !== 'play') return;
    if (e.key === 'Tab') {
      e.preventDefault();
      game.target = null;
      game.emitHud(true);
      return;
    }
    if (e.key.length !== 1) return; // Shift, arrows, Backspace...
    e.preventDefault();
    handleChar(game, e.key);
  };
  window.addEventListener('keydown', onKey);
  return () => window.removeEventListener('keydown', onKey);
}

export function handleChar(game, ch) {
  if (game.jam > 0 || game.time < 0) return;
  let z = game.target;
  if (z && (z.dead || z.doomed)) z = game.target = null;

  if (!z) {
    if (ch === ' ') return; // a space between targets is fine
    for (const q of game.zombies) {
      if (!q.dead && !q.doomed && q.text[0] === ch && (!z || q.x < z.x)) z = q;
    }
    if (!z) return game.onMiss(null);
    game.target = z;
  }

  const expected = z.text[z.typed];
  if (ch === expected) game.onHit(z, expected);
  else game.onMiss(expected);
}
