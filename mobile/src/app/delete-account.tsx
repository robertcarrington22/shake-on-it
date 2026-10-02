import { useState } from 'react';
import { Alert, Platform, View } from 'react-native';
import { router } from 'expo-router';
import { api } from '@/lib/api';
import { disablePushForThisDevice } from '@/lib/push';
import { useTheme } from '@/lib/theme';
import { useSession } from '@/state/session';
import { NavButton, Screen } from '@/components/Screen';
import { Btn, T } from '@/components/ui';

/** Ask once, natively; the web build has no button alerts, so it uses the browser's confirm. */
function confirmDelete(): Promise<boolean> {
  const title = 'Delete your account?';
  const body = 'This can’t be undone.';
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title} ${body}`));
  return new Promise((done) =>
    Alert.alert(title, body, [
      { text: 'Cancel', style: 'cancel', onPress: () => done(false) },
      { text: 'Delete', style: 'destructive', onPress: () => done(true) },
    ]),
  );
}

export default function DeleteAccount() {
  const t = useTheme();
  const { signOut } = useSession();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const go = async () => {
    if (!(await confirmDelete())) return;
    setErr('');
    setBusy(true);
    try {
      await disablePushForThisDevice().catch(() => {});
      await api.deleteAccount();
      await signOut().catch(() => {});
      router.replace('/welcome');
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <Screen footer={<Btn label="Delete my account" kind="ink" big loading={busy} onPress={go} style={{ backgroundColor: t.bad }} />}>
      <NavButton />
      <View style={{ marginTop: 28, gap: 14 }}>
        <T v="display">Delete your account</T>
        <T v="body" c={t.ink2}>This is permanent. Here’s exactly what happens:</T>
        <View style={{ gap: 10, marginTop: 4 }}>
          <Line t="Gone" d="Your profile, photo, phone number, Venmo handle, follows, and trash talk." />
          <Line t="Gone" d="Every bet you made, for everyone in it." />
          <Line t="Anonymous" d="Bets you took stay on the other person’s tab as “Deleted account”, without your name or number." />
          <Line t="Called off" d="Anything still open with you is called off, so nobody owes anybody." />
        </View>
        <T v="small" c={t.ink3}>You can sign up again later with the same number, but you’ll start from scratch.</T>
        {err ? <T v="small" c={t.bad}>{err}</T> : null}
      </View>
    </Screen>
  );
}

function Line({ t: tag, d }: { t: string; d: string }) {
  const t = useTheme();
  return (
    <View style={{ gap: 2 }}>
      <T v="mono" c={t.ink3}>{tag.toLowerCase()}</T>
      <T v="body">{d}</T>
    </View>
  );
}
