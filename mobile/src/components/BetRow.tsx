import { useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { dueLabel, entryDate, ledgerStake, type View as BetView } from '@/lib/bets';
import { field, font, useTheme } from '@/lib/theme';
import { useData } from '@/state/data';
import { Press } from './ui';
import { GroupsIcon, Lock } from './icons';
import { InvisibleInk } from './InvisibleInk';

/**
 * One of your bets as a ledger entry (Dec 3, 2026): the date in the margin, then who and where it stands,
 * the bet, and what's on the line. No avatar, no card: rows are ruled lines on the page.
 */
export function BetRow({ v, first }: { v: BetView; first?: boolean }) {
  const t = useTheme();
  const { nameFor } = useData();
  const f = field(t, v);
  const statusColor = v.closed ? t.ink3 : f.bg === t.ink || f.bg === t.sunk || f.bg === t.live ? t.ink2 : f.bg;
  const them = nameFor(v.theirPhone, v.theirId).split(' ')[0];
  const due = v.bet.status === 'offered' || v.bet.status === 'live' ? dueLabel(v.bet.settle_by, v.bet.settle_label) : null;
  const owed = ['owed', 'paying', 'paid'].includes(v.bet.status);
  const stake = owed ? ledgerStake({ stakes: v.owedNow, taker_stakes: null }) : ledgerStake(v.bet, v.myOutcome, them);
  const ink = v.closed ? t.ink2 : t.ink;
  // A swipe across invisible ink reveals it; the tap that ends the swipe shouldn't open the bet.
  const rubbedAt = useRef(0);

  return (
    <Press
      onPress={() => { if (Date.now() - rubbedAt.current > 600) router.push({ pathname: '/bet/[id]', params: { id: v.bet.id } }); }}
      scaleTo={0.99}
      style={[st.row, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line }]}
      accessibilityLabel={`${v.line}: ${v.bet.terms}`}
    >
      <Text style={[st.date, { color: t.ink3 }]}>{entryDate(v.bet.created_at)}</Text>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <View style={st.top}>
          <Text style={[st.status, { color: statusColor }]} numberOfLines={1}>{v.line}</Text>
          {v.bet.visibility === 'private' ? (
            <View accessibilityLabel="Private"><Lock color={t.ink3} /></View>
          ) : v.bet.visibility === 'group' && v.bet.group_name ? (
            <View style={st.group} accessibilityLabel={`Only ${v.bet.group_name} can see this`}>
              <GroupsIcon color={t.ink3} size={13} />
              <Text style={[st.meta, { color: t.ink3 }]} numberOfLines={1}>{v.bet.group_name}</Text>
            </View>
          ) : null}
        </View>
        {v.bet.visibility === 'private' ? (
          // Private bets stay in invisible ink in lists: swipe across to peek, tap to open the bet.
          <InvisibleInk text={v.bet.terms} style={st.terms} color={ink} hidden lines={2} onRub={() => { rubbedAt.current = Date.now(); }} />
        ) : (
          <Text style={[st.terms, { color: ink }]} numberOfLines={2}>{v.bet.terms}</Text>
        )}
        <Text style={[st.meta, { color: v.overdue ? t.bad : t.ink3 }]} numberOfLines={1}>
          {stake}{due ? `  ·  ${due}` : ''}
        </Text>
      </View>
    </Press>
  );
}

export const ledgerRow = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, paddingVertical: 12, alignItems: 'flex-start' },
  date: { width: 46, fontFamily: font.ledger, fontSize: 11, lineHeight: 18, letterSpacing: 0.2, fontVariant: ['tabular-nums'] },
  status: { fontFamily: font.semi, fontSize: 13.5, lineHeight: 18, flexShrink: 1 },
  terms: { fontFamily: font.semi, fontSize: 17, lineHeight: 21, letterSpacing: -0.15 },
  meta: { fontFamily: font.med, fontSize: 13, lineHeight: 17 },
});

const st = StyleSheet.create({
  ...ledgerRow,
  top: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  group: { flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 1 },
});
