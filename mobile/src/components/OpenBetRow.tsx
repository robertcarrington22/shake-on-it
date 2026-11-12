import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { asMoney, loserOwes, timeLeft } from '@/lib/bets';
import { font, useTheme } from '@/lib/theme';
import type { Card } from '@/lib/types';
import { Avatar, Press, T } from './ui';
import { GroupsIcon } from './icons';

/**
 * An open bet someone threw out to one of your groups, from the side you'd take:
 * "you'd risk $30 to win $10". Tap to see it and shake on it.
 */
export function OpenBetRow({ c, first, showGroup = true }: { c: Card; first?: boolean; showGroup?: boolean }) {
  const t = useTheme();
  const maker = c.maker.name.split(' ')[0];
  const risk = asMoney(c.taker_stakes ?? c.stakes);
  const win = asMoney(c.stakes);
  const money = c.taker_stakes ? `you’d risk ${risk} to win ${win}` : loserOwes(win);
  return (
    <Press
      onPress={() => router.push({ pathname: '/bet/[id]', params: { id: c.id } })}
      scaleTo={0.985}
      style={[st.row, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line }]}
      accessibilityLabel={`${maker} threw out a bet: ${c.terms}. ${money}`}
    >
      <Avatar name={c.maker.name} seed={c.maker.id} image={c.maker.avatar_url} size={42} />
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        {showGroup && c.group_name ? (
          // Which group it's in, at a glance.
          <View style={[st.tag, { backgroundColor: t.brand + '1A' }]}>
            <GroupsIcon color={t.brand} size={14} on />
            <T v="mono" c={t.brand} lines={1} style={{ fontFamily: font.bold }}>{c.group_name}</T>
          </View>
        ) : null}
        <T v="bodyStrong" c={t.brand} lines={1}>{maker} threw out</T>
        <T v="betSm" lines={3}>{c.terms}</T>
        <T v="mono" c={t.ink3} lines={1}>
          {(c.max_takers ?? 1) > 1 ? `${(c.max_takers ?? 1) - (c.taken_count ?? 0)} of ${c.max_takers} spots left · ` : ''}{money.toLowerCase()}{c.odds_line ? ` · ${c.odds_line.startsWith('+') ? '-' : '+'}${c.odds_line.slice(1)}` : ''} · {timeLeft(c.open_until)}
        </T>
      </View>
      {c.i_took ? (
        <View style={[st.take, { backgroundColor: t.sunk }]}>
          <T v="bodyStrong" c={t.ink2} style={{ fontFamily: font.heavy }}>You’re in</T>
        </View>
      ) : (
        <View style={[st.take, { backgroundColor: t.brand }]}>
          <T v="bodyStrong" c="#FFFFFF" style={{ fontFamily: font.heavy }}>Take it</T>
        </View>
      )}
    </Press>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, paddingVertical: 16, alignItems: 'center' },
  take: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, maxWidth: '100%' },
});
