import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@/lib/api';
import type { View as BetView } from '@/lib/bets';
import { enablePush, pushStatus, type PushStatus } from '@/lib/push';
import { FEATURES } from '@/lib/features';
import { font, radius, useTheme } from '@/lib/theme';
import type { Card, GroupInviteIn, GroupSummary, Pool } from '@/lib/types';
import { useData } from '@/state/data';
import { useSession } from '@/state/session';
import { BetRow } from '@/components/BetRow';
import { FeedRow } from '@/components/FeedRow';
import { Leaderboard } from '@/components/Leaderboard';
import { GroupRow } from '@/components/GroupRow';
import { OpenBetRow } from '@/components/OpenBetRow';
import { PoolRow } from '@/components/PoolRow';
import { BoardIcon, FriendsIcon, GroupsIcon, HomeIcon, Plus, Search } from '@/components/icons';
import { Avatar, Btn, Press, T } from '@/components/ui';

type Tab = 'yours' | 'friends' | 'groups' | 'board';
const TABS: Tab[] = ['yours', 'groups', 'friends', 'board'];
const TAB_LABEL: Record<Tab, string> = { yours: 'Home', friends: 'Friends', groups: 'Groups', board: 'Board' };
const TAB_ICON = { yours: HomeIcon, friends: FriendsIcon, groups: GroupsIcon, board: BoardIcon } as const;

export default function Home() {
  const t = useTheme();
  const ins = useSafeAreaInsets();
  const { profile, session } = useSession();
  const { views, refresh, loading } = useData();
  const [tab, setTab] = useState<Tab>('yours');
  const [pulling, setPulling] = useState(false);
  const [feed, setFeed] = useState<Card[] | null>(null);
  const [push, setPush] = useState<PushStatus>('unsupported');
  // Groups: your groups (Groups tab), and open bets in them you could take (Home's "Up for grabs").
  const [groups, setGroups] = useState<GroupSummary[] | null>(null);
  const [grabs, setGrabs] = useState<Card[]>([]);
  const [picks, setPicks] = useState<Pool[]>([]); // pools waiting on your pick
  const [invites, setInvites] = useState<GroupInviteIn[]>([]); // groups waiting on your yes/no
  const loadGroups = useCallback(async () => {
    const [g, o, p] = await Promise.all([api.myGroups().catch(() => null), api.openBets().catch(() => []),
      FEATURES.pools ? api.myOpenPools().catch(() => []) : Promise.resolve([])]);
    if (g) setGroups(g);
    setGrabs(o);
    setPicks(p);
    api.myGroupInvites().then(setInvites).catch(() => {});
  }, []);
  // Swipe between Home, Friends and Board: one horizontal pager, a vertical page per tab.
  const { width } = useWindowDimensions();
  const pager = useRef<ScrollView>(null);
  const land = (x: number) => {
    const k = TABS[Math.round(x / width)];
    if (k) setTab((cur) => (cur === k ? cur : k));
  };
  const go = (k: Tab) => {
    setTab(k);
    pager.current?.scrollTo({ x: TABS.indexOf(k) * width, animated: true });
  };
  // On iPhone a paging ScrollView wrapped around vertical ScrollViews doesn't reliably take sideways swipes,
  // so phones swipe with a pan gesture that moves the pager one tab; vertical drags still scroll the page.
  const tabNow = useRef(tab);
  tabNow.current = tab;
  const goRef = useRef(go);
  goRef.current = go;
  const swipe = useMemo(() => Gesture.Pan()
    .enabled(Platform.OS !== 'web')
    .runOnJS(true)
    .activeOffsetX([-18, 18])
    .failOffsetY([-14, 14])
    .onEnd((e) => {
      const i = TABS.indexOf(tabNow.current);
      if ((e.translationX < -50 || e.velocityX < -500) && i < TABS.length - 1) goRef.current(TABS[i + 1]);
      else if ((e.translationX > 50 || e.velocityX > 500) && i > 0) goRef.current(TABS[i - 1]);
    }), []);

  const loadFeed = useCallback(async () => {
    setFeed(await api.feed().catch(() => []));
  }, []);

  useFocusEffect(
    useCallback(() => {
      pushStatus().then(setPush).catch(() => {});
      if (tab === 'friends') loadFeed();
      loadGroups();
    }, [tab, loadFeed, loadGroups]),
  );
  useEffect(() => {
    if (tab === 'friends' && feed === null) api.feed().catch(() => []).then(setFeed);
  }, [tab, feed]);

  const g = useMemo(() => {
    const by = (a: BetView, b: BetView) => b.bet.updated_at.localeCompare(a.bet.updated_at);
    const yourMove = views.filter((v) => v.needsMe).sort(by);
    const live = views.filter((v) => v.bet.status === 'live' && !v.needsMe)
      .sort((a, b) => (a.bet.settle_by ?? '9999').localeCompare(b.bet.settle_by ?? '9999'));
    const collect = views.filter((v) => v.bet.status === 'owed' && v.iWon).sort(by);
    const waiting = views.filter((v) => !v.needsMe && ['offered', 'called', 'paying'].includes(v.bet.status)).sort(by);
    const done = views.filter((v) => v.closed).sort(by);
    const debts = views.filter((v) => (v.bet.status === 'owed' || v.bet.status === 'paying') && v.iWon !== null);
    const decided = views.filter((v) => ['owed', 'paying', 'paid'].includes(v.bet.status));
    return {
      yourMove, live, collect, waiting, done,
      owedToMe: debts.filter((v) => v.iWon), iOwe: debts.filter((v) => v.iWon === false),
      w: decided.filter((v) => v.iWon).length, l: decided.filter((v) => v.iWon === false).length,
    };
  }, [views]);

  const onRefresh = async () => {
    setPulling(true);
    await Promise.all([refresh(), tab === 'friends' ? loadFeed() : null, loadGroups()]);
    setPulling(false);
  };

  const empty = !loading && views.length === 0;
  // Tapping a figure in the balance strip narrows Home to just those challenges.
  const [only, setOnly] = useState<Only | null>(null);
  const counts = { live: g.live.length, owed: g.owedToMe.length, owe: g.iOwe.length };
  useEffect(() => { if (only && !counts[only]) setOnly(null); }, [only, counts.live, counts.owed, counts.owe]);

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <StatusBar style={t.statusBar} />
      <View style={[st.bar, { paddingTop: ins.top + 10 }]}>
        <View style={st.tabs}>
          {TABS.map((k) => (
            // The open tab is a filled icon plus its name; the others are just their outline icon.
            <Press key={k} onPress={() => go(k)} haptic={tab !== k} scaleTo={0.96} accessibilityLabel={TAB_LABEL[k]}
              style={st.tabBtn}>
              {(() => { const Icon = TAB_ICON[k]; return <Icon color={t.ink} on={tab === k} />; })()}
              {tab === k ? <Text style={[st.tab, { color: t.ink }]}>{TAB_LABEL[k]}</Text> : null}
            </Press>
          ))}
        </View>
        <View style={st.row}>
          <Press onPress={() => router.push('/me')} accessibilityLabel="Your profile">
            <Avatar name={profile?.name ?? '?'} seed={session?.phone ?? 'me'} image={profile?.avatar_url} size={40} />
          </Press>
        </View>
      </View>

      <GestureDetector gesture={swipe}>
      <View style={{ flex: 1 }} collapsable={false}>
      <ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        scrollEnabled={Platform.OS === 'web'}
        showsHorizontalScrollIndicator={false}
        // Keep the pager in step when the screen size changes (rotation, split view).
        onLayout={() => pager.current?.scrollTo({ x: TABS.indexOf(tab) * width, animated: false })}
        onMomentumScrollEnd={(e) => land(e.nativeEvent.contentOffset.x)}
        // The web build never fires momentum events, so also settle the tab whenever the pager rests on a page.
        onScroll={(e) => {
          const i = e.nativeEvent.contentOffset.x / width;
          if (Math.abs(i - Math.round(i)) < 0.01) land(e.nativeEvent.contentOffset.x);
        }}
        scrollEventThrottle={16}
      >
        {TABS.map((k) => (
          <ScrollView
            key={k}
            style={{ width }}
            contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: ins.bottom + 100, gap: 24 }}
            refreshControl={<RefreshControl refreshing={pulling} tintColor={t.brand} onRefresh={onRefresh} />}
            showsVerticalScrollIndicator={false}
          >
            {k === 'yours' ? (
              <>
              {push === 'ask' ? (
                <Press onPress={async () => setPush(await enablePush(true))} scaleTo={0.99} style={[st.nudge, { borderColor: t.line }]}>
                  <T v="bodyStrong" style={{ flex: 1 }}>Get pinged when a friend challenges you</T>
                  <T v="bodyStrong" c={t.brand}>Turn on</T>
                </Press>
              ) : null}
                {empty ? <Empty /> : (
                  <>
                    <Balance w={g.w} l={g.l} live={g.live.length} owed={g.owedToMe.length} owe={g.iOwe.length} only={only} onPick={setOnly} />
                    {only ? (
                      <View>
                        <LedgerHead title={ONLY_TITLE[only]} note="Show all" onNote={() => setOnly(null)} />
                        {(only === 'live' ? g.live : only === 'owed' ? g.owedToMe : g.iOwe).map((v, i) => <BetRow key={v.bet.id} v={v} first={i === 0} />)}
                      </View>
                    ) : (<>
                    <Section title="Your move" items={g.yourMove} />
                    {grabs.length || picks.length ? (
                      <View>
                        <LedgerHead title="Up for grabs" note="first to shake takes it" />
                        {grabs.map((c, i) => <OpenBetRow key={c.id} c={c} first={i === 0} />)}
                        {picks.map((p, i) => <PoolRow key={p.id} p={p} first={!grabs.length && i === 0} />)}
                      </View>
                    ) : null}
                    <Section title="Owed to you" items={g.collect} />
                    <Section title="Live" items={g.live} />
                    <Section title="Waiting on them" items={g.waiting} />
                    <Section title="Settled" items={g.done} />
                    </>)}
                  </>
                )}
              </>
            ) : k === 'board' ? (
              <Leaderboard />
            ) : k === 'groups' ? (
              <GroupsPage groups={groups} grabs={grabs} invites={invites} onAnswer={async (id, join) => {
                await api.respondGroupInvite(id, join).catch(() => {});
                await loadGroups();
                if (join) router.push({ pathname: '/groups/[id]', params: { id } });
              }} />
            ) : feed === null ? (
              <T v="mono" c={t.ink3}>loading…</T>
            ) : feed.length === 0 ? (
              <View style={{ gap: 14, paddingTop: 20 }}>
                <T v="display">Nothing to watch yet.</T>
                <T v="body" c={t.ink2}>Follow friends to see what they’ve shaken on in public. Watch the big ones and you’ll hear the second they’re settled.</T>
                <Btn label="Find friends" kind="ink" onPress={() => router.push('/friends')} style={{ alignSelf: 'flex-start' }} />
              </View>
            ) : (
              <View style={{ gap: 6 }}>
                <Press onPress={() => router.push('/friends')} scaleTo={0.99} style={[st.find, { borderColor: t.line }]} accessibilityLabel="Find friends">
                  <Search color={t.ink2} />
                  <T v="bodyStrong" c={t.ink2} style={{ flex: 1 }}>Find friends</T>
                </Press>
                <View>{feed.map((c, i) => <FeedRow key={c.id} c={c} first={i === 0} />)}</View>
              </View>
            )}
          </ScrollView>
        ))}
      </ScrollView>
      </View>
      </GestureDetector>

      <View style={[st.fabWrap, { bottom: ins.bottom + 14 }]} pointerEvents="box-none">
        <Press onPress={() => router.push('/new')} style={[st.fab, { backgroundColor: t.brand }]} accessibilityLabel="New">
          <Text style={st.fabText}>New</Text>
          <Plus color="#FFFFFF" />
        </Press>
      </View>
    </View>
  );
}

/** The Groups tab: your groups, busiest first, and a way to start one. */
function GroupsPage({ groups, grabs, invites, onAnswer }: {
  groups: GroupSummary[] | null; grabs: Card[]; invites: GroupInviteIn[]; onAnswer: (groupId: string, join: boolean) => void;
}) {
  const t = useTheme();
  if (groups === null) return <T v="mono" c={t.ink3}>loading…</T>;
  return (
    <View style={{ gap: 14 }}>
      {invites.map((i) => (
        // Nobody's put in a group without saying yes.
        <View key={i.group_id} style={[st.invite, { borderColor: t.brand }]}>
          <T v="mono" c={t.brand}>{i.invited_by?.name.split(' ')[0] ?? 'Someone'} invited you</T>
          <T v="h1">{i.name}</T>
          <T v="small" c={t.ink2}>{i.members} {i.members === 1 ? 'person' : 'people'} in it</T>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
            <Btn label="Join" kind="brand" style={{ flex: 1 }} onPress={() => onAnswer(i.group_id, true)} />
            <Btn label="No thanks" kind="outline" style={{ flex: 1 }} onPress={() => onAnswer(i.group_id, false)} />
          </View>
        </View>
      ))}
      <View style={st.groupsHead}>
        <T v="display">Groups</T>
        <Btn label="New group" kind="ink" onPress={() => router.push('/groups/new')} />
      </View>
      <Press onPress={() => router.push('/groups/join')} scaleTo={0.99} style={[st.find, { borderColor: t.line }]} accessibilityLabel="Join with code">
        <T v="bodyStrong" c={t.ink2} style={{ flex: 1 }}>Got an invite code? Join with code</T>
        <T v="bodyStrong" c={t.brand}>Join</T>
      </Press>
      {groups.length === 0 ? (
        <View style={{ gap: 10 }}>
          <T v="body" c={t.ink2}>Make a group for the people you always go back and forth with. What’s in a group stays in the group, and you can throw a challenge out to everyone: first to shake takes it.</T>
        </View>
      ) : (
        <View>
          {groups.map((g, i) => {
            const open = grabs.filter((c) => c.group_id === g.id);
            return (
              <View key={g.id}>
                <GroupRow g={g} first={i === 0} />
                {open.length ? (
                  // What's up for grabs in this group, right under it.
                  <View style={[st.groupGrabs, { borderLeftColor: t.brand }]}>
                    {open.map((c, j) => <OpenBetRow key={c.id} c={c} first={j === 0} showGroup={false} />)}
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

type Only = 'live' | 'owed' | 'owe';
const ONLY_TITLE: Record<Only, string> = { live: 'Live', owed: 'Owed to you', owe: 'You owe' };

/** The top of the ledger: your record and where things stand, as figures. Live / Owed you / You owe are tappable filters. */
function Balance({ w, l, live, owed, owe, only, onPick }: {
  w: number; l: number; live: number; owed: number; owe: number; only: Only | null; onPick: (k: Only | null) => void;
}) {
  const t = useTheme();
  const cols: [string, string, Only | null, number, string?][] = [
    ['Record', `${w}–${l}`, null, 0],
    ['Live', String(live), 'live', live],
    ['Owed you', String(owed), 'owed', owed, owed ? t.good : undefined],
    ['You owe', String(owe), 'owe', owe, owe ? t.bad : undefined],
  ];
  return (
    <View style={[st.balance, { borderTopColor: t.ink, borderBottomColor: t.line }]}>
      {cols.map(([label, n, k, count, c], i) => {
        const on = !!k && only === k;
        const style = [st.balCol, i > 0 && { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: t.line, paddingLeft: 12 }];
        const body = (
          <>
            <Text style={[st.balNum, { color: c ?? t.ink }]}>{n}</Text>
            <Text style={[st.balLabel, { color: on ? t.ink : t.ink3 }, on && st.balOn]}>{label}</Text>
          </>
        );
        return k && count > 0 ? (
          <Press key={label} flex={1} style={style} scaleTo={0.96} onPress={() => onPick(on ? null : k)}
            accessibilityLabel={on ? `Showing ${label}. Tap to show all` : `Show only ${label}`}>
            {body}
          </Press>
        ) : (
          <View key={label} style={style}>{body}</View>
        );
      })}
    </View>
  );
}

/** A ledger heading: small caps-style label and a count, over a rule. */
function LedgerHead({ title, note, onNote }: { title: string; note?: string; onNote?: () => void }) {
  const t = useTheme();
  return (
    <View style={[st.secHead, { borderBottomColor: t.ink }]}>
      <Text style={[st.secTitle, { color: t.ink }]}>{title}</Text>
      {note && onNote ? (
        <Press onPress={onNote} accessibilityLabel={note}><Text style={[st.secNote, st.secLink, { color: t.ink }]}>{note}</Text></Press>
      ) : note ? <Text style={[st.secNote, { color: t.ink3 }]}>{note}</Text> : null}
    </View>
  );
}

function Section({ title, items }: { title: string; items: BetView[] }) {
  if (!items.length) return null;
  return (
    <View>
      <LedgerHead title={title} note={String(items.length)} />
      {items.map((v, i) => <BetRow key={v.bet.id} v={v} first={i === 0} />)}
    </View>
  );
}

function Empty() {
  const t = useTheme();
  return (
    <View style={{ gap: 18, paddingTop: 24 }}>
      <Text style={[st.big, { color: t.ink }]}>Nothing on the books.</Text>
      <T v="body" c={t.ink2}>
        Next time a friend says “no way,” put it on the record. Write it down and say what the loser owes.
        They shake their phone to accept, and it stays on both your ledgers until it’s settled.
      </T>
    </View>
  );
}

const st = StyleSheet.create({
  groupGrabs: { borderLeftWidth: 3, paddingLeft: 12, marginBottom: 8 },
  invite: { borderWidth: 2, borderRadius: radius.md, padding: 16, gap: 4 },
  groupsHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  bar: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 10 },
  tabs: { flexDirection: 'row', gap: 20, alignItems: 'center' },
  tabBtn: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 44 },
  tab: { fontFamily: font.black, fontSize: 26, letterSpacing: -0.42 },
  find: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1.5, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  nudge: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5, borderRadius: radius.md, paddingHorizontal: 16, paddingVertical: 14 },
  secHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', borderBottomWidth: 2, paddingBottom: 5 },
  secTitle: { fontFamily: font.semi, fontSize: 15, letterSpacing: -0.1 },
  secNote: { fontFamily: font.med, fontSize: 13, fontVariant: ['tabular-nums'] },
  secLink: { fontFamily: font.semi, textDecorationLine: 'underline' },
  balance: { flexDirection: 'row', borderTopWidth: 2, borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 10 },
  balCol: { flex: 1, gap: 1 },
  balNum: { fontFamily: font.black, fontSize: 22, lineHeight: 26, letterSpacing: -0.4, fontVariant: ['tabular-nums'] },
  balLabel: { fontFamily: font.med, fontSize: 12 },
  balOn: { textDecorationLine: 'underline', fontFamily: font.semi },
  fabWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  fab: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 52, paddingHorizontal: 24, borderRadius: radius.pill,
    shadowColor: '#000000', shadowOpacity: 0.18, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  fabText: { fontFamily: font.heavy, fontSize: 17, color: '#FFFFFF', letterSpacing: -0.14 },
  big: { fontFamily: font.black, fontSize: 52, lineHeight: 56, letterSpacing: -1.22 },
});
