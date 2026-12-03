import { useEffect, useMemo, useState } from 'react';
import { FEATURES } from '@/lib/features';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { api } from '@/lib/api';
import { font, radius, useTheme } from '@/lib/theme';
import type { BoardScope, BoardWindow, LeaderRow } from '@/lib/types';
import { Avatar, Btn, Press, T } from './ui';

type Board = 'record' | 'pays';

/**
 * Each board only shows people doing well on it. Nobody appears in the red or at the bottom of a
 * losing list: the board should make people want to bet more, never feel bad for betting.
 * No volume board either: nobody gets ranked for how many bets they make.
 * No money board: the record counts wins only (never losses), and nobody is ranked by dollars.
 */
const BOARDS: Record<Board, {
  label: string;
  eligible: (r: LeaderRow) => boolean;
  sort: (a: LeaderRow, b: LeaderRow) => number;
  value: (r: LeaderRow) => string;
  sub: (r: LeaderRow) => string;
}> = {
  record: {
    label: 'Record',
    eligible: (r) => r.wins > 0,
    sort: (a, b) => b.wins - a.wins || b.streak - a.streak,
    value: (r) => `${r.wins}`,
    sub: (r) => `${r.wins === 1 ? 'win' : 'wins'}${r.streak >= 2 ? ` · ${r.streak} in a row` : ''}`,
  },
  pays: {
    label: 'Pays up',
    eligible: (r) => r.paid > 0,
    sort: (a, b) => (a.avg_days ?? 99) - (b.avg_days ?? 99) || b.paid - a.paid,
    value: (r) => (r.avg_days !== null && r.avg_days < 0.5 ? 'Same day' : `${r.avg_days}d`),
    sub: (r) => `${r.paid} paid · avg time to pay`,
  },
};

/** The friends board (you + who you follow) or everyone's, or one group's board when `groupId` is set. */
export function Leaderboard({ groupId }: { groupId?: string } = {}) {
  const t = useTheme();
  const [board, setBoard] = useState<Board>('record');
  const [win, setWin] = useState<BoardWindow>('recent');
  const [scope, setScope] = useState<BoardScope>('friends');
  const global = !groupId && scope === 'global';
  const [rows, setRows] = useState<LeaderRow[] | null>(null);
  const [err, setErr] = useState('');

  // A new window clears the old error right away, before its fetch lands.
  const key = `${win}:${scope}`;
  const [errKey, setErrKey] = useState(key);
  if (errKey !== key) {
    setErrKey(key);
    setErr('');
    setRows(null);
  }
  useEffect(() => {
    api.leaderboard(win, groupId, groupId ? 'friends' : scope).then(setRows, (e) => {
      setErr((e as Error).message);
      setRows([]);
    });
  }, [win, groupId, scope]);

  const cfg = BOARDS[board];
  const ranked = useMemo(() => (rows ?? []).filter(cfg.eligible).sort(cfg.sort), [rows, cfg]);
  const myRank = ranked.findIndex((r) => r.me) + 1;
  const hot = useMemo(() => (rows ?? []).filter((r) => r.streak >= 2).sort((a, b) => b.streak - a.streak)[0], [rows]);
  const friends = (rows?.length ?? 1) - 1;

  const scopeSwitch = groupId ? null : (
    <View style={[st.scope, { backgroundColor: t.sunk }]}>
      {(['friends', 'global'] as BoardScope[]).map((k) => (
        <Press key={k} flex={1} onPress={() => setScope(k)} haptic={scope !== k} style={[st.scopeOpt, scope === k && { backgroundColor: t.ink }]}
          accessibilityLabel={k === 'friends' ? 'Friends board' : 'Everyone board'}>
          <T v="bodyStrong" c={scope === k ? t.bg : t.ink2} center>{k === 'friends' ? 'Friends' : 'Everyone'}</T>
        </Press>
      ))}
    </View>
  );

  if (rows && friends === 0 && !groupId && !global) {
    return (
      <View style={{ gap: 14, paddingTop: 20 }}>
        {scopeSwitch}
        <T v="display">Your board is empty.</T>
        <T v="body" c={t.ink2}>The board ranks you against the friends you follow. Follow a few and it fills in.</T>
        <Btn label="Find friends" kind="ink" onPress={() => router.push('/friends')} style={{ alignSelf: 'flex-start' }} />
      </View>
    );
  }

  return (
    <View style={{ gap: 22 }}>
      {scopeSwitch}
      <View style={{ gap: 8 }}>
        {/* Only a headline when you're on the board; no "win one to get on it" nag. */}
        {myRank ? (
          <Text style={[st.headline, { color: t.ink }]}>
            You’re <Text style={{ color: t.brand }}>#{myRank}</Text> of {ranked.length}{global ? ' on Shake On It' : ''}.
          </Text>
        ) : null}
        {hot ? (
          <T v="mono" c={t.brand}>hot streak: {hot.me ? 'you' : hot.name.split(' ')[0]}, {hot.streak} wins in a row</T>
        ) : null}
      </View>

      <View style={{ gap: 12 }}>
        <View style={st.switch}>
          {(Object.keys(BOARDS) as Board[]).filter((k) => FEATURES.money || k !== 'pays').map((k) => (
            <Press key={k} onPress={() => setBoard(k)} haptic={board !== k} accessibilityLabel={`${BOARDS[k].label} board`}>
              <Text style={[st.boardTab, { color: board === k ? t.ink : t.ink3, borderBottomColor: board === k ? t.brand : 'transparent' }]}>
                {BOARDS[k].label}
              </Text>
            </Press>
          ))}
        </View>
        <View style={st.windowRow}>
          {(['recent', 'all'] as BoardWindow[]).map((w) => (
            <Press key={w} onPress={() => setWin(w)} accessibilityLabel={w === 'recent' ? 'Last 30 days' : 'All time'}>
              <T v="mono" c={win === w ? t.ink : t.ink3} style={win === w ? { textDecorationLine: 'underline' } : undefined}>
                {w === 'recent' ? 'last 30 days' : 'all time'}
              </T>
            </Press>
          ))}
        </View>
      </View>

      {err ? <T v="small" c={t.bad}>{err}</T> : null}
      {!rows ? (
        <T v="mono" c={t.ink3}>loading…</T>
      ) : ranked.length === 0 ? (
        <T v="body" c={t.ink2}>{global ? 'Nobody’s on the global board yet. Settle 3 and you could be first.' : 'Nobody’s on this board yet. Settle one and you could be first.'}</T>
      ) : (
        <View>
          {ranked.map((r, i) => (
            <Press
              key={r.id}
              scaleTo={0.99}
              onPress={() => (r.me ? router.push('/me') : router.push({ pathname: '/user/[id]', params: { id: r.id } }))}
              style={[st.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line },
                r.me && { backgroundColor: t.brand + '14', borderRadius: radius.md, borderTopWidth: 0 }]}
              accessibilityLabel={`Number ${i + 1}, ${r.me ? 'you' : r.name}, ${cfg.value(r)}`}
            >
              <Text style={[st.rank, { color: i === 0 ? t.brand : t.ink3 }]}>{i + 1}</Text>
              <Avatar name={r.name} seed={r.id} image={r.avatar_url} size={42} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <T v="h2" lines={1}>{r.me ? 'You' : r.name}</T>
                <T v="mono" c={t.ink3} lines={1}>{cfg.sub(r)}</T>
              </View>
              <Text style={[st.value, { color: t.ink }]}>{cfg.value(r)}</Text>
            </Press>
          ))}
        </View>
      )}
      {global ? (
        <T v="small" c={t.ink3}>Everyone with 3+ settled. Only wins count, 5 max against any one person. Hide yourself in Settings.</T>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  scope: { flexDirection: 'row', borderRadius: 4, padding: 4 },
  scopeOpt: { borderRadius: 4, paddingVertical: 10 },
  headline: { fontFamily: font.black, fontSize: 34, lineHeight: 36, letterSpacing: -0.52 },
  switch: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 6 },
  boardTab: { fontFamily: font.heavy, fontSize: 18, letterSpacing: -0.17, paddingBottom: 4, borderBottomWidth: 2.5 },
  windowRow: { flexDirection: 'row', gap: 14, alignItems: 'center', flexWrap: 'wrap' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 8 },
  rank: { fontFamily: font.black, fontSize: 26, letterSpacing: -0.35, width: 32, textAlign: 'center', fontVariant: ['tabular-nums'] },
  value: { fontFamily: font.black, fontSize: 22, letterSpacing: -0.28, fontVariant: ['tabular-nums'] },
});
