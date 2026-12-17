import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import PageHead from '../components/PageHead.jsx';
import HUD from '../components/HUD.jsx';
import Banner from '../components/Banner.jsx';
import RaceTrack from '../components/RaceTrack.jsx';
import RacerAvatar from '../components/RacerAvatar.jsx';
import { racerColor } from '../data/raceColors.js';
import { CONTENTS } from '../data/options.js';
import { LEVELS_PER_RANK, MAX_LEVEL, RANKS, getLevel } from '../data/levels.js';
import { getWeapon } from '../data/weapons.js';
import { gearColor } from '../data/characters.js';
import { useGameLoop } from '../hooks/useGameLoop.js';
import { useProgress } from '../hooks/useProgress.js';
import { useRace } from '../hooks/useRace.js';
import { useSettings } from '../hooks/useSettings.js';
import { inviteLink, setRaceName } from '../services/race.js';
import { useLive, useLiveActivity } from '../context/LiveContext.jsx';
import {
  DEFAULT_RACE_SETTINGS, DURATIONS, MAX_PLAYERS, MIN_ACCURACY, MIN_PLAYERS, RACE_CHARACTER, RACE_WEAPON,
} from '../../../shared/race.js';

const LENGTH_LABEL = { 60: '1 min', 120: '2 min', 240: '4 min' };
const GAME_INTRO_S = 2.2; // the game's "get ready" intro before the first zombie (INTRO in game/engine.js)
const modeLabel = (m) => CONTENTS.find((c) => c.value === m)?.label || m;

export default function RacePage() {
  const { code: codeInUrl } = useParams();
  const navigate = useNavigate();
  const { name, setName, signedIn } = useLive();
  const race = useRace(name);
  const { status, room, results } = race;
  const [started, setStarted] = useState(false); // countdown over, game running
  const tried = useRef(null);

  // opening an invite link joins that room
  useEffect(() => {
    if (status !== 'online' || room || !codeInUrl || tried.current === codeInUrl) return;
    tried.current = codeInUrl;
    race.join(codeInUrl).then((res) => !res.ok && race.setNotice(res.error));
  }, [status, room, codeInUrl, race]);

  // keep the room code in the address bar, so a reload rejoins and the link can be copied from there
  useEffect(() => {
    if (room && codeInUrl !== room.code) navigate(`/race/${room.code}`, { replace: true });
  }, [room, codeInUrl, navigate]);

  useEffect(() => setStarted(false), [race.race?.raceId]);

  // what the online list shows for you: racing, waiting in a lobby, or nothing special (the race hub counts as the menu)
  const rs = race.race?.settings;
  useLiveActivity(rs ? { state: 'race', mode: rs.content, level: rs.level } : room ? { state: 'lobby' } : null);

  if (race.race && started) return <RaceGame race={race} />;

  return (
    <div className="page">
      <PageHead title="Race a friend" right={room ? `ROOM ${room.code}` : status === 'online' ? 'ONLINE' : status === 'offline' ? 'OFFLINE' : 'CONNECTING…'} />
      {status === 'offline' && <div className="race-warn">Can't reach the race server. Retrying…</div>}
      {race.notice && <div className="race-warn">{race.notice}</div>}
      {room ? (
        <Lobby race={race} onLeave={() => { race.leave(); navigate('/race', { replace: true }); }} />
      ) : (
        <Entry race={race} name={name} setName={setName} signedIn={signedIn} codeInUrl={codeInUrl} />
      )}
      {race.race && !started && (
        <Countdown startsAt={race.race.startsAt} onDone={() => setStarted(true)} settings={race.race.settings} players={room?.players || []} myId={race.myId} />
      )}
      {results && !race.race && <Results race={race} results={results} />}
    </div>
  );
}

// ---------- before joining a room: the race hub ----------
function Entry({ race, name, setName, signedIn, codeInUrl }) {
  const { unlocked, mode } = useProgress();
  const [code, setCode] = useState(codeInUrl || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [open, setOpen] = useState(null);
  const online = race.status === 'online';
  const { listRooms } = race;

  // the open (public) races, refreshed every few seconds
  useEffect(() => {
    if (!online) return undefined;
    let alive = true;
    const load = async () => {
      const res = await listRooms();
      if (alive && res.ok) setOpen(res.rooms);
    };
    load();
    const t = setInterval(load, 4000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [online, listRooms]);

  const saveName = (v) => {
    setName(v);
    setRaceName(v.trim());
  };
  const run = async (what, fn) => {
    setBusy(what);
    setError('');
    const res = await fn();
    setBusy('');
    if (!res.ok) setError(res.error);
  };
  const can = online && !busy && name.trim();

  return (
    <div className="race-hub">
      {signedIn ? (
        <div className="hub-name">
          <span className="label">Racing as</span>
          <b className="hub-callsign">{name}</b>
          <span className="muted" style={{ fontSize: 13 }}>your callsign · race wins count on the leaderboard</span>
        </div>
      ) : (
        <label className="hub-name">
          <span className="label">Racing as</span>
          <input className="input" value={name} maxLength={20} aria-label="Your name in races" onChange={(e) => saveName(e.target.value)} />
          <Link to="/signin" state={{ from: '/race' }} className="link">Sign in to count your race wins →</Link>
        </label>
      )}

      <div className="hub-choices">
        <section className="rl-card hub-choice">
          <div className="hub-title">Quick match</div>
          <p className="muted">Race anyone who's online. We put you in an open race near your level ({modeLabel(mode)}, level {unlocked}), or open a new one.</p>
          <button type="button" className="btn primary big" disabled={!can} onClick={() => run('quick', () => race.quick(mode, unlocked))}>
            {busy === 'quick' ? 'Finding a race…' : 'Quick match'}
          </button>
        </section>

        <section className="rl-card hub-choice">
          <div className="hub-title">Play with friends</div>
          <p className="muted">Create a room and send your friends the link, or type the code a friend sent you. Up to {MAX_PLAYERS} racers.</p>
          <div className="hub-row">
            <button type="button" className="btn big" disabled={!can} onClick={() => run('create', () => race.create(DEFAULT_RACE_SETTINGS))}>Create room</button>
            <form className="field" onSubmit={(e) => { e.preventDefault(); run('join', () => race.join(code)); }}>
              <input className="input race-code-input" value={code} maxLength={6} placeholder="CODE" aria-label="Room code"
                onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} />
              <button type="submit" className="btn big" disabled={!can || code.length !== 6}>Join</button>
            </form>
          </div>
        </section>
      </div>
      {error && <div className="race-warn" role="alert">{error}</div>}

      <section className="rl-card open-card">
        <div className="rl-head">
          <span className="label">Open races{open?.length ? ` · ${open.length}` : ''}</span>
          <Link to="/online" className="link">Race someone in particular? See who's online →</Link>
        </div>
        {!open || open.length === 0 ? (
          <p className="muted open-empty">{open ? 'No open races right now. Press Quick match and others can join you.' : 'Loading…'}</p>
        ) : (
          <ul className="open-list">
            {open.map((r) => (
              <li key={r.code} className="open-row">
                <div className="open-text">
                  <div className="open-host">{r.host}'s race</div>
                  <div className="open-meta">{modeLabel(r.settings.content)} · level {r.settings.level} · {LENGTH_LABEL[r.settings.duration]}</div>
                </div>
                <span className="open-seats">{r.players} / {MAX_PLAYERS}</span>
                <button type="button" className="btn mini" disabled={!can} onClick={() => run('join', () => race.join(r.code))}>Join</button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

// ---------- the room ----------
const MODE_HINT = { words: 'Single words', sentences: 'Full sentences', quotes: 'Famous lines', code: 'Symbols & syntax' };

function Lobby({ race, onLeave }) {
  const { room, myId } = race;
  const isHost = room.hostId === myId;
  const s = room.settings;
  const L = getLevel(s.level, s.content);
  const connected = room.players.filter((p) => p.connected).length;
  const running = room.state !== 'lobby';
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const link = inviteLink(room.code);
  const rank = Math.floor((s.level - 1) / LEVELS_PER_RANK);

  const set = (patch) => isHost && !running && race.changeSettings({ ...s, ...patch });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setError('Copy failed. Select the link and copy it yourself.');
    }
  };
  const message = `Race me in Dead Keys! ${modeLabel(s.content)}, level ${s.level}, ${LENGTH_LABEL[s.duration]}: ${link}`;
  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Dead Keys race', text: message });
      } catch {
        /* closed the share sheet */
      }
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
    }
  };
  const start = async () => {
    setError('');
    const res = await race.start();
    if (!res.ok) setError(res.error);
  };

  const slots = Array.from({ length: MAX_PLAYERS }, (_, i) => room.players[i] || null);

  return (
    <div className="race-lobby">
      <div className="race-col">
        <section className="rl-card rl-invite">
          <div className="rl-head">
            <span className="label">Room code</span>
            <span className="rl-online"><i /> {connected} online</span>
          </div>
          <div className="code-boxes" aria-label={`Room code ${room.code.split('').join(' ')}`}>
            {room.code.split('').map((c, i) => <span key={i}>{c}</span>)}
          </div>
          <div className="race-link mono">{link}</div>
          <div className="rl-actions">
            <button type="button" className="btn" onClick={copy}>{copied ? 'Link copied ✓' : 'Copy invite link'}</button>
            <button type="button" className="btn" onClick={share}>Share</button>
          </div>
          <div className="rl-head" style={{ marginTop: 14, marginBottom: 0 }}>
            <span className="muted" style={{ fontSize: 13 }}>
              {room.public ? 'Public: anyone can find this room in Open races.' : 'Private: only people with the code or link can join.'}
            </span>
            {isHost && !running ? (
              <div className="vis-chips" role="group" aria-label="Who can join">
                <button type="button" className={`chip ${room.public ? 'on' : ''}`} aria-pressed={room.public} onClick={() => race.setPublic(true)}>Public</button>
                <button type="button" className={`chip ${!room.public ? 'on' : ''}`} aria-pressed={!room.public} onClick={() => race.setPublic(false)}>Private</button>
              </div>
            ) : (
              <span className="label">{room.public ? 'Public' : 'Private'}</span>
            )}
          </div>
        </section>

        <section className="rl-card">
          <div className="rl-head">
            <span className="label">Racers</span>
            <span className="label">{room.players.length} / {MAX_PLAYERS}</span>
          </div>
          <div className="racer-grid">
            {slots.map((p, i) =>
              p ? (
                <div key={p.id} className={`racer-card ${p.id === myId ? 'you' : ''} ${p.connected ? '' : 'off'}`} style={{ '--c': racerColor(p.slot) }}>
                  <RacerAvatar color={racerColor(p.slot)} dim={!p.connected} />
                  <div className="rc-text">
                    <div className="rc-name">{p.name}</div>
                    <div className="rc-tags">
                      {p.id === room.hostId && <span>HOST</span>}
                      {p.id === myId && <span>YOU</span>}
                      {!p.connected ? <span className="off">OFFLINE</span> : running && p.racing
                        ? <span>{p.finished ? 'FINISHED' : p.gaveUp ? 'LEFT' : 'RACING'}</span>
                        : <span className="ready">READY</span>}
                    </div>
                  </div>
                </div>
              ) : (
                <button key={`empty${i}`} type="button" className="racer-card empty" onClick={copy}>
                  <span className="plus">+</span>
                  <span>Invite a friend</span>
                </button>
              ),
            )}
          </div>
        </section>

        <button type="button" className="btn danger rl-leave" onClick={onLeave}>Leave room</button>
      </div>

      <div className="race-col">
        <section className="rl-card">
          <div className="rl-head">
            <span className="label">Race settings</span>
            {!isHost && <span className="label">set by the host</span>}
          </div>

          <div className="rl-sub">Mode</div>
          <div className="mode-tiles">
            {CONTENTS.map((c) => (
              <button key={c.value} type="button" className={`mode-tile ${s.content === c.value ? 'on' : ''}`} disabled={!isHost || running}
                onClick={() => set({ content: c.value })} aria-pressed={s.content === c.value}>
                <b>{c.label}</b>
                <span>{MODE_HINT[c.value]}</span>
              </button>
            ))}
          </div>

          <div className="rl-sub rl-level-head">
            <span>Level</span>
            <span className="rl-rank">{RANKS[rank]} · levels {rank * LEVELS_PER_RANK + 1}–{(rank + 1) * LEVELS_PER_RANK}</span>
          </div>
          <div className="race-levels">
            {Array.from({ length: MAX_LEVEL }, (_, i) => i + 1).map((n) => (
              <button key={n} type="button" className={`lv ${s.level === n ? 'on' : ''} ${Math.floor((n - 1) / LEVELS_PER_RANK) === rank ? 'rank' : ''}`}
                disabled={!isHost || running} onClick={() => set({ level: n })} aria-pressed={s.level === n}
                title={`${getLevel(n, s.content).name} · ${getLevel(n, s.content).wpm} WPM`}>
                {n}
              </button>
            ))}
          </div>

          <div className="rl-sub">Length</div>
          <div className="seg">
            {DURATIONS.map((d) => (
              <button key={d} type="button" className={s.duration === d ? 'on' : ''} disabled={!isHost || running}
                onClick={() => set({ duration: d })} aria-pressed={s.duration === d}>
                {LENGTH_LABEL[d]}
              </button>
            ))}
          </div>
        </section>

        <section className="rl-summary">
          <div><span className="label">Mode</span><b>{modeLabel(s.content)}</b></div>
          <div><span className="label">Level {s.level}</span><b>{L.name}</b></div>
          <div><span className="label">Target</span><b className="accent">{L.wpm} WPM</b></div>
          <div><span className="label">Length</span><b>{LENGTH_LABEL[s.duration]}</b></div>
        </section>

        <div className="race-start">
          <div className="rl-rules">
            Everyone races as {cap(RACE_CHARACTER)} with the {getWeapon(RACE_WEAPON).name}, against the same zombies.
            Finish the race, keep {MIN_ACCURACY}%+ accuracy, and the highest WPM wins.
          </div>
          {room.lastResults && !running && (
            <button type="button" className="btn" onClick={() => race.showResults(room.lastResults)}>Last results</button>
          )}
          {running ? (
            <span className="muted">Race in progress…</span>
          ) : isHost ? (
            <button type="button" className="btn primary big" disabled={connected < MIN_PLAYERS} onClick={start}
              title={connected < MIN_PLAYERS ? 'Waiting for at least one friend to join' : undefined}>
              {connected < MIN_PLAYERS ? 'Waiting for players' : 'Start race ▸'}
            </button>
          ) : (
            <span className="rl-wait"><i /> Waiting for the host to start</span>
          )}
        </div>
        {error && <div className="race-warn" role="alert">{error}</div>}
      </div>
    </div>
  );
}

const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);

// ---------- 3, 2, 1 (versus screen) ----------
function Countdown({ startsAt, onDone, settings, players, myId }) {
  const [left, setLeft] = useState(() => Math.max(0, startsAt - performance.now()));
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    let raf;
    const tick = () => {
      const ms = startsAt - performance.now();
      setLeft(Math.max(0, ms));
      if (ms <= 0) done.current();
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [startsAt]);
  const L = getLevel(settings.level, settings.content);
  const n = Math.ceil(left / 1000);
  const racers = players.filter((p) => p.racing || p.connected);
  return (
    <div className="overlay solid race-vs" role="alert" aria-live="assertive">
      <div className="vs-top label">{modeLabel(settings.content)} · Level {settings.level} {L.name} · {L.wpm} WPM · {LENGTH_LABEL[settings.duration]}</div>
      <div className="vs-row">
        {racers.map((p, i) => (
          <div key={p.id} className="vs-wrap">
            {i > 0 && <span className="vs">VS</span>}
            <div className={`vs-card ${p.id === myId ? 'you' : ''}`} style={{ '--c': racerColor(p.slot) }}>
              <RacerAvatar color={racerColor(p.slot)} size={72} />
              <div className="vs-name">{p.name}</div>
              <div className="vs-you" style={{ visibility: p.id === myId ? 'visible' : 'hidden' }}>YOU</div>
            </div>
          </div>
        ))}
      </div>
      <div key={n} className="vs-num">{n || 'GO'}</div>
      <div className="muted">Hands on the keys</div>
    </div>
  );
}

// ---------- the race itself ----------
function RaceGame({ race }) {
  const { settings: user } = useSettings();
  const r = race.race;
  const s = r.settings;
  const L = getLevel(s.level, s.content);
  const canvasRef = useRef(null);
  const [mine, setMine] = useState(null);
  const sentAt = useRef(0);
  const lastHud = useRef(null);

  const getConfig = useCallback(() => ({
    content: s.content, options: {}, session: String(s.duration), speed: 'normal', speedMult: 1, ramp: false,
    level: s.level, targetWpm: L.wpm, levelName: L.name,
    environment: user.environment, character: RACE_CHARACTER, weapon: RACE_WEAPON, color: gearColor(user.color, user.environment),
    sound: user.sound, sfxVolume: user.sfxVolume, ambienceVolume: user.ambienceVolume,
    keys: {}, seed: r.seed, race: true,
  }), [r.seed]); // eslint-disable-line react-hooks/exhaustive-deps

  const onGameOver = useCallback((res) => {
    const stats = {
      raceId: r.raceId, wpm: res.wpm, accuracy: res.accuracy, kills: res.kills, lives: res.livesLeft, score: res.score,
      duration: res.duration, chars: lastHud.current?.chars ?? 0,
    };
    setMine(stats);
    race.finish(stats);
  }, [r.raceId, race]);

  const { hud, banner, game } = useGameLoop({ canvasRef, runId: r.raceId, getConfig, onGameOver });
  if (hud) lastHud.current = hud;

  // A race ends on the real clock for everyone. The game's own clock runs on animation frames, which the browser
  // slows down or stops in a background tab; this timer still fires there, so every result arrives on time.
  useEffect(() => {
    const endAt = performance.now() + (GAME_INTRO_S + s.duration) * 1000 + 400;
    const id = setInterval(() => {
      const g = game.current;
      if (performance.now() >= endAt && g && (g.status === 'play' || g.status === 'pause')) g.finish(true);
    }, 250);
    return () => clearInterval(id);
  }, [r.raceId]); // eslint-disable-line react-hooks/exhaustive-deps

  // send my live numbers about 4 times a second
  useEffect(() => {
    if (!hud || hud.intro || mine) return;
    const now = performance.now();
    if (now - sentAt.current < 250) return;
    sentAt.current = now;
    race.sendProgress({ raceId: r.raceId, wpm: hud.wpm, accuracy: hud.accuracy, kills: hud.kills, lives: hud.lives, elapsed: hud.elapsed, chars: hud.chars });
  }, [hud, mine, r.raceId, race]);

  const players = race.room?.players || [];
  const myHud = mine ? { ...mine, finished: true } : hud;
  const track = (compact) => (
    <RaceTrack players={players} live={race.live} myId={race.myId} myHud={myHud} targetWpm={L.wpm} duration={s.duration}
      elapsed={hud ? Math.min(s.duration, hud.elapsed) : 0} compact={compact} />
  );
  const placeSoFar = mine
    ? 1 + players.filter((p) => p.racing && p.id !== race.myId && (race.live[p.id]?.chars ?? 0) > mine.chars).length
    : null;
  return (
    <>
      <canvas ref={canvasRef} className="game-canvas" />
      <HUD hud={hud} level={s.level} levelName={L.name} targetWpm={L.wpm} weaponName={getWeapon(RACE_WEAPON).name} env={user.environment} race />
      <Banner banner={banner} />
      {hud && !mine && track(false)}
      {mine && (
        <div className="overlay solid">
          <div className="race-waiting">
            <div className="label">{mine.lives > 0 ? 'You finished' : 'Out of lives'}</div>
            <div className="rw-big">{Math.round(mine.wpm)}<span>WPM</span></div>
            <div className="rw-sub mono">{Math.round(mine.accuracy)}% accuracy · {mine.kills} kills · {ordinal(placeSoFar)} on the track so far</div>
            {track(true)}
            <div className="rl-wait" style={{ justifyContent: 'center', marginTop: 18 }}><i /> Waiting for the others to finish</div>
          </div>
        </div>
      )}
    </>
  );
}

const ordinal = (n) => `${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10 < 4 ? n % 10 : 0]}`;

// ---------- the ranking (podium) ----------
function Results({ race, results }) {
  const { room, myId } = race;
  const isHost = room?.hostId === myId;
  const s = results.settings;
  const ranking = results.ranking;
  const winner = ranking[0];
  const winnerFinished = winner?.status === 'finished';
  const [error, setError] = useState('');
  const again = async () => {
    const res = await race.start();
    if (!res.ok) setError(res.error);
  };
  // podium order: 2nd, 1st, 3rd
  const podium = [ranking[1], ranking[0], ranking[2]].filter(Boolean);
  const title = !winner?.result ? 'No result' : winner.id === myId ? 'You win!' : `${winner.name} wins`;

  return (
    <div className="overlay solid">
      <div className="race-results">
        <div className="label">{modeLabel(s.content)} · Level {s.level} · {LENGTH_LABEL[s.duration]}</div>
        <h2 className="rr-title" style={{ color: winner?.result ? racerColor(winner.slot) : undefined }}>{title}</h2>
        {winner?.result && !winnerFinished && <div className="rr-note">Nobody survived to the end. Ranked on speed and accuracy before going down.</div>}

        <div className="podium">
          {podium.map((p) => (
            <div key={p.id} className={`pod pod-${p.place} ${p.id === myId ? 'you' : ''}`} style={{ '--c': racerColor(p.slot) }}>
              <RacerAvatar color={racerColor(p.slot)} size={p.place === 1 ? 64 : 52} />
              <div className="pod-name">{p.name}{p.id === myId && <em> you</em>}</div>
              <div className="pod-wpm">{p.result ? Math.round(p.result.wpm) : '—'}<span>WPM</span></div>
              <div className={`pod-acc ${p.result && p.result.accuracy < MIN_ACCURACY ? 'low' : ''}`}>
                {p.result ? `${Math.round(p.result.accuracy)}% accuracy` : 'left the race'}
              </div>
              <div className="pod-block"><span>{p.place}</span>{p.status !== 'finished' && <small>{p.status}</small>}</div>
            </div>
          ))}
        </div>

        <table className="rr-table">
          <tbody>
            {ranking.map((p) => (
              <tr key={p.id} className={p.id === myId ? 'you' : ''} style={{ '--c': racerColor(p.slot) }}>
                <td className="pl">{ordinal(p.place)}</td>
                <td className="nm"><i />{p.name}</td>
                <td>{p.result ? `${Math.round(p.result.wpm)} WPM` : '—'}</td>
                <td className={p.result && p.result.accuracy < MIN_ACCURACY ? 'low' : ''}>{p.result ? `${Math.round(p.result.accuracy)}%` : '—'}</td>
                <td>{p.result ? `${p.result.kills} kills` : '—'}</td>
                <td className="st">{p.status.toUpperCase()}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="rr-actions">
          {isHost && (
            <button type="button" className="btn primary big" disabled={(room?.players.filter((p) => p.connected).length || 0) < MIN_PLAYERS} onClick={again}>
              Race again ▸
            </button>
          )}
          <button type="button" className="btn" onClick={race.clearResults}>{isHost ? 'Change settings' : 'Back to lobby'}</button>
        </div>
        {!isHost && <div className="rl-wait" style={{ justifyContent: 'center', marginTop: 12 }}><i /> The host can start a rematch</div>}
        {error && <div className="race-warn" role="alert">{error}</div>}
      </div>
    </div>
  );
}
