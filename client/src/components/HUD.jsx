const WINDOW = 48; // characters shown at once in the bottom readout (fits the 840px bar at 26px)

function Readout({ target, race }) {
  if (!target) {
    return (
      <div className="line idle">Type the first letter of any zombie's text to lock on. Tab drops the target{race ? '.' : ', Esc pauses.'}</div>
    );
  }
  const { text, typed } = target;
  let start = 0;
  if (text.length > WINDOW) start = Math.max(0, Math.min(typed - 18, text.length - WINDOW));
  const end = Math.min(text.length, start + WINDOW);
  const cur = text.charAt(typed);
  return (
    <div className="line">
      {start > 0 && <span className="rest">…</span>}
      <span className="done">{text.slice(start, typed)}</span>
      <span className="cur">{cur === ' ' ? ' ' : cur}</span>
      <span className="rest">{text.slice(typed + 1, end)}</span>
      {end < text.length && <span className="rest">…</span>}
    </div>
  );
}

const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export default function HUD({ hud, level, levelName, targetWpm, weaponName, env, race = false }) {
  if (!hud) return null;
  const horror = env === 'horror';
  return (
    <div className="hud">
      <div className="corner tl" /><div className="corner tr" /><div className="corner bl" /><div className="corner br" />

      <div className="hud-score">
        <div className="lbl">SCORE</div>
        <b>{hud.score.toLocaleString()}</b>
        <div className="combo">COMBO x{hud.mult} · {hud.combo} STREAK</div>
      </div>

      <div className="hud-mid">
        <div className="lvl">{horror ? `Night of the ${levelName}` : `Level ${level} · ${levelName}`}</div>
        <div className="bar">
          <span style={{ width: `${(hud.progress ?? Math.min(1, hud.elapsed / 60)) * 100}%` }} />
        </div>
        <div className="time">
          {hud.timeLeft != null ? `${mmss(hud.timeLeft)} LEFT` : `ENDLESS · ${mmss(hud.elapsed)}`}  ·  {hud.kills} KILLS
          {hud.speed > 1.001 && <span className="accent">  ·  SPEED x{hud.speed.toFixed(2)}</span>}
        </div>
      </div>

      <div className="hud-speed">
        <div>
          <div className="lbl">ACCURACY</div>
          <div className="acc" style={{ color: hud.accuracy < 95 ? 'var(--bad)' : undefined }}>{hud.accuracy}%</div>
        </div>
        <div>
          <div className="lbl">WPM · TARGET {targetWpm}</div>
          <div className={`wpm ${hud.wpm < targetWpm ? 'below' : ''}`}>{hud.intro ? '—' : hud.wpm}</div>
        </div>
      </div>

      <div className="hud-weapon">
        <div className="lbl">WEAPON</div>
        <div className="name">
          {weaponName}
          <span className={`state ${hud.jammed ? 'jam' : ''}`}>● {hud.jammed ? 'JAMMED' : 'READY'}</span>
        </div>
      </div>

      <div className="readout">
        <div className="head">
          <span className="lbl">{hud.target ? (hud.target.brute ? 'SENTENCE' : 'TARGET') : 'NO TARGET'}</span>
          <span className="lbl">{hud.target?.author ? `— ${hud.target.author}` : race ? 'TAB DROP TARGET · NO PAUSE IN RACES' : 'TAB DROP TARGET · ESC PAUSE'}</span>
        </div>
        <Readout target={hud.target} race={race} />
      </div>

      <div className="hud-lives">
        <div className="lbl">{horror ? 'BLOOD' : 'INTEGRITY'} {hud.lives} / {hud.maxLives}</div>
        <div className="cells">
          {Array.from({ length: hud.maxLives }, (_, i) => (
            <span key={i} className={`cell ${i < hud.lives ? '' : 'off'}`} />
          ))}
        </div>
      </div>
    </div>
  );
}
