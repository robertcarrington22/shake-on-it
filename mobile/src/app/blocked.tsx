import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { api } from '@/lib/api';
import { useTheme } from '@/lib/theme';
import type { PersonLite } from '@/lib/types';
import { NavButton, Screen } from '@/components/Screen';
import { Avatar, Press, T } from '@/components/ui';

/** People you've blocked, with a way back. */
export default function Blocked() {
  const t = useTheme();
  const [people, setPeople] = useState<PersonLite[] | null>(null);

  const load = useCallback(() => { api.myBlocks().then(setPeople, () => setPeople([])); }, []);
  useFocusEffect(load);

  return (
    <Screen>
      <NavButton />
      <View style={{ marginTop: 28, gap: 10 }}>
        <T v="display">Blocked</T>
        <T v="body" c={t.ink2}>People you block can’t challenge you, follow you, or see your trash talk, and you won’t see theirs.</T>
      </View>
      <View style={{ marginTop: 18 }}>
        {people === null ? (
          <T v="mono" c={t.ink3}>loading…</T>
        ) : people.length === 0 ? (
          <T v="body" c={t.ink3}>Nobody. Good vibes only.</T>
        ) : (
          people.map((p, i) => (
            <View key={p.id} style={[st.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line }]}>
              <Avatar name={p.name} seed={p.id} image={p.avatar_url} size={42} />
              <T v="h2" lines={1} style={{ flex: 1 }}>{p.name}</T>
              <Press onPress={async () => { await api.unblock(p.id); load(); }} accessibilityLabel={`Unblock ${p.name}`}>
                <T v="bodyStrong" c={t.brand}>Unblock</T>
              </Press>
            </View>
          ))
        )}
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
});
