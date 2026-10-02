import { useCallback, useState } from 'react';
import { Alert, Platform, StyleSheet, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { api } from '@/lib/api';
import { useTheme } from '@/lib/theme';
import type { Balance, GroupDetail, Pool } from '@/lib/types';
import { openVenmo } from '@/lib/venmo';
import { useSession } from '@/state/session';
import { FeedRow } from '@/components/FeedRow';
import { Leaderboard } from '@/components/Leaderboard';
import { OpenBetRow } from '@/components/OpenBetRow';
import { PoolRow } from '@/components/PoolRow';
import { NavButton, Screen } from '@/components/Screen';
import { Avatar, Btn, Press, T } from '@/components/ui';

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

/** One group: what's up for grabs, the group's bets and board, and who's in it. */
export default function GroupPage() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useSession();
  const [g, setG] = useState<GroupDetail | null | undefined>(undefined);
  const [pools, setPools] = useState<Pool[]>([]);
  const [balances, setBalances] = useState<Balance[]>([]);
  const [err, setErr] = useState('');

  const load = useCallback(() => {
    api.groupView(id).then(setG).catch(() => setG(null));
    api.groupPools(id).then(setPools).catch(() => {});
    api.groupBalances(id).then(setBalances).catch(() => {});
  }, [id]);
  useFocusEffect(load);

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
          if (await confirm(`Leave ${g.name}?`, owner ? 'The longest-standing member becomes the owner. Your open bets here come down.' : 'Your open bets here come down.', 'Leave'))
            await act(() => api.leaveGroup(g.id), () => router.back());
        },
      },
      ...(owner ? [{
        text: 'Delete group', destructive: true, run: async () => {
          if (await confirm(`Delete ${g.name}?`, 'Open bets come down, and the group’s bets become private between the two people in each.', 'Delete'))
            await act(() => api.deleteGroup(g.id), () => router.back());
        },
      }] : []),
    ]);

  const removeMember = async (m: { id: string; name: string }) => {
    if (await confirm(`Remove ${m.name.split(' ')[0]}?`, `They’ll leave ${g.name}. Their open bets here come down.`, 'Remove'))
      await act(() => api.removeFromGroup(g.id, m.id));
  };

  return (
    <Screen
      footer={
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Btn label="Throw out a bet" kind="brand" style={{ flex: 1 }}
            onPress={() => router.push({ pathname: '/new', params: { group: g.id, gname: g.name } })} />
          <Btn label="Everyone picks" kind="ink" style={{ flex: 1 }}
            onPress={() => router.push({ pathname: '/pools/new', params: { group: g.id, gname: g.name } })} />
        </View>
      }
    >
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
            {g.members.length} {g.members.length === 1 ? 'person' : 'people'}{g.muted ? ' · muted' : ''}
          </T>
        </View>
        {err ? <T v="small" c={t.bad}>{err}</T> : null}
      </View>

      <View style={{ marginTop: 26 }}>
        <View style={st.head}>
          <T v="h1" c={g.open.length ? t.brand : t.ink}>Up for grabs</T>
          <T v="mono" c={t.ink3}>first to shake takes it</T>
        </View>
        {g.open.length ? (
          g.open.map((c, i) =>
            c.maker.id === session?.userId ? (
              <FeedRow key={c.id} c={c} first={i === 0} />
            ) : (
              <OpenBetRow key={c.id} c={c} first={i === 0} showGroup={false} />
            ),
          )
        ) : (
          <T v="body" c={t.ink2} style={{ marginTop: 8 }}>Nothing open. Throw one out and everyone in here gets a ping.</T>
        )}
      </View>

      {balances.length ? (
        // Settle up: what's still owed between you and each person here (1v1 bets in the group + pools).
        <View style={{ marginTop: 30 }}>
          <T v="h1">Settle up</T>
          {balances.map((b, i) => {
            const theyOwe = b.net > 0;
            const amt = `$${Math.abs(b.net) % 1 ? Math.abs(b.net).toFixed(2) : Math.abs(b.net)}`;
            const fname = b.person.name.split(' ')[0];
            return (
              <View key={b.person.id} style={[st.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line }]}>
                <Avatar name={b.person.name} seed={b.person.id} image={b.person.avatar_url} size={40} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T v="h2" c={b.net === 0 ? t.ink : theyOwe ? t.good : t.bad} lines={1}>
                    {b.net === 0 ? `You and ${fname}` : theyOwe ? `${fname} owes you ${amt}` : `You owe ${fname} ${amt}`}
                  </T>
                  {b.things ? <T v="mono" c={t.ink3}>+ {b.things} non-cash {b.things === 1 ? 'bet' : 'bets'} to settle</T> : null}
                </View>
                {b.net < 0 && b.venmo ? (
                  <Btn label="Venmo" kind="ink" onPress={() => openVenmo({ handle: b.venmo!, amount: -b.net, note: `Shake On It: settling up in ${g.name}` })} />
                ) : null}
              </View>
            );
          })}
          <T v="small" c={t.ink3} style={{ marginTop: 6 }}>Netted across your bets and pools in this group. Mark each one paid on its own page.</T>
        </View>
      ) : null}

      <View style={{ marginTop: 30 }}>
        <View style={st.head}>
          <T v="h1">Pools</T>
          <T v="mono" c={t.ink3}>everyone picks</T>
        </View>
        {pools.length ? (
          pools.map((p, i) => <PoolRow key={p.id} p={p} first={i === 0} showGroup={false} />)
        ) : (
          <T v="body" c={t.ink2} style={{ marginTop: 8 }}>No pools yet. Start a pick’em or an over/under and the whole group plays.</T>
        )}
      </View>

      <View style={{ marginTop: 30 }}>
        <T v="h1">Bets</T>
        {g.bets.length ? (
          g.bets.map((c, i) => <FeedRow key={c.id} c={c} first={i === 0} />)
        ) : (
          <T v="body" c={t.ink2} style={{ marginTop: 8 }}>No bets yet. Bets you make in here only this group can see.</T>
        )}
      </View>

      <View style={{ marginTop: 30, gap: 14 }}>
        <T v="h1">Board</T>
        <Leaderboard groupId={g.id} />
      </View>

      <View style={{ marginTop: 30 }}>
        <T v="h1">People</T>
        {g.members.map((m, i) => (
          <Press key={m.id} haptic={false} scaleTo={0.99}
            onPress={() => (m.id === session?.userId ? router.push('/me') : router.push({ pathname: '/user/[id]', params: { id: m.id } }))}
            style={[st.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line }]}>
            <Avatar name={m.name} seed={m.id} image={m.avatar_url} size={40} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <T v="h2" lines={1}>{m.id === session?.userId ? 'You' : m.name}</T>
              {m.role === 'owner' ? <T v="mono" c={t.ink3}>owner</T> : null}
            </View>
            {owner && m.id !== session?.userId ? (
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
    </Screen>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  more: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  faces: { flexDirection: 'row', alignItems: 'center' },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
});
