import { useCallback, useEffect, useRef, useState } from 'react';
import { ask, getRaceSocket, myRaceId } from '../services/race.js';

/**
 * Everything the race page needs from the race server.
 *   status:  'connecting' | 'online' | 'offline'
 *   room:    the room you are in (players, host, settings, last results), or null
 *   race:    the race being played { raceId, seed, settings, startsAt }, or null
 *   live:    other racers' latest numbers, by player id
 *   results: the ranking of the race that just ended, or null
 */
export function useRace(name) {
  const [status, setStatus] = useState('connecting');
  const [room, setRoom] = useState(null);
  const [race, setRace] = useState(null);
  const [live, setLive] = useState({});
  const [results, setResults] = useState(null);
  const [notice, setNotice] = useState('');
  const codeRef = useRef(null);
  const raceRef = useRef(null);
  raceRef.current = race;

  const socket = getRaceSocket(name);

  // a racer whose game was lost (page reload mid-race) sits that race out and waits for the results
  const afterJoin = useCallback(
    (res) => {
      setRoom(res.room);
      if (res.race && raceRef.current?.raceId !== res.race.raceId) {
        socket.emit('race:quit', { raceId: res.race.raceId });
        setNotice('You left the race when the page reloaded. The results will show here when it ends.');
      }
    },
    [socket],
  );

  useEffect(() => {
    const s = socket;
    const onConnect = async () => {
      setStatus('online');
      if (!codeRef.current) return;
      // back after a dropped connection or a page reload: rejoin the same room as the same player
      const res = await ask(s, 'room:join', { code: codeRef.current });
      if (!res.ok) {
        codeRef.current = null;
        setRoom(null);
        setNotice(res.error);
        return;
      }
      afterJoin(res);
    };
    const onDisconnect = () => setStatus('offline');
    const onError = () => setStatus('offline');
    const onState = (r) => {
      codeRef.current = r.code;
      setRoom(r);
    };
    const onStart = (p) => {
      setResults(null);
      setLive({});
      setNotice('');
      setRace({ ...p, startsAt: performance.now() + p.startsIn });
    };
    const onProgress = (p) => setLive((prev) => ({ ...prev, [p.id]: p }));
    const onResults = (r) => {
      setRace(null);
      setResults(r);
    };

    s.on('connect', onConnect);
    s.on('disconnect', onDisconnect);
    s.on('connect_error', onError);
    s.on('room:state', onState);
    s.on('race:start', onStart);
    s.on('race:progress', onProgress);
    s.on('race:results', onResults);
    if (s.connected) setStatus('online');
    else s.connect();
    return () => {
      s.off('connect', onConnect);
      s.off('disconnect', onDisconnect);
      s.off('connect_error', onError);
      s.off('room:state', onState);
      s.off('race:start', onStart);
      s.off('race:progress', onProgress);
      s.off('race:results', onResults);
    };
  }, [socket, afterJoin]);

  // leaving the race page leaves the room (the connection stays open for the rest of the app)
  useEffect(
    () => () => {
      if (codeRef.current) socket.emit('room:leave');
      codeRef.current = null;
    },
    [socket],
  );

  const enter = useCallback(
    (res) => {
      if (res.ok) {
        codeRef.current = res.room.code;
        setResults(null);
        setNotice('');
        afterJoin(res);
      }
      return res;
    },
    [afterJoin],
  );

  const create = useCallback(async (settings) => enter(await ask(socket, 'room:create', settings)), [socket, enter]);
  /** Joins the open race nearest your level, or opens a new public one. */
  const quick = useCallback(
    async (mode, level) => {
      const res = await ask(socket, 'race:quick', { mode, level });
      if (!res.ok) return res;
      return res.created ? enter(res) : enter(await ask(socket, 'room:join', { code: res.code }));
    },
    [socket, enter],
  );
  const setPublic = useCallback((on) => socket.emit('room:public', { public: on }), [socket]);
  const listRooms = useCallback(() => ask(socket, 'room:list', {}), [socket]);
  const join = useCallback(async (code) => enter(await ask(socket, 'room:join', { code })), [socket, enter]);
  const leave = useCallback(() => {
    socket.emit('room:leave');
    codeRef.current = null;
    setRoom(null);
    setRace(null);
    setResults(null);
  }, [socket]);
  const changeSettings = useCallback((settings) => socket.emit('room:settings', settings), [socket]);
  const start = useCallback(() => ask(socket, 'race:start', {}), [socket]);
  const sendProgress = useCallback((stats) => socket.emit('race:progress', stats), [socket]);
  const finish = useCallback((stats) => socket.emit('race:finish', stats), [socket]);
  const quit = useCallback((raceId) => {
    socket.emit('race:quit', { raceId });
    setRace(null);
    setNotice('You left the race. The results will show here when it ends.');
  }, [socket]);

  return {
    status, room, race, live, results, notice, myId: myRaceId(),
    create, join, quick, setPublic, listRooms, leave, changeSettings, start, sendProgress, finish, quit,
    clearResults: () => setResults(null),
    showResults: setResults,
    setNotice,
  };
}
