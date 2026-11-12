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
  const { views, refresh, loading, nameFor } = useData();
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
    // Cash still riding: bets both sides shook that aren't decided yet. A stake that's just an amount
    // ("$25", or "25" from before the money box) counts; dares and dinners don't.
    const cash = (s: string) => (/^\s*\$?\s*\d[\d,]*(\.\d+)?\s*$/.test(s) ? Number(s.replace(/[^\d.]/g, '')) || 0 : 0);
    // Only bets where both sides put up money; if either side owes a thing ("a beer"), the bet is left out entirely.
    const riding = views.filter((v) => ['live', 'called', 'disputed'].includes(v.bet.status) && cash(v.myStake) > 0 && cash(v.theirStake) > 0);
    const risk = riding.reduce((n, v) => n + cash(v.myStake), 0);
    const toWin = riding.reduce((n, v) => n + cash(v.theirStake), 0);
    return {
      risk, toWin,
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
            contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: ins.bottom + 120, gap: 30 }}
            refreshControl={<RefreshControl refreshing={pulling} tintColor={t.brand} onRefresh={onRefresh} />}
            showsVerticalScrollIndicator={false}
          >
            {k === 'yours' ? (
              <>
              {push === 'ask' ? (
                <Press onPress={async () => setPush(await enablePush(true))} scaleTo={0.99} style={[st.nudge, { borderColor: t.line }]}>
                  <T v="bodyStrong" style={{ flex: 1 }}>Get pinged when someone bets you</T>
                  <T v="bodyStrong" c={t.brand}>Turn on</T>
                </Press>
              ) : null}
                {empty ? <Empty /> : (
                  <>
                    <TheTab owed={g.owedToMe} owe={g.iOwe} w={g.w} l={g.l} live={g.live.length} risk={g.risk} toWin={g.toWin} nameFor={nameFor} />
                    <Section title="Your move" accent={t.brand} items={g.yourMove} />
                    {grabs.length || picks.length ? (
                      <View>
                        <View style={st.grabsHead}>
                          <T v="h1" c={t.brand}>Up for grabs</T>
                          <T v="mono" c={t.ink3}>first to shake takes it</T>
                        </View>
                        {grabs.map((c, i) => <OpenBetRow key={c.id} c={c} first={i === 0} />)}
                        {picks.map((p, i) => <PoolRow key={p.id} p={p} first={!grabs.length && i === 0} />)}
                      </View>
                    ) : null}
                    <Section title="Collect" items={g.collect} />
                    <Section title="Live" items={g.live} />
                    <Section title="Waiting on them" items={g.waiting} />
                    <Section title="Done" items={g.done} />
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
                <T v="body" c={t.ink2}>Follow friends to see their public bets here. Watch the big ones and you’ll hear the second they’re settled.</T>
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
        <Press onPress={() => router.push('/new')} style={[st.fab, { backgroundColor: t.brand }]} accessibilityLabel="Make a bet">
          <Plus color="#FFFFFF" />
          <Text style={st.fabText}>Make a bet</Text>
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
          <T v="mono" c={t.brand}>{(i.invited_by?.name.split(' ')[0] ?? 'Someone').toLowerCase()} invited you</T>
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
          <T v="body" c={t.ink2}>Make a group for the people you always bet with. Bets in a group are only for the group, and you can throw a bet out to everyone: first to shake takes it.</T>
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

/** "$20." stays tight; a typed stake gets a colon so the sentence still reads. */
const owedBit = (s: string) => {
  const t = s.trim().replace(/\.$/, '');
  if (t.startsWith('$')) return ` ${t}.`;
  const buys = t.match(/^(?:the )?loser (?:buys|owes) (.+)$/i); // "loser buys the next round" -> "owes you the next round."
  if (buys) return ` ${buys[1]}.`;
  // "loser cooks dinner" -> "You owe Priya. Loser cooks dinner." (a colon would read "you owe: loser cooks").
  if (/^(?:the )?loser\s/i.test(t)) return `. ${t.charAt(0).toUpperCase()}${t.slice(1)}.`;
  return `: ${t.charAt(0).toLowerCase()}${t.slice(1)}.`;
};

const usd = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;

/** The tab, said out loud: who owes whom, in one or two sentences. */
function TheTab({ owed, owe, w, l, live, risk, toWin, nameFor }: {
  owed: BetView[]; owe: BetView[]; w: number; l: number; live: number; risk: number; toWin: number; nameFor: (p: string, id?: string | null) => string;
}) {
  const t = useTheme();
  const lines = [
    ...owed.map((v) => ({ v, el: <><Text style={{ color: t.ink }}>{nameFor(v.theirPhone, v.theirId).split(' ')[0]} owes you</Text><Text style={{ color: t.good }}>{owedBit(v.owedNow)}</Text></> })),
    ...owe.map((v) => ({ v, el: <><Text style={{ color: t.ink }}>You owe {nameFor(v.theirPhone, v.theirId).split(' ')[0]}</Text><Text style={{ color: t.bad }}>{owedBit(v.owedNow)}</Text></> })),
  ];
  const shown = lines.slice(0, 3);
  return (
    <View style={{ gap: 12 }}>
      {shown.length ? (
        shown.map(({ v, el }) => (
          <Press key={v.bet.id} scaleTo={0.99} onPress={() => router.push({ pathname: '/bet/[id]', params: { id: v.bet.id } })}>
            <Text style={st.tabLine}>{el}</Text>
          </Press>
        ))
      ) : null /* nothing owed: no headline, just the stats line */}
      <T v="mono" c={t.ink3}>
        {lines.length > 3 ? `+${lines.length - 3} more  ·  ` : ''}{w}–{l}  ·  {live} live
        {FEATURES.money && risk > 0 ? `  ·  ${usd(risk)} to win ${usd(toWin)}` : ''}
      </T>
    </View>
  );
}

function Section({ title, items, accent }: { title: string; items: BetView[]; accent?: string }) {
  const t = useTheme();
  if (!items.length) return null;
  return (
    <View>
      <View style={st.secHead}>
        <T v="h1" c={accent ?? t.ink}>{title}</T>
        <T v="mono" c={accent ?? t.ink3}>{items.length}</T>
      </View>
      {items.map((v, i) => <BetRow key={v.bet.id} v={v} first={i === 0} />)}
    </View>
  );
}

function Empty() {
  const t = useTheme();
  return (
    <View style={{ gap: 18, paddingTop: 24 }}>
      <Text style={[st.big, { color: t.ink }]}>Wanna bet?</Text>
      <T v="body" c={t.ink2}>
        Next time someone says it, put it on the record. Pick a friend, write the bet, set what it costs.
        They shake their phone to accept, and it sits on both your tabs until it’s paid.
      </T>
    </View>
  );
}

const st = StyleSheet.create({
  groupGrabs: { borderLeftWidth: 3, paddingLeft: 12, marginBottom: 8 },
  invite: { borderWidth: 2, borderRadius: radius.md, padding: 16, gap: 4 },
  grabsHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  groupsHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  bar: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 10 },
  tabs: { flexDirection: 'row', gap: 20, alignItems: 'center' },
  tabBtn: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 44 },
  tab: { fontFamily: font.black, fontSize: 26, letterSpacing: -0.42 },
  find: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1.5, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  nudge: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5, borderRadius: radius.md, paddingHorizontal: 16, paddingVertical: 14 },
  tabLine: { fontFamily: font.black, fontSize: 28, lineHeight: 33, letterSpacing: -0.52 },
  secHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 2 },
  fabWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  fab: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 60, paddingHorizontal: 28, borderRadius: radius.pill,
    shadowColor: '#000000', shadowOpacity: 0.18, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  fabText: { fontFamily: font.heavy, fontSize: 18, color: '#FFFFFF', letterSpacing: -0.14 },
  big: { fontFamily: font.black, fontSize: 52, lineHeight: 56, letterSpacing: -1.22 },
});
