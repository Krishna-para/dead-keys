import PageHead from '../components/PageHead.jsx';
import SceneBackdrop from '../components/SceneBackdrop.jsx';
import { CHARACTERS, SWATCHES } from '../data/characters.js';
import { WEAPONS } from '../data/weapons.js';
import { getLevel } from '../data/levels.js';
import { useSettings } from '../hooks/useSettings.js';
import { useProgress } from '../hooks/useProgress.js';
import { toast } from '../utils.js';

const locked = (item, unlocked) => unlocked < item.level;
const lockMsg = (name, level) => `${name} unlocks at level ${level} (${getLevel(level).name}).`;

export default function LoadoutPage() {
  const { settings, update } = useSettings();
  const { gearLevel: unlocked } = useProgress(); // gear unlocks with your best level in any mode

  return (
    <div className="page">
      <PageHead title="Loadout" right={`LEVEL ${unlocked} UNLOCKED · ANY MODE`} />
      <div className="loadout">
        <div className="preview">
          <SceneBackdrop variant="preview" width={420} height={560} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <section>
            <div className="label" style={{ marginBottom: 10 }}>Character</div>
            <div className="grid4">
              {CHARACTERS.map((ch) => {
                const lock = locked(ch, unlocked);
                return (
                  <button key={ch.id} type="button" className={`card ${settings.character === ch.id ? 'on' : ''} ${lock ? 'locked' : ''}`}
                    onClick={() => (lock ? toast(lockMsg(ch.name, ch.level)) : update({ character: ch.id }))} aria-pressed={settings.character === ch.id}>
                    <div className="card-title" style={{ fontSize: 16 }}>{ch.name}</div>
                    <div className="card-desc">{ch.desc}</div>
                    {lock && <div className="card-lock">LOCKED · LVL {ch.level}</div>}
                  </button>
                );
              })}
            </div>
          </section>

          <section>
            <div className="label" style={{ marginBottom: 10 }}>Weapon</div>
            <div className="grid3">
              {WEAPONS.map((w) => {
                const lock = locked(w, unlocked);
                return (
                  <button key={w.id} type="button" className={`card ${settings.weapon === w.id ? 'on' : ''} ${lock ? 'locked' : ''}`}
                    onClick={() => (lock ? toast(lockMsg(w.name, w.level)) : update({ weapon: w.id }))} aria-pressed={settings.weapon === w.id}>
                    <div className="card-title" style={{ fontSize: 16 }}>{w.name}</div>
                    <div className="card-desc">{w.desc}</div>
                    {lock && <div className="card-lock">LOCKED · LVL {w.level}</div>}
                  </button>
                );
              })}
            </div>
          </section>

          <section>
            <div className="label" style={{ marginBottom: 10 }}>Gear colour</div>
            <div className="swatches">
              {SWATCHES.map((c) => (
                <button key={c} type="button" aria-label={c === 'auto' ? 'Match the environment' : `Colour ${c}`} title={c === 'auto' ? 'Match the environment' : c}
                  className={`swatch ${settings.color === c ? 'on' : ''}`} onClick={() => update({ color: c })}
                  style={{ background: c === 'auto' ? 'linear-gradient(135deg, #3FD0E6 50%, #E0444B 50%)' : c }} />
              ))}
            </div>
            <p className="muted" style={{ marginTop: 12, fontSize: 13 }}>Colours the headband, visor and weapon trim. The split swatch matches the environment.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
