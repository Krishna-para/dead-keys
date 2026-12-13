/**
 * Line chart. points = numbers (one per step), target = dashed reference line,
 * marks = x positions (same units as points) to flag, e.g. typos.
 */
export default function WpmChart({ points, target, marks = [], height = 200, width = 700, xLabels = ['', ''], label }) {
  const pad = { l: 40, r: 10, t: 14, b: 22 };
  const max = Math.max(target * 1.3, ...points, 20);
  const top = Math.ceil(max / 10) * 10;
  const n = Math.max(points.length, 2);
  const x = (i) => pad.l + (i / (n - 1)) * (width - pad.l - pad.r);
  const y = (v) => height - pad.b - (v / top) * (height - pad.t - pad.b);
  const ticks = [0, top / 2, top].map(Math.round);
  const line = points.map((v, i) => `${x(i)},${y(v)}`).join(' ');

  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height, display: 'block' }} role="img" aria-label={label}>
      {ticks.map((v) => (
        <g key={v}>
          <line x1={pad.l} x2={width - pad.r} y1={y(v)} y2={y(v)} stroke="var(--line)" />
          <text x={0} y={y(v) + 4} fontFamily="var(--mono)" fontSize="11" fill="var(--muted)">{v}</text>
        </g>
      ))}
      <text x={pad.l} y={height - 4} fontFamily="var(--mono)" fontSize="11" fill="var(--muted)">{xLabels[0]}</text>
      <text x={width - pad.r} y={height - 4} textAnchor="end" fontFamily="var(--mono)" fontSize="11" fill="var(--muted)">{xLabels[1]}</text>
      <line x1={pad.l} x2={width - pad.r} y1={y(target)} y2={y(target)} stroke="var(--text)" strokeOpacity="0.6" strokeDasharray="5 6" />
      {points.length === 1 ? (
        <circle cx={x(0)} cy={y(points[0])} r="4" fill="var(--accent)" />
      ) : (
        <polyline points={line} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" />
      )}
      {marks.map((m, i) => (
        <circle key={i} cx={x(Math.min(n - 1, m))} cy={y(points[Math.min(points.length - 1, Math.round(m))] ?? 0)} r="4" fill="var(--bad)" />
      ))}
    </svg>
  );
}
