import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { ago, stakesLine, timeLeft } from '@/lib/bets';
import { useTheme } from '@/lib/theme';
import type { Card } from '@/lib/types';
import { Avatar, Press, T } from './ui';

const first = (n?: string) => (n ?? 'Someone').split(' ')[0];

/** What a friend's bet says to a spectator: who's against whom, where it stands, and what's riding on it. */
export function status(c: Card): { text: string; tone: 'live' | 'good' | 'muted' | 'brand' } {
  const m = first(c.maker.name), k = first(c.taker?.name);
  const winner = c.outcome === 'maker' ? m : c.outcome === 'taker' ? k : null;
  if (c.open && !c.taker) {
    return c.status === 'offered'
      ? { text: `${m} threw it out · ${timeLeft(c.open_until)}`, tone: 'brand' }
      : { text: `${m} threw it out · nobody took it`, tone: 'muted' };
  }
  switch (c.status) {
    case 'live': return { text: `${m} vs ${k} · live`, tone: 'live' };
    case 'called': return { text: `${m} vs ${k} · result called`, tone: 'brand' };
    case 'disputed': return { text: `${m} vs ${k} · disputed`, tone: 'brand' };
    case 'owed': case 'paying': return { text: `${winner} won · waiting on payment`, tone: 'good' };
    case 'paid': return { text: `${winner} won · paid up`, tone: 'muted' };
    case 'push': return { text: `${m} vs ${k} · push`, tone: 'muted' };
    default: return { text: `${m} vs ${k}`, tone: 'muted' };
  }
}

export function FeedRow({ c, first: isFirst }: { c: Card; first?: boolean }) {
  const t = useTheme();
  const s = status(c);
  const col = { live: t.live, good: t.good, muted: t.ink3, brand: t.brand }[s.tone];
  const social = [c.watchers ? `${c.watchers} watching` : null, c.comments ? `${c.comments} ${c.comments === 1 ? 'reply' : 'replies'}` : null]
    .filter(Boolean).join('  ·  ');

  return (
    <Press
      onPress={() => router.push({ pathname: '/bet/[id]', params: { id: c.id } })}
      scaleTo={0.985}
      style={[st.row, !isFirst && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line }]}
      accessibilityLabel={`${s.text}: ${c.terms}`}
    >
      <View style={st.pair}>
        <Avatar name={c.maker.name} seed={c.maker.id} image={c.maker.avatar_url} size={34} />
        <View style={[st.second, { borderColor: t.bg }]}>
          <Avatar name={c.taker?.name ?? '?'} seed={c.taker?.id ?? 'x'} image={c.taker?.avatar_url} size={34} />
        </View>
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <View style={st.top}>
          <T v="bodyStrong" c={col} lines={1} style={{ flexShrink: 1 }}>{s.text}</T>
          <T v="mono" c={t.ink3}>{ago(c.updated_at)}</T>
        </View>
        <T v="betSm" lines={3}>{c.terms}</T>
        <T v="mono" c={t.ink3} lines={1}>{stakesLine(c).toLowerCase()}{social ? `  ·  ${social}` : ''}</T>
      </View>
    </Press>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', gap: 14, paddingVertical: 16, alignItems: 'flex-start' },
  pair: { width: 52, height: 52 },
  second: { position: 'absolute', right: 0, bottom: 0, borderWidth: 3, borderRadius: 30 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
});
