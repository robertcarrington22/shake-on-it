import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { entryDate, ledgerStake, timeLeft } from '@/lib/bets';
import { FEATURES } from '@/lib/features';
import { font, useTheme } from '@/lib/theme';
import type { Card } from '@/lib/types';
import { Press } from './ui';
import { GroupsIcon } from './icons';
import { ledgerRow } from './BetRow';

/**
 * An open bet someone threw out to one of your groups, as a ledger entry with a "Take it" at the end.
 * Tap to see it and shake on it.
 */
export function OpenBetRow({ c, first, showGroup = true }: { c: Card; first?: boolean; showGroup?: boolean }) {
  const t = useTheme();
  const maker = c.maker.name.split(' ')[0];
  // From the taker's side: what you'd owe first, then what they'd owe.
  const stake = c.taker_stakes ? ledgerStake({ stakes: c.stakes, taker_stakes: c.taker_stakes }, 'taker', maker) : ledgerStake(c);
  const spots = (c.max_takers ?? 1) > 1 ? `${(c.max_takers ?? 1) - (c.taken_count ?? 0)} of ${c.max_takers} spots left  ·  ` : '';
  const odds = FEATURES.money && c.odds_line ? `  ·  ${c.odds_line.startsWith('+') ? '-' : '+'}${c.odds_line.slice(1)}` : '';
  return (
    <Press
      onPress={() => router.push({ pathname: '/bet/[id]', params: { id: c.id } })}
      scaleTo={0.99}
      style={[ledgerRow.row, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line }]}
      accessibilityLabel={`${maker} threw out a challenge: ${c.terms}. ${stake}`}
    >
      <Text style={[ledgerRow.date, { color: t.ink3 }]}>{entryDate(c.created_at)}</Text>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <View style={st.top}>
          <Text style={[ledgerRow.status, { color: t.ink2 }]} numberOfLines={1}>{maker} threw out</Text>
          {showGroup && c.group_name ? (
            <View style={st.group}>
              <GroupsIcon color={t.ink3} size={13} />
              <Text style={[ledgerRow.meta, { color: t.ink3 }]} numberOfLines={1}>{c.group_name}</Text>
            </View>
          ) : null}
        </View>
        <Text style={[ledgerRow.terms, { color: t.ink }]} numberOfLines={2}>{c.terms}</Text>
        <Text style={[ledgerRow.meta, { color: t.ink3 }]} numberOfLines={1}>{spots}{stake}{odds}  ·  {timeLeft(c.open_until)}</Text>
      </View>
      {c.i_took ? (
        <Text style={[st.take, { color: t.ink3 }]}>You’re in</Text>
      ) : (
        <View style={[st.takeBtn, { borderColor: t.ink }]}>
          <Text style={[st.take, { color: t.ink }]}>Take it</Text>
        </View>
      )}
    </Press>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  group: { flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 1 },
  takeBtn: { borderWidth: 1.5, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, marginTop: 14 },
  take: { fontFamily: font.semi, fontSize: 13.5 },
});
