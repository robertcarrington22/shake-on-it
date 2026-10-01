import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, type Session } from '@/lib/api';
import type { Profile } from '@/lib/types';

type Ctx = {
  ready: boolean;
  session: Session;
  profile: Profile | null;
  setProfile: (p: Profile) => void;
  signOut: () => Promise<void>;
};

const SessionCtx = createContext<Ctx | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session>(null);
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async (s: Session) => {
      const p = s ? await api.myProfile().catch(() => null) : null;
      if (!alive) return;
      setSession(s);
      setProfile(p);
      setReady(true);
    };
    api.getSession().then(load);
    const off = api.onSession((s) => {
      load(s);
    });
    return () => {
      alive = false;
      off();
    };
  }, []);

  const value = useMemo<Ctx>(
    () => ({ ready, session, profile, setProfile, signOut: () => api.signOut() }),
    [ready, session, profile],
  );
  return <SessionCtx.Provider value={value}>{children}</SessionCtx.Provider>;
}

export function useSession() {
  const c = useContext(SessionCtx);
  if (!c) throw new Error('useSession outside provider');
  return c;
}
