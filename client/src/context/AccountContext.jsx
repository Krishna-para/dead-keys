// The signed-in account (or null for guests): sign in with Google, sign out, change callsign and picture.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, newGuestId } from '../services/api.js';
import { useProgressContext } from './ProgressContext.jsx';

const AccountContext = createContext(null);

export function AccountProvider({ children }) {
  const { reload, setProgress } = useProgressContext();
  const [account, setAccount] = useState(null);
  const [ready, setReady] = useState(false); // false until we know whether this browser is signed in
  const [config, setConfig] = useState({ googleClientId: null, fakeGoogle: false });
  const [version, setVersion] = useState(0); // goes up on every sign-in / sign-out / profile change (the live connection reconnects)

  useEffect(() => {
    Promise.all([api.getMe().catch(() => ({ account: null })), api.getConfig().catch(() => ({}))]).then(([me, cfg]) => {
      setAccount(me.account);
      setConfig((c) => ({ ...c, ...cfg }));
      setReady(true);
    });
  }, []);

  /** Signs in with the credential from the Google button. Returns { isNew, moved, account }. */
  const signIn = useCallback(
    async (credential) => {
      const res = await api.signInWithGoogle(credential);
      setAccount(res.account);
      setProgress(res.progress);
      setVersion((v) => v + 1);
      return res;
    },
    [setProgress],
  );

  const signOut = useCallback(async () => {
    await api.signOut().catch(() => {});
    newGuestId(); // this browser carries on as a brand-new guest
    setAccount(null);
    setVersion((v) => v + 1);
    await reload();
  }, [reload]);

  /** Deletes the account and all its data; the browser carries on as a new guest. */
  const deleteAccount = useCallback(async () => {
    await api.deleteMe();
    newGuestId();
    setAccount(null);
    setVersion((v) => v + 1);
    await reload();
  }, [reload]);

  /** Changes callsign / colour / picture choice. Throws a readable message (e.g. "That callsign is taken"). */
  const update = useCallback(
    async (fields) => {
      const res = await api.updateMe(fields);
      setAccount(res.account);
      if (res.progress) setProgress(res.progress);
      setVersion((v) => v + 1);
      return res.account;
    },
    [setProgress],
  );

  const uploadPicture = useCallback(async (blob) => {
    const res = await api.uploadPicture(blob);
    setAccount(res.account);
    setVersion((v) => v + 1);
    return res.account;
  }, []);

  const value = useMemo(
    () => ({ account, ready, config, version, signIn, signOut, deleteAccount, update, uploadPicture }),
    [account, ready, config, version, signIn, signOut, deleteAccount, update, uploadPicture],
  );
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export const useAccount = () => useContext(AccountContext);
