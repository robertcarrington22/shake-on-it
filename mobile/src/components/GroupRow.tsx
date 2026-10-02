import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { ago } from '@/lib/bets';
import { font, useTheme } from '@/lib/theme';
import type { GroupSummary } from '@/lib/types';
import { Avatar, Press, T } from './ui';

/** One of your groups: name, the faces in it, and whether anything's up for grabs. */
export function GroupRow({ g, first }: { g: GroupSummary; first?: boolean }) {
  const t = useTheme();
  const extra = g.member_count - g.members.length;
  return (
    <Press
      onPress={() => router.push({ pathname: '/groups/[id]', params: { id: g.id } })}
      scaleTo={0.985}
      style={[st.row, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line }]}
      accessibilityLabel={`${g.name}, ${g.member_count} people${g.open_count ? `, ${g.open_count} up for grabs` : ''}`}
    >
      <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
        <View style={st.top}>
          <T v="h2" lines={1} style={{ flexShrink: 1 }}>{g.name}</T>
          {g.muted ? <T v="mono" c={t.ink3}>muted</T> : null}
        </View>
        <View style={st.faces}>
          {g.members.slice(0, 5).map((m, i) => (
            <View key={m.id} style={{ marginLeft: i ? -10 : 0, borderRadius: 18, borderWidth: 2, borderColor: t.bg }}>
              <Avatar name={m.name} seed={m.id} image={m.avatar_url} size={30} />
            </View>
          ))}
          {extra > 0 ? <T v="mono" c={t.ink3} style={{ marginLeft: 8 }}>+{extra}</T> : null}
        </View>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        {g.open_count ? (
          <View style={[st.pill, { backgroundColor: t.brand }]}>
            <T v="mono" c="#FFFFFF" style={{ fontFamily: font.bold }}>{g.open_count} up for grabs</T>
          </View>
        ) : null}
        <T v="mono" c={t.ink3}>{ago(g.last_at)}</T>
      </View>
    </Press>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 16 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  faces: { flexDirection: 'row', alignItems: 'center' },
  pill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
});
