import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { api } from '@/lib/api';
import { font, radius, useTheme } from '@/lib/theme';
import type { BoardWindow, LeaderRow } from '@/lib/types';
import { Avatar, Btn, Press, T } from './ui';

type Board = 'record' | 'cash' | 'pays' | 'action';

const money = (n: number) => `$${n % 1 ? n.toFixed(2) : n}`;
const net = (r: LeaderRow) => r.cash_won - r.cash_lost;
const pct = (r: LeaderRow) => (r.wins + r.losses ? Math.round((100 * r.wins) / (r.wins + r.losses)) : 0);

/**
 * Each board only shows people doing well on it. Nobody appears in the red or at the bottom of a
 * losing list: the board should make people want to bet more, never feel bad for betting.
 */
const BOARDS: Record<Board, {
  label: string;
  eligible: (r: LeaderRow) => boolean;
  sort: (a: LeaderRow, b: LeaderRow) => number;
  value: (r: LeaderRow) => string;
  sub: (r: LeaderRow) => string;
  offBoard: (r: LeaderRow) => string;
}> = {
  record: {
    label: 'Record',
    eligible: (r) => r.wins > 0,
    sort: (a, b) => b.wins - a.wins || pct(b) - pct(a) || a.losses - b.losses,
    value: (r) => `${r.wins}–${r.losses}`,
    sub: (r) => `${pct(r)}% wins`,
    offBoard: () => 'Win a bet to get on the board.',
  },
  cash: {
    label: '$ Won',
    eligible: (r) => net(r) > 0,
    sort: (a, b) => net(b) - net(a),
    value: (r) => `+${money(net(r))}`,
    sub: (r) => `${r.cash_bets} cash ${r.cash_bets === 1 ? 'bet' : 'bets'}`,
    offBoard: () => 'Win a cash bet to get on the board.',
  },
  pays: {
    label: 'Pays up',
    eligible: (r) => r.paid > 0,
    sort: (a, b) => (a.avg_days ?? 99) - (b.avg_days ?? 99) || b.paid - a.paid,
    value: (r) => (r.avg_days !== null && r.avg_days < 0.5 ? 'Same day' : `${r.avg_days}d`),
    sub: (r) => `${r.paid} paid · avg time to pay`,
    offBoard: (r) => (r.debts === 0 ? 'Never owed anyone. Keep it that way.' : 'Pay off a bet to get on the board.'),
  },
  action: {
    label: 'Action',
    eligible: (r) => r.made + r.accepted > 0,
    sort: (a, b) => b.made + b.accepted - (a.made + a.accepted) || b.made - a.made,
    value: (r) => String(r.made + r.accepted),
    sub: (r) => `${r.made} made · ${r.accepted} accepted`,
    offBoard: () => 'Make a bet to get on the board.',
  },
};

export function Leaderboard() {
  const t = useTheme();
  const [board, setBoard] = useState<Board>('record');
  const [win, setWin] = useState<BoardWindow>('recent');
  const [rows, setRows] = useState<LeaderRow[] | null>(null);
  const [err, setErr] = useState('');

  // A new window clears the old error right away, before its fetch lands.
  const [errWin, setErrWin] = useState(win);
  if (errWin !== win) {
    setErrWin(win);
    setErr('');
  }
  useEffect(() => {
    api.leaderboard(win).then(setRows, (e) => {
      setErr((e as Error).message);
      setRows([]);
    });
  }, [win]);

  const cfg = BOARDS[board];
  const ranked = useMemo(() => (rows ?? []).filter(cfg.eligible).sort(cfg.sort), [rows, cfg]);
  const me = rows?.find((r) => r.me);
  const myRank = ranked.findIndex((r) => r.me) + 1;
  const hot = useMemo(() => (rows ?? []).filter((r) => r.streak >= 2).sort((a, b) => b.streak - a.streak)[0], [rows]);
  const friends = (rows?.length ?? 1) - 1;

  if (rows && friends === 0) {
    return (
      <View style={{ gap: 14, paddingTop: 20 }}>
        <T v="display">Your board is empty.</T>
        <T v="body" c={t.ink2}>The board ranks you against the friends you follow. Follow a few and it fills in.</T>
        <Btn label="Find friends" kind="ink" onPress={() => router.push('/friends')} style={{ alignSelf: 'flex-start' }} />
      </View>
    );
  }

  return (
    <View style={{ gap: 22 }}>
      <View style={{ gap: 8 }}>
        <Text style={[st.headline, { color: t.ink }]}>
          {!rows ? ' ' : myRank ? <>You’re <Text style={{ color: t.brand }}>#{myRank}</Text> of {ranked.length}.</> : me ? cfg.offBoard(me) : ''}
        </Text>
        {hot ? (
          <T v="mono" c={t.brand}>hot streak: {hot.me ? 'you' : hot.name.split(' ')[0]}, {hot.streak} wins in a row</T>
        ) : null}
      </View>

      <View style={{ gap: 12 }}>
        <View style={st.switch}>
          {(Object.keys(BOARDS) as Board[]).map((k) => (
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
          {board === 'cash' ? <T v="mono" c={t.ink3}>· net, cash bets only</T> : null}
        </View>
      </View>

      {err ? <T v="small" c={t.bad}>{err}</T> : null}
      {!rows ? (
        <T v="mono" c={t.ink3}>loading…</T>
      ) : ranked.length === 0 ? (
        <T v="body" c={t.ink2}>Nobody’s on this board yet. Settle a bet and you could be first.</T>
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
              <Text style={[st.value, { color: board === 'cash' ? t.good : t.ink }]}>{cfg.value(r)}</Text>
            </Press>
          ))}
        </View>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  headline: { fontFamily: font.black, fontSize: 34, lineHeight: 36, letterSpacing: -1.5 },
  switch: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 6 },
  boardTab: { fontFamily: font.heavy, fontSize: 18, letterSpacing: -0.5, paddingBottom: 4, borderBottomWidth: 2.5 },
  windowRow: { flexDirection: 'row', gap: 14, alignItems: 'center', flexWrap: 'wrap' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 8 },
  rank: { fontFamily: font.black, fontSize: 26, letterSpacing: -1, width: 32, textAlign: 'center', fontVariant: ['tabular-nums'] },
  value: { fontFamily: font.black, fontSize: 22, letterSpacing: -0.8, fontVariant: ['tabular-nums'] },
});
