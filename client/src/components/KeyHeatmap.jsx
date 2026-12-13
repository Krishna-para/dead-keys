const ROWS = ['1234567890', 'qwertyuiop', 'asdfghjkl;', 'zxcvbnm,./'];
const INDENT = [0, 20, 32, 52];

/** Keyboard coloured by error rate. keys = { a: { a: attempts, e: errors } } */
export default function KeyHeatmap({ keys, showNumbers = false }) {
  const rate = (ch) => {
    let a = 0;
    let e = 0;
    for (const k of [ch, ch.toUpperCase()]) {
      if (keys[k]) {
        a += keys[k].a;
        e += keys[k].e;
      }
    }
    return a >= 3 ? e / a : 0;
  };
  const color = (r) => {
    if (r >= 0.15) return 'var(--bad)';
    if (r >= 0.08) return 'color-mix(in srgb, var(--bad) 60%, transparent)';
    if (r >= 0.03) return 'color-mix(in srgb, var(--bad) 30%, transparent)';
    return 'transparent';
  };
  const rows = showNumbers ? ROWS : ROWS.slice(1);
  const indent = showNumbers ? INDENT : INDENT.slice(1);
  return (
    <div className="kb" role="img" aria-label="Keyboard showing which keys you mistype most">
      {rows.map((row, i) => (
        <div className="kb-row" key={row} style={{ paddingLeft: indent[i] }}>
          {row.split('').map((ch) => {
            const r = rate(ch);
            return (
              <span key={ch} className="key" style={{ background: color(r), color: r >= 0.08 ? '#fff' : undefined }} title={`${ch}: ${Math.round(r * 100)}% errors`}>
                {ch.toUpperCase()}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}
