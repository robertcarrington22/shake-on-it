import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { dueLabel, stakesLine, type View as BetView } from '@/lib/bets';
import { field, useTheme } from '@/lib/theme';
import { useData } from '@/state/data';
import { Avatar, Press, T, V } from './ui';
import { GroupsIcon, Lock } from './icons';
import { InvisibleInk } from './InvisibleInk';

/**
 * One of your bets in a list: who and what state in color, the bet in heavy type, the stakes in the ledger face.
 * No card chrome; rows sit on the page separated by hairlines.
 */
export function BetRow({ v, first }: { v: BetView; first?: boolean }) {
  const t = useTheme();
  const { nameFor, imageFor } = useData();
  const openNoTaker = !!v.bet.open && !v.bet.taker_id;
  const name = openNoTaker ? v.bet.group_name ?? 'Group' : nameFor(v.theirPhone, v.theirId);
  const f = field(t, v);
  const statusColor = v.closed ? t.ink3 : f.bg === t.ink ? t.ink2 : f.bg;
  const due = v.bet.status === 'offered' || v.bet.status === 'live' ? dueLabel(v.bet.settle_by, v.bet.settle_label).toLowerCase() : null;
  const money = ['owed', 'paying', 'paid'].includes(v.bet.status) ? v.owedNow : stakesLine(v.bet, v.myOutcome);
  // A swipe across invisible ink reveals it; the tap that ends the swipe shouldn't open the bet.
  const rubbedAt = useRef(0);

  return (
    <Press
      onPress={() => { if (Date.now() - rubbedAt.current > 600) router.push({ pathname: '/bet/[id]', params: { id: v.bet.id } }); }}
      scaleTo={0.985}
      style={[st.row, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line }]}
      accessibilityLabel={`${v.line}: ${v.bet.terms}`}
    >
      <Avatar name={name} seed={v.theirPhone} image={imageFor(v.theirPhone, v.theirId)} size={42} />
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <View style={st.top}>
          <T v="bodyStrong" c={statusColor} lines={1} style={{ flexShrink: 1 }}>{v.line}</T>
          {v.bet.visibility === 'private' ? (
            // Private bets wear a tag so you know at a glance nobody else can see them.
            <View style={[st.tag, { backgroundColor: t.sunk }]} accessibilityLabel="Private bet">
              <Lock color={t.ink2} />
              <T v="mono" c={t.ink2}>private</T>
            </View>
          ) : v.bet.visibility === 'group' && v.bet.group_name ? (
            // Group bets say which group can see them.
            <View style={[st.tag, { backgroundColor: t.sunk, flexShrink: 1 }]} accessibilityLabel={`Only ${v.bet.group_name} can see this`}>
              <GroupsIcon color={t.ink2} size={14} />
              <T v="mono" c={t.ink2} lines={1}>{v.bet.group_name.toLowerCase()}</T>
            </View>
          ) : null}
        </View>
        {v.bet.visibility === 'private' ? (
          // Private bets stay in invisible ink in lists: swipe across to peek, tap to open the bet.
          <InvisibleInk text={v.bet.terms} style={V.betSm} color={v.closed ? t.ink2 : t.ink} hidden lines={3} onRub={() => { rubbedAt.current = Date.now(); }} />
        ) : (
          <T v="betSm" c={v.closed ? t.ink2 : t.ink} lines={3}>{v.bet.terms}</T>
        )}
        <T v="mono" c={v.overdue ? t.bad : t.ink3} lines={1}>
          {money.toLowerCase()}{due ? `  ·  ${due}` : ''}
        </T>
      </View>
    </Press>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', gap: 14, paddingVertical: 16, alignItems: 'flex-start' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
});
