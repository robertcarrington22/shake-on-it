import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { asMoney, timeLeft } from '@/lib/bets';
import { font, useTheme } from '@/lib/theme';
import type { Pool } from '@/lib/types';
import { Press, T } from './ui';
import { GroupsIcon } from './icons';

/** What a pool says at a glance: open for picks, waiting on a call, or who won. */
export function poolStatus(p: Pool): { text: string; hot: boolean } {
  const won = p.winning_idx !== null ? p.options.find((o) => o.idx === p.winning_idx)?.label : null;
  switch (p.status) {
    case 'open': return { text: p.my_pick === null ? 'Make your pick' : `You picked ${p.options.find((o) => o.idx === p.my_pick)?.label}`, hot: p.my_pick === null };
    case 'locked': return { text: 'Picks locked · waiting on the call', hot: false };
    case 'called': return { text: `Called: ${won ?? 'no contest'} · 24h to dispute`, hot: false };
    case 'disputed': return { text: 'Disputed · waiting on a new call', hot: true };
    case 'settled': return { text: `${won} won`, hot: false };
    default: return { text: 'No contest', hot: false };
  }
}

/** A group-wide bet in a list: "Pick'em in UVA Group · Who wins Saturday?". */
export function PoolRow({ p, first, showGroup = true }: { p: Pool; first?: boolean; showGroup?: boolean }) {
  const t = useTheme();
  const s = poolStatus(p);
  const kind = p.kind === 'overunder' ? 'Over/under' : 'Pick’em';
  const open = p.status === 'open';
  return (
    <Press
      onPress={() => router.push({ pathname: '/pools/[id]', params: { id: p.id } })}
      scaleTo={0.985}
      style={[st.row, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line }]}
      accessibilityLabel={`${kind}: ${p.question}. ${s.text}`}
    >
      <View style={[st.badge, { backgroundColor: s.hot ? t.brand : t.sunk }]}>
        <GroupsIcon color={s.hot ? '#FFFFFF' : t.ink2} size={22} on={s.hot} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <T v="bodyStrong" c={s.hot ? t.brand : t.ink2} lines={1}>
          {kind}{showGroup && p.group_name ? ` in ${p.group_name}` : ''} · {s.text}
        </T>
        <T v="betSm" lines={3}>{p.question}</T>
        <T v="mono" c={t.ink3} lines={1}>
          losers owe {asMoney(p.stake).toLowerCase()} · {p.picks} {p.picks === 1 ? 'pick' : 'picks'}
          {open && p.lock_at ? ` · closes in ${timeLeft(p.lock_at).replace(' left', '')}` : ''}
        </T>
      </View>
      {open && p.my_pick === null ? (
        <View style={[st.cta, { backgroundColor: t.brand }]}>
          <T v="bodyStrong" c="#FFFFFF" style={{ fontFamily: font.heavy }}>Pick</T>
        </View>
      ) : null}
    </Press>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, paddingVertical: 16, alignItems: 'center' },
  badge: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  cta: { borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8 },
});
