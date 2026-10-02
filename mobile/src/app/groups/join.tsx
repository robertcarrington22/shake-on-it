import { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { api } from '@/lib/api';
import { useTheme } from '@/lib/theme';
import { NavButton, Screen } from '@/components/Screen';
import { Btn, Field, T } from '@/components/ui';

/** Join a group with the 6-character code from an invite link (also opened by shakeonit://groups/join?c=CODE). */
export default function JoinGroup() {
  const t = useTheme();
  const { c } = useLocalSearchParams<{ c?: string }>();
  const [code, setCode] = useState((c ?? '').toUpperCase());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const clean = code.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 6);

  const join = async () => {
    setErr('');
    setBusy(true);
    try {
      const id = await api.joinGroup(clean);
      router.replace({ pathname: '/groups/[id]', params: { id } });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen footer={<Btn label="Join group" kind="brand" big disabled={clean.length !== 6} loading={busy} onPress={join} />}>
      <NavButton kind="close" />
      <View style={{ marginTop: 22, gap: 18 }}>
        <View style={{ gap: 6 }}>
          <T v="display">Join a group</T>
          <T v="body" c={t.ink2}>Enter the 6-character code from the invite link.</T>
        </View>
        <Field label="invite code" value={clean} onChangeText={setCode} placeholder="HOOS42" autoCapitalize="characters"
          autoCorrect={false} maxLength={8} big autoFocus accessibilityLabel="Invite code" />
        {err ? <T v="small" c={t.bad}>{err}</T> : null}
      </View>
    </Screen>
  );
}
