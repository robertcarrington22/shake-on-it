import { useCallback, useEffect, useState } from 'react';
import { Alert, Platform, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { api } from '@/lib/api';
import { ago } from '@/lib/bets';
import { groupLink } from '@/lib/invite';
import { FEATURES } from '@/lib/features';
import { messageMenu } from '@/lib/safety';
import { font, useTheme } from '@/lib/theme';
import type { Balance, GroupDetail, GroupMessage, Pool, Season, SeasonLength } from '@/lib/types';
import { openVenmo } from '@/lib/venmo';
import { useSession } from '@/state/session';
import { FeedRow } from '@/components/FeedRow';
import { Leaderboard } from '@/components/Leaderboard';
import { OpenBetRow } from '@/components/OpenBetRow';
import { PoolRow } from '@/components/PoolRow';
import { NavButton, Screen } from '@/components/Screen';
import { Avatar, Btn, Press, T } from '@/components/ui';
import { gripTag } from '@/components/Grip';

type Opt = { text: string; destructive?: boolean; run: () => void | Promise<void> };
/** A native action sheet; the web build walks the options with the browser's confirm. */
function choose(title: string, options: Opt[]) {
  if (Platform.OS === 'web') {
    for (const o of options) if (window.confirm(`${o.text}?`)) return void o.run();
    return;
  }
  Alert.alert(title, undefined, [
    ...options.map((o) => ({ text: o.text, style: o.destructive ? ('destructive' as const) : ('default' as const), onPress: () => void o.run() })),
    { text: 'Cancel', style: 'cancel' as const },
  ]);
}
function confirm(title: string, message: string, action: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title} ${message}`));
  return new Promise((done) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => done(false) },
      { text: action, style: 'destructive', onPress: () => done(true) },
    ]),
  );
}
function ask(title: string, current: string): Promise<string | null> {
  if (Platform.OS === 'web') return Promise.resolve(window.prompt(title, current));
  if (Platform.OS === 'ios') {
    return new Promise((done) =>
      Alert.prompt(title, undefined, [
        { text: 'Cancel', style: 'cancel', onPress: () => done(null) },
        { text: 'Save', onPress: (v?: string) => done(v ?? null) },
      ], 'plain-text', current),
    );
  }
  return Promise.resolve(null);
}


type Section = 'action' | 'chat' | 'board' | 'people';
const SECTIONS: { key: Section; label: string }[] = [
  { key: 'action', label: 'Action' }, { key: 'chat', label: 'Chat' }, { key: 'board', label: 'Board' }, { key: 'people', label: 'People' },
];
const usd = (n: number) => `$${Math.abs(n) % 1 ? Math.abs(n).toFixed(2) : Math.abs(n)}`;
const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

/** One group, in four sections: Action (what's open and owed), Chat, Board (this season + all time), People. */
export default function GroupPage() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, profile } = useSession();
  const [g, setG] = useState<GroupDetail | null | undefined>(undefined);
  const [section, setSection] = useState<Section>('action');
  const [pools, setPools] = useState<Pool[]>([]);
  const [balances, setBalances] = useState<Balance[]>([]);
  const [chat, setChat] = useState<GroupMessage[]>([]);
  const [season, setSeason] = useState<Season | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(() => {
    api.groupView(id).then(setG).catch(() => setG(null));
    api.groupPools(id).then(setPools).catch(() => {});
    api.groupBalances(id).then(setBalances).catch(() => {});
    api.groupSeason(id).then(setSeason).catch(() => {});
    api.groupChat(id).then(setChat).catch(() => {});
  }, [id]);
  useFocusEffect(load);
  // Chat refreshes while you're looking at it.
  useEffect(() => {
    if (section !== 'chat') return;
    const iv = setInterval(() => api.groupChat(id).then(setChat).catch(() => {}), 5000);
    return () => clearInterval(iv);
  }, [section, id]);

  const act = async (fn: () => Promise<unknown>, after?: () => void) => {
    setErr('');
    try { await fn(); after ? after() : load(); } catch (e) { setErr((e as Error).message); }
  };

  if (g === undefined) return <Screen><NavButton /></Screen>;
  if (!g) {
    return (
      <Screen>
        <NavButton />
        <T v="display" style={{ marginTop: 30 }}>This group’s gone</T>
        <T v="body" c={t.ink2} style={{ marginTop: 8 }}>It was deleted, or you’re not in it anymore.</T>
      </Screen>
    );
  }

  const owner = g.role === 'owner';
  const me = session?.userId;
  const menu = () =>
    choose(g.name, [
      { text: 'Add people', run: () => router.push({ pathname: '/groups/new', params: { add: g.id, addName: g.name } }) },
      { text: g.muted ? 'Unmute pings' : 'Mute pings', run: () => act(() => api.muteGroup(g.id, !g.muted)) },
      ...(owner ? [{
        text: 'Rename', run: async () => {
          const n = (await ask('Rename group', g.name))?.trim();
          if (n && n !== g.name) await act(() => api.renameGroup(g.id, n));
        },
      }] : []),
      {
        text: 'Leave group', destructive: true, run: async () => {
          if (await confirm(`Leave ${g.name}?`, owner ? 'The longest-standing member becomes the owner. Your open challenges here come down.' : 'Your open challenges here come down.', 'Leave'))
            await act(() => api.leaveGroup(g.id), () => router.back());
        },
      },
      ...(owner ? [{
        text: 'Delete group', destructive: true, run: async () => {
          if (await confirm(`Delete ${g.name}?`, 'Open challenges come down, and the rest become private between the two people in each.', 'Delete'))
            await act(() => api.deleteGroup(g.id), () => router.back());
        },
      }] : []),
    ]);

  const removeMember = async (m: { id: string; name: string }) => {
    if (await confirm(`Remove ${m.name.split(' ')[0]}?`, `They’ll leave ${g.name}. Their open challenges here come down.`, 'Remove'))
      await act(() => api.removeFromGroup(g.id, m.id));
  };

  const send = async () => {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setErr('');
    try {
      await api.postGroupMessage(g.id, body);
      setDraft('');
      setChat(await api.groupChat(g.id));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setSending(false);
    }
  };

  const shareInvite = () => {
    if (!g.join_code) return;
    const first = (profile?.name ?? '').split(' ')[0] || 'A friend';
    Share.share({ message: `${first} wants you in “${g.name}” on Shake On It. Join with code ${g.join_code}: ${groupLink(g.join_code)}` }).catch(() => {});
  };

  const footer =
    section === 'chat' ? (
      <View style={[st.compose, { borderColor: t.line }]}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder={`Talk to ${g.name}…`}
          placeholderTextColor={t.ink3}
          selectionColor={t.brand}
          maxLength={500}
          returnKeyType="send"
          onSubmitEditing={send}
          style={[st.composeInput, { color: t.ink }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]}
          accessibilityLabel="Message the group"
        />
        <Press onPress={send} disabled={!draft.trim() || sending} accessibilityLabel="Send message">
          <T v="bodyStrong" c={t.brand}>Send</T>
        </Press>
      </View>
    ) : section === 'action' ? (
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Btn label="Throw one out" kind="brand" style={{ flex: 1 }}
          onPress={() => router.push({ pathname: '/new', params: { group: g.id, gname: g.name } })} />
        {FEATURES.pools ? (
          <Btn label="Everyone picks" kind="ink" style={{ flex: 1 }}
            onPress={() => router.push({ pathname: '/pools/new', params: { group: g.id, gname: g.name } })} />
        ) : null}
      </View>
    ) : null;

  return (
    <Screen footer={footer}>
      <View style={st.top}>
        <NavButton />
        <Press onPress={menu} style={[st.more, { backgroundColor: t.surface }]} accessibilityLabel={`${g.name} options`}>
          <T v="bodyStrong">···</T>
        </Press>
      </View>

      <View style={{ marginTop: 20, gap: 10 }}>
        <T v="hero">{g.name}</T>
        <View style={st.faces}>
          {g.members.slice(0, 7).map((m, i) => (
            <View key={m.id} style={{ marginLeft: i ? -10 : 0, borderRadius: 20, borderWidth: 2, borderColor: t.bg }}>
              <Avatar name={m.name} seed={m.id} image={m.avatar_url} size={34} />
            </View>
          ))}
          <T v="mono" c={t.ink3} style={{ marginLeft: 10 }}>
            {g.members.length} {g.members.length === 1 ? 'person' : 'people'}{FEATURES.seasons ? ` · season ${g.season_no ?? 1}` : ''}{g.muted ? ' · muted' : ''}
          </T>
        </View>
        {FEATURES.seasons && g.champion ? <T v="mono" c={t.brand}>👑 {g.champion.name.split(' ')[0]} won season {(g.season_no ?? 2) - 1}</T> : null}
      </View>

      <View style={[st.tabs, { borderBottomColor: t.line }]}>
        {SECTIONS.map((s) => (
          <Press key={s.key} onPress={() => setSection(s.key)} haptic={section !== s.key} accessibilityLabel={s.label}>
            <T v="bodyStrong" c={section === s.key ? t.ink : t.ink3}
              style={[st.tab, { borderBottomColor: section === s.key ? t.brand : 'transparent' }]}>{s.label}</T>
          </Press>
        ))}
      </View>
      {err ? <T v="small" c={t.bad} style={{ marginTop: 10 }}>{err}</T> : null}

      {section === 'action' ? (
        <>
          {FEATURES.groupSettleUp && balances.length ? (
            <View style={{ marginTop: 22 }}>
              <T v="h1">Settle up</T>
              {balances.map((b, i) => {
                const theyOwe = b.net > 0;
                const fname = b.person.name.split(' ')[0];
                return (
                  <View key={b.person.id} style={[st.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line }]}>
                    <Avatar name={b.person.name} seed={b.person.id} image={b.person.avatar_url} size={40} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <T v="h2" c={b.net === 0 ? t.ink : theyOwe ? t.good : t.bad} lines={1}>
                        {b.net === 0 ? `You and ${fname}` : theyOwe ? `${fname} owes you ${usd(b.net)}` : `You owe ${fname} ${usd(b.net)}`}
                      </T>
                      {b.things ? <T v="mono" c={t.ink3}>+ {b.things} {b.things === 1 ? 'thing' : 'things'} to settle</T> : null}
                    </View>
                    {b.net < 0 && b.venmo ? (
                      <Btn label="Venmo" kind="ink" onPress={() => openVenmo({ handle: b.venmo!, amount: -b.net, note: `Shake On It: settling up in ${g.name}` })} />
                    ) : null}
                  </View>
                );
              })}
            </View>
          ) : null}

          {/* Sections only show when there's something in them. */}
          {!g.open.length && !g.bets.length && !(FEATURES.pools && pools.length) ? (
            <T v="body" c={t.ink2} style={{ marginTop: 22 }}>Nothing going on yet. Throw one out and everyone in here gets a ping.</T>
          ) : null}

          {g.open.length ? (
            <View style={{ marginTop: 22 }}>
              <View style={st.head}>
                <T v="h1" c={t.brand}>Up for grabs</T>
                <T v="mono" c={t.ink3}>first to shake takes it</T>
              </View>
              {g.open.map((c, i) => (c.maker.id === me ? <FeedRow key={c.id} c={c} first={i === 0} /> : <OpenBetRow key={c.id} c={c} first={i === 0} showGroup={false} />))}
            </View>
          ) : null}

          {FEATURES.pools ? <View style={{ marginTop: 28 }}>
            <View style={st.head}>
              <T v="h1">Pools</T>
              <T v="mono" c={t.ink3}>everyone picks</T>
            </View>
            {pools.length ? (
              pools.map((p, i) => <PoolRow key={p.id} p={p} first={i === 0} showGroup={false} />)
            ) : (
              <T v="body" c={t.ink2} style={{ marginTop: 8 }}>No pools yet. Start a pick’em or an over/under and the whole group plays.</T>
            )}
          </View> : null}

          {g.bets.length ? (
            <View style={{ marginTop: 28 }}>
              <T v="h1">Challenges</T>
              {g.bets.map((c, i) => <FeedRow key={c.id} c={c} first={i === 0} />)}
            </View>
          ) : null}
        </>
      ) : section === 'chat' ? (
        <View style={{ marginTop: 18, gap: 4 }}>
          {chat.length ? (
            chat.map((m) => {
              const mine = m.author?.id === me;
              return (
                <Press key={m.id} haptic={false} scaleTo={1} onLongPress={() => messageMenu(m, { mine, owner }, load)} style={st.msg}>
                  <Avatar name={m.author?.name ?? '?'} seed={m.author?.id ?? 'x'} image={m.author?.avatar_url} size={32} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T v="bodyStrong">{mine ? 'You' : (m.author?.name ?? 'Someone').split(' ')[0]}  <T v="mono" c={t.ink3}>{ago(m.created_at)}</T></T>
                    <T v="body">{m.body}</T>
                  </View>
                  <Press onPress={() => messageMenu(m, { mine, owner }, load)} haptic={false} style={st.dots} accessibilityLabel="Message options">
                    <T v="bodyStrong" c={t.ink3}>···</T>
                  </Press>
                </Press>
              );
            })
          ) : (
            <T v="body" c={t.ink2}>Quiet in here. Start the trash talk.</T>
          )}
        </View>
      ) : section === 'board' ? (
        <View style={{ marginTop: 22, gap: 26 }}>
          {FEATURES.seasons && season ? (
            <View style={{ gap: 10 }}>
              <View style={st.head}>
                <T v="h1">Season {season.season_no}</T>
                <T v="mono" c={t.ink3}>{season.ends_at ? `ends ${shortDate(season.ends_at)}` : 'ends when the owner says'}</T>
              </View>
              {season.standings.length ? (
                season.standings.map((r, i) => (
                  <View key={r.id} style={[st.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line }]}>
                    <T v="h2" c={i === 0 ? t.brand : t.ink3} style={{ width: 26 }}>{i + 1}</T>
                    <Avatar name={r.name} seed={r.id} image={r.avatar_url} size={36} />
                    <T v="h2" lines={1} style={{ flex: 1 }}>{r.id === me ? 'You' : r.name}</T>
                    <T v="mono" c={t.ink2}>{r.wins} {r.wins === 1 ? 'win' : 'wins'}{r.cash > 0 ? ` · +${usd(r.cash)}` : ''}</T>
                  </View>
                ))
              ) : (
                <T v="body" c={t.ink2}>No wins yet this season. Most wins when it ends takes the crown 👑</T>
              )}
              {owner ? (
                <View style={{ gap: 10, marginTop: 4 }}>
                  <View style={st.wrap}>
                    {(['month', 'quarter', 'manual'] as SeasonLength[]).map((l) => (
                      <Press key={l} onPress={() => act(() => api.setSeasonLength(g.id, l))}
                        style={[st.chip, { borderColor: season.length === l ? t.ink : t.line }, season.length === l && { backgroundColor: t.ink }]}>
                        <T v="bodyStrong" c={season.length === l ? t.bg : t.ink}>{l === 'month' ? 'Monthly' : l === 'quarter' ? 'Every 3 months' : 'I’ll end it'}</T>
                      </Press>
                    ))}
                  </View>
                  <Press onPress={async () => {
                    if (await confirm('End the season now?', 'Whoever has the most wins gets the crown, and a new season starts.', 'End it')) await act(() => api.endSeason(g.id));
                  }} accessibilityLabel="End the season now">
                    <T v="bodyStrong" c={t.ink2} style={{ textDecorationLine: 'underline' }}>End the season now</T>
                  </Press>
                </View>
              ) : null}
            </View>
          ) : null}

          {FEATURES.seasons && season?.past.length ? (
            <View style={{ gap: 8 }}>
              <T v="h1">Champions</T>
              {season.past.map((s) => (
                <View key={s.season_no} style={st.row}>
                  <T v="h2" style={{ width: 26 }}>👑</T>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T v="h2" lines={1}>{s.champion ? (s.champion.id === me ? 'You' : s.champion.name) : 'Nobody'}</T>
                    <T v="mono" c={t.ink3}>season {s.season_no} · {shortDate(s.started_at)}–{shortDate(s.ended_at)} · {s.wins} {s.wins === 1 ? 'win' : 'wins'}</T>
                  </View>
                </View>
              ))}
            </View>
          ) : null}

          <View style={{ gap: 14 }}>
            {FEATURES.seasons ? <T v="h1">All time</T> : null}
            <Leaderboard groupId={g.id} />
          </View>
        </View>
      ) : (
        <View style={{ marginTop: 22 }}>
          {g.join_code ? (
            // The invite link: anyone with it (or the code) can join.
            <View style={[st.invite, { backgroundColor: t.brand }]}>
              <T v="mono" c="rgba(255,255,255,0.8)">invite code</T>
              <Text style={st.code}>{g.join_code}</Text>
              <T v="small" c="#FFFFFF">Anyone with the link or code can join. Groups → Join with code.</T>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                <Btn label="Share invite link" kind="paper" style={{ flex: 1 }} onPress={shareInvite} />
                {owner ? <Btn label="New code" kind="glass" onPress={() => act(() => api.resetJoinCode(g.id))} /> : null}
              </View>
            </View>
          ) : null}
          <View style={{ marginTop: 22 }}>
            <View style={st.head}>
              <T v="h1">People</T>
              <Press onPress={() => router.push({ pathname: '/groups/new', params: { add: g.id, addName: g.name } })} accessibilityLabel="Add people">
                <T v="bodyStrong" c={t.brand}>+ Add from contacts</T>
              </Press>
            </View>
            {g.members.map((m, i) => (
              <Press key={m.id} haptic={false} scaleTo={0.99}
                onPress={() => (m.id === me ? router.push('/me') : router.push({ pathname: '/user/[id]', params: { id: m.id } }))}
                style={[st.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line }]}>
                <Avatar name={m.name} seed={m.id} image={m.avatar_url} size={40} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T v="h2" lines={1}>{m.id === me ? 'You' : m.name}</T>
                  {m.role === 'owner' || gripTag(m.grip) ? (
                    <T v="mono" c={t.ink3}>{[m.role === 'owner' ? 'owner' : '', gripTag(m.grip)].filter(Boolean).join(' · ')}</T>
                  ) : null}
                </View>
                {owner && m.id !== me ? (
                  <Press onPress={() => removeMember(m)} haptic={false} accessibilityLabel={`Remove ${m.name}`}>
                    <T v="small" c={t.ink3}>Remove</T>
                  </Press>
                ) : null}
              </Press>
            ))}
            {g.invited.length ? (
              <T v="mono" c={t.ink3} style={{ marginTop: 8 }}>invited, not on the app yet: {g.invited.join(', ').toLowerCase()}</T>
            ) : null}
          </View>
        </View>
      )}
    </Screen>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  more: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  faces: { flexDirection: 'row', alignItems: 'center' },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  tabs: { flexDirection: 'row', gap: 22, marginTop: 20, borderBottomWidth: StyleSheet.hairlineWidth },
  tab: { paddingBottom: 8, borderBottomWidth: 2.5, fontFamily: font.heavy, fontSize: 17 },
  msg: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', paddingVertical: 8 },
  dots: { paddingHorizontal: 6, paddingVertical: 2 },
  compose: { flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 2 },
  composeInput: { flex: 1, fontFamily: font.semi, fontSize: 16, height: 46, paddingHorizontal: 0, paddingVertical: 0 },
  invite: { borderRadius: 20, padding: 18, gap: 6 },
  code: { fontFamily: font.black, fontSize: 44, letterSpacing: 4, color: '#FFFFFF' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1.5, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
});
