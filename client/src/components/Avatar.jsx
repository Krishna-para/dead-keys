import { useState } from 'react';
import { NINJA_COLORS } from '../../../shared/badges.js';

/** A ninja head in the player's colour: the default picture. */
export function NinjaFace({ color = 'cyan', size = 40 }) {
  const c = NINJA_COLORS[color] || NINJA_COLORS.cyan;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="ninja-face">
      <rect width="64" height="64" fill="#0d141b" />
      <path d="M44 26 C54 22 60 26 64 22 L64 30 C58 32 52 30 46 32 Z" fill={c} opacity="0.85" />
      <circle cx="30" cy="36" r="19" fill="#06090d" stroke={c} strokeWidth="2" />
      <rect x="18" y="31" width="24" height="5" rx="2.5" fill={c} />
      <path d="M12 58 C16 50 44 50 48 58 L48 64 L12 64 Z" fill="#06090d" stroke={c} strokeWidth="2" />
    </svg>
  );
}

/**
 * A player's picture: their ninja colour, their Google photo (only if they chose it) or an uploaded picture.
 * Falls back to the ninja if the photo can't load.
 */
export default function Avatar({ avatar, size = 40, name = '', className = '' }) {
  const [broken, setBroken] = useState(false);
  const a = avatar || { kind: 'ninja', color: 'cyan' };
  const photo = (a.kind === 'google' || a.kind === 'upload') && a.url && !broken;
  return (
    <span className={`avatar ${className}`} style={{ width: size, height: size, '--ring': NINJA_COLORS[a.color] || NINJA_COLORS.cyan }} title={name || undefined}>
      {photo ? (
        <img src={a.url} alt="" width={size} height={size} referrerPolicy="no-referrer" loading="lazy" onError={() => setBroken(true)} />
      ) : (
        <NinjaFace color={a.color} size={size} />
      )}
    </span>
  );
}
