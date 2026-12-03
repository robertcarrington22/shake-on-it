import { StyleSheet, View } from 'react-native';
import { useTheme } from '@/lib/theme';
import type { Grip, GripTier } from '@/lib/types';
import { T } from '@/components/ui';

/** Grip: does this person pay what they lose? Only the winner's "got it" counts; see _grip() on the server. */
export const GRIP: Record<GripTier, { emoji: string; label: string; blurb: string }> = {
  firm: { emoji: '🤝', label: 'Firm grip', blurb: 'Comes through fast.' },
  solid: { emoji: '✊', label: 'Solid', blurb: 'Always comes through, sometimes slow.' },
  loose: { emoji: '🫳', label: 'Loose grip', blurb: 'Has one unsettled for over a week.' },
  dead: { emoji: '🐟', label: 'Dead fish', blurb: 'Has one unsettled for over a month.' },
  new: { emoji: '👋', label: 'New hand', blurb: 'Hasn’t settled enough to rate yet.' },
};

/** "usually within a day", or '' when there's nothing paid to go on. */
export function payPace(days: number | null) {
  if (days === null) return '';
  if (days < 0.5) return 'usually same day';
  if (days < 1.5) return 'usually within a day';
  return `usually in ~${Math.round(days)} days`;
}

/** "Paid 11 of 12 · usually within a day". Never dollar amounts. */
export function gripLine(g: Grip) {
  if (!g.debts) return 'Hasn’t lost one yet.';
  const pace = payPace(g.days);
  return `Settled ${g.paid} of ${g.debts}${pace ? ` · ${pace}` : ''}`;
}

/** Inline text for list rows ("🤝 firm grip"). Quiet for new hands, who have nothing to show yet. */
export function gripTag(g?: Grip | null) {
  if (!g || g.tier === 'new') return '';
  return `${GRIP[g.tier].emoji} ${GRIP[g.tier].label.toLowerCase()}`;
}

/** The profile card: badge, blurb, and the paid-of line. */
export function GripCard({ grip, mine }: { grip: Grip; mine?: boolean }) {
  const t = useTheme();
  const g = GRIP[grip.tier];
  const warn = grip.tier === 'loose' || grip.tier === 'dead';
  return (
    <View style={[st.card, { backgroundColor: t.surface, borderColor: warn ? t.bad : t.line }]}>
      <T v="h1">{g.emoji}</T>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <T v="h2" c={warn ? t.bad : t.ink}>{g.label}</T>
        <T v="small" c={t.ink2}>{mine && warn ? 'Settle up and it comes right back.' : g.blurb}</T>
        <T v="mono" c={t.ink3}>{gripLine(grip)}</T>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth },
});
