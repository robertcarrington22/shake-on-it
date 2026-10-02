import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { api } from '@/lib/api';
import { isPhoneKey, view, type View } from '@/lib/bets';
import { contactAccess, readBook, type BookEntry, type ContactAccess } from '@/lib/contacts';
import { pretty } from '@/lib/phone';
import type { Bet, Match, Person, Profile } from '@/lib/types';
import { useSession } from './session';

type Ctx = {
  loading: boolean;
  bets: Bet[];
  views: View[];
  people: Person[]; // address book, friends on the app first
  access: ContactAccess;
  bookSize: number;
  syncedAt: number | null;
  syncing: boolean;
  following: Set<string>;
  refresh: () => Promise<void>;
  loadContacts: (ask: boolean) => Promise<ContactAccess>;
  follow: (userId: string, on: boolean) => Promise<void>;
  followMany: (userIds: string[]) => Promise<void>;
  nameFor: (phone: string, profileId?: string | null) => string;
  imageFor: (phone: string, profileId?: string | null) => string | null;
  byId: (id: string) => View | undefined;
  venmoFor: (profileId: string | null) => string | null;
};

const DataCtx = createContext<Ctx | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const { session, profile } = useSession();
  const [loading, setLoading] = useState(true);
  const [bets, setBets] = useState<Bet[]>([]);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const [book, setBook] = useState<BookEntry[]>([]);
  const [onApp, setOnApp] = useState<Record<string, Match>>({}); // phone -> profile
  const [following, setFollowing] = useState<Set<string>>(new Set());
  const [access, setAccess] = useState<ContactAccess>('undetermined');
  const [syncedAt, setSyncedAt] = useState<number | null>(null);
  const [syncing, setSyncing] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSync = useRef(0);

  const refresh = useCallback(async () => {
    if (!session || !profile) return;
    const [list, follows] = await Promise.all([api.listBets(), api.myFollows().catch(() => [] as string[])]);
    setBets(list);
    setFollowing(new Set(follows));
    const ids = [...new Set(list.flatMap((b) => [b.maker_id, b.taker_id]).filter((x): x is string => !!x && x !== session.userId))];
    const ps = await api.profiles(ids).catch(() => [] as Profile[]);
    setProfiles((prev) => {
      const next = { ...prev };
      ps.forEach((p) => (next[p.id] = p));
      return next;
    });
    setLoading(false);
  }, [session, profile]);

  /** Read the address book and match it against Shake On It. Safe to call often. */
  const loadContacts = useCallback(async (ask: boolean) => {
    const a = await contactAccess(ask).catch(() => 'unsupported' as ContactAccess);
    setAccess(a);
    if (a === 'granted' || a === 'limited') {
      setSyncing(true);
      lastSync.current = Date.now();
      try {
        const entries = await readBook().catch(() => [] as BookEntry[]);
        setBook(entries);
        const matches = await api.matchContacts(entries.map((e) => e.phone)).catch(() => [] as Match[]);
        const map: Record<string, Match> = {};
        matches.forEach((m) => (map[m.phone] = m));
        setOnApp(map);
        setSyncedAt(Date.now());
      } finally {
        setSyncing(false);
      }
    }
    return a;
  }, []);

  const follow = useCallback(async (userId: string, on: boolean) => {
    setFollowing((prev) => {
      const next = new Set(prev);
      if (on) next.add(userId);
      else next.delete(userId);
      return next;
    });
    try {
      await api.setFollow(userId, on);
    } catch {
      setFollowing((prev) => {
        const next = new Set(prev);
        if (on) next.delete(userId);
        else next.add(userId);
        return next;
      });
    }
  }, []);

  const followMany = useCallback(async (ids: string[]) => {
    setFollowing((prev) => new Set([...prev, ...ids]));
    await api.followMany(ids).catch(() => {});
  }, []);

  // Signing out clears the feed; done during render so there's no stale frame.
  const signedIn = !!session && !!profile;
  const [wasSignedIn, setWasSignedIn] = useState(signedIn);
  if (signedIn !== wasSignedIn) {
    setWasSignedIn(signedIn);
    if (!signedIn) {
      setBets([]);
      setLoading(true);
    }
  }

  useEffect(() => {
    if (!session || !profile) return;
    // refresh() only sets state after its first await; the rule can't see through async callbacks.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
    loadContacts(false);
    // Realtime changes arrive in bursts (bet row + event row); coalesce into one refetch.
    const off = api.subscribe(() => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(refresh, 150);
    });
    // Coming back to the app: pick up new contacts, friends who just joined, and anything missed.
    const app = AppState.addEventListener('change', (s) => {
      if (s !== 'active') return;
      refresh();
      if (Date.now() - lastSync.current > 60_000) loadContacts(false);
    });
    return () => {
      off();
      app.remove();
    };
  }, [session, profile, refresh, loadContacts]);

  const bookByPhone = useMemo(() => {
    const m: Record<string, BookEntry> = {};
    book.forEach((b) => (m[b.phone] = b));
    return m;
  }, [book]);

  // Profile id -> number, built only from YOUR address book (the server never tells you anyone's number).
  const phoneById = useMemo(() => {
    const m: Record<string, string> = {};
    Object.values(onApp).forEach((p) => (m[p.id] = p.phone));
    return m;
  }, [onApp]);

  const nameFor = useCallback(
    (key: string, profileId?: string | null) => {
      const phone = isPhoneKey(key) ? key : profileId ? phoneById[profileId] : undefined;
      if (phone && bookByPhone[phone]) return bookByPhone[phone].name;
      if (profileId && profiles[profileId]) return profiles[profileId].name;
      if (phone && onApp[phone]) return onApp[phone].name;
      const fromBet = bets.find((b) => b.their_phone === key && b.maker_id === session?.userId);
      if (fromBet) return fromBet.taker_name;
      return phone ? pretty(phone) : 'Someone';
    },
    [bookByPhone, profiles, onApp, bets, session, phoneById],
  );

  // The photo someone chose for themselves wins over the one in your address book.
  const imageFor = useCallback(
    (key: string, profileId?: string | null) => {
      const phone = isPhoneKey(key) ? key : profileId ? phoneById[profileId] : undefined;
      return (profileId && profiles[profileId]?.avatar_url) || (phone && (onApp[phone]?.avatar_url || bookByPhone[phone]?.image)) || null;
    },
    [profiles, onApp, bookByPhone, phoneById],
  );

  const views = useMemo(() => {
    if (!session) return [];
    return bets.map((b) => {
      const iMade = b.maker_id === session.userId;
      const theirId = iMade ? b.taker_id : b.maker_id;
      const key = b.their_phone ?? (theirId && phoneById[theirId]) ?? `id:${theirId ?? b.id}`;
      // An open bet nobody's taken yet is "against" the whole group.
      const name = b.open && !b.taker_id ? b.group_name ?? 'Your group' : nameFor(key, theirId);
      return view(b, session.userId, name, key);
    });
  }, [bets, session, nameFor, phoneById]);

  const people = useMemo<Person[]>(() => {
    const list: Person[] = book.map((b) => {
      const m = onApp[b.phone];
      return {
        phone: b.phone, name: b.name, onApp: !!m, profileId: m?.id,
        image: m?.avatar_url || b.image, following: m ? following.has(m.id) : false,
      };
    });
    return list.sort((a, b) => Number(b.onApp) - Number(a.onApp) || a.name.localeCompare(b.name));
  }, [book, onApp, following]);

  const byId = useCallback((id: string) => views.find((v) => v.bet.id === id), [views]);
  const venmoFor = useCallback((id: string | null) => (id && profiles[id]?.venmo) || null, [profiles]);

  const value = useMemo<Ctx>(
    () => ({ loading, bets, views, people, access, bookSize: book.length, syncedAt, syncing, following,
      refresh, loadContacts, follow, followMany, nameFor, imageFor, byId, venmoFor }),
    [loading, bets, views, people, access, book.length, syncedAt, syncing, following,
      refresh, loadContacts, follow, followMany, nameFor, imageFor, byId, venmoFor],
  );
  return <DataCtx.Provider value={value}>{children}</DataCtx.Provider>;
}

export function useData() {
  const c = useContext(DataCtx);
  if (!c) throw new Error('useData outside provider');
  return c;
}
