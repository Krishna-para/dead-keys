/** A small ninja head in the racer's colour (visor and headband), matching the in-game silhouette. */
export default function RacerAvatar({ color, size = 44, dim = false }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" style={{ opacity: dim ? 0.35 : 1, flex: 'none' }}>
      <path d="M8 17 C2 15, 0 20, 4 22 C8 21, 10 19, 12 19" fill={color} opacity="0.85" />
      <circle cx="26" cy="24" r="15" fill="#0b0f14" stroke={color} strokeWidth="1.6" />
      <rect x="16" y="20" width="21" height="5" rx="2.5" fill={color} />
      <path d="M13 29 Q26 34 39 29" fill="none" stroke={color} strokeWidth="1" opacity="0.45" />
    </svg>
  );
}
