// Live features for the whole app: how many people are playing, who is online, challenges and the activity feed.
// Uses the same connection as races (services/race.js). Pages say what you are doing with useLiveActivity().
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ask, getRaceName, getRaceSocket } from '../services/race.js';
import { useProgressContext } from './ProgressContext.jsx';
import { useSettings } from '../hooks/useSettings.js';
import { useAccount } from './AccountContext.jsx';
import { unlockedLevel } from '../data/levels.js';
import { toast } from '../utils.js';

const AWAY_HIDDEN_MS = 30_000; // a tab in the background this long counts as away
const AWAY_IDLE_MS = 5 * 60_000; // no key or mouse this long counts as away
const LiveContext = createContext(null);

export function LiveProvider({ children }) {
  const navigate = useNavigate();
  const { progress } = useProgressContext();
  const { settings } = useSettings();
  const { account, version } = useAccount();
  const [guestName, setName] = useState(() => getRaceName(progress.player?.name));
  const name = account?.name || guestName; // signed-in players always use their callsign
  const socket = useMemo(() => getRaceSocket(name), []);
  const [connected, setConnected] = useState(socket.connected);
  const [summary, setSummary] = useState(null);
  const [feed, setFeed] = useState([]);
  const [activity, setActivity] = useState(null); // null = menu, or { state: 'solo' | 'lobby' | 'race', mode, level }
  const [away, setAway] = useState(false);
  const [incoming, setIncoming] = useState(null); // a challenge someone sent you
  const [outgoing, setOutgoing] = useState(null); // the challenge you sent
  const outgoingRef = useRef(null);
  outgoingRef.current = outgoing;

  // the name follows the player's saved name until they type their own race name
  useEffect(() => {
    if (progress.player?.name) setName((n) => getRaceName(progress.player.name) || n);
  }, [progress.player?.name]);

  // your best level across modes, shown next to your name in the list
  const levels = progress.totals?.levels || {};
  const bestMode = Object.keys(levels).sort((a, b) => levels[b] - levels[a])[0];
  const best = bestMode && levels[bestMode] > 0 ? { mode: bestMode, level: levels[bestMode] } : null;

  // signing in or out (or a new callsign/picture) reconnects, so the server knows who this is
  const firstVersion = useRef(version);
  useEffect(() => {
    if (version === firstVersion.current) return;
    socket.disconnect();
    socket.connect();
  }, [socket, version]);

  // ---------- connection and server events ----------
  useEffect(() => {
    const s = socket;
    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);
    const onSummary = (x) => setSummary(x);
    const onRecent = (lines) => setFeed([...lines].reverse());
    const onFeed = (line) => setFeed((f) => [line, ...f].slice(0, 12));
    const onChallenged = (c) => setIncoming({ ...c, expiresAt: Date.now() + c.expiresIn });
    const onClosed = ({ id }) => setIncoming((c) => (c?.id === id ? null : c));
    const onResult = (r) => {
      const who = r.name || outgoingRef.current?.name || 'They';
      setOutgoing(null);
      if (r.result === 'accepted') navigate(`/race/${r.code}`);
      else if (r.result === 'declined') toast(`${who} can't race right now.`);
      else if (r.result === 'expired') toast(`${who} didn't answer your challenge.`);
      else toast(`${who} has left.`);
    };
    s.on('connect', onConnect);
    s.on('disconnect', onDisconnect);
    s.on('live:summary', onSummary);
    s.on('live:feed:recent', onRecent);
    s.on('live:feed', onFeed);
    s.on('live:challenged', onChallenged);
    s.on('live:challenge:closed', onClosed);
    s.on('live:challenge:result', onResult);
    if (!s.connected) s.connect();
    return () => {
      s.off('connect', onConnect);
      s.off('disconnect', onDisconnect);
      s.off('live:summary', onSummary);
      s.off('live:feed:recent', onRecent);
      s.off('live:feed', onFeed);
      s.off('live:challenged', onChallenged);
      s.off('live:challenge:closed', onClosed);
      s.off('live:challenge:result', onResult);
    };
  }, [socket, navigate]);

  // ---------- away: tab hidden for 30 s, or no input for 5 min ----------
  useEffect(() => {
    let hiddenTimer;
    let idleTimer;
    const idle = () => {
      clearTimeout(idleTimer);
      setAway((a) => (a && document.visibilityState === 'visible' ? false : a));
      idleTimer = setTimeout(() => setAway(true), AWAY_IDLE_MS);
    };
    const onVisible = () => {
      clearTimeout(hiddenTimer);
      if (document.visibilityState === 'hidden') hiddenTimer = setTimeout(() => setAway(true), AWAY_HIDDEN_MS);
      else idle();
    };
    idle();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('keydown', idle);
    window.addEventListener('pointerdown', idle);
    window.addEventListener('pointermove', idle);
    return () => {
      clearTimeout(hiddenTimer);
      clearTimeout(idleTimer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('keydown', idle);
      window.removeEventListener('pointerdown', idle);
      window.removeEventListener('pointermove', idle);
    };
  }, []);

  // ---------- tell the server what you are doing (again after every reconnect) ----------
  const state = away && !activity ? 'away' : activity?.state || 'menu';
  const status = useMemo(
    () => ({
      state,
      mode: activity?.mode,
      level: activity?.level,
      name,
      best,
      prefs: { visible: settings.showOnline, challenges: settings.allowChallenges, feed: settings.showInFeed },
    }),
    [state, activity?.mode, activity?.level, name, best?.mode, best?.level, settings.showOnline, settings.allowChallenges, settings.showInFeed],
  );
  useEffect(() => {
    if (connected) socket.emit('live:status', status);
  }, [socket, connected, status]);

  // ---------- actions ----------
  const who = useCallback(() => ask(socket, 'live:who', {}), [socket]);

  const challenge = useCallback(
    async (player) => {
      const mode = settings.content;
      const level = Math.max(1, Math.min(unlockedLevel(levels[mode] || 0), player.best?.mode === mode ? player.best.level + 1 : 99));
      const res = await ask(socket, 'live:challenge', { to: player.handle, settings: { content: mode, level, duration: 60 } });
      if (res.ok) {
        setOutgoing({ id: res.id, name: res.name });
        toast(`Challenge sent to ${res.name}. Waiting for an answer…`);
      } else toast(res.error);
      return res;
    },
    [socket, settings.content, levels],
  );

  const answer = useCallback(
    async (accept) => {
      const c = incoming;
      if (!c) return;
      setIncoming(null);
      const res = await ask(socket, 'live:answer', { id: c.id, accept });
      if (accept && res.ok) navigate(`/race/${res.code}`);
      else if (accept) toast(res.error);
    },
    [socket, incoming, navigate],
  );

  const value = useMemo(
    () => ({ connected, summary, feed, incoming, outgoing, activity, name, setName, signedIn: !!account, setActivity, who, challenge, answer }),
    [connected, summary, feed, incoming, outgoing, activity, name, account, who, challenge, answer],
  );
  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}

export const useLive = () => useContext(LiveContext);

/**
 * Tells everyone what you are doing on this page, e.g. useLiveActivity({ state: 'solo', mode: 'words', level: 4 }).
 * Pass null when the page is idle. Leaving the page puts you back in the menu.
 */
export function useLiveActivity(activity) {
  const { setActivity } = useLive();
  const key = activity ? `${activity.state}:${activity.mode || ''}:${activity.level || ''}` : '';
  useEffect(() => {
    setActivity(activity);
  }, [key, setActivity]);
  useEffect(() => () => setActivity(null), [setActivity]);
}
