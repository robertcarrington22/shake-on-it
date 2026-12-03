import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { api } from '@/lib/api';
import { landHome } from '@/lib/landing';
import { pretty } from '@/lib/phone';
import { font, radius, useTheme } from '@/lib/theme';
import { useSession } from '@/state/session';
import { NavButton, Screen } from '@/components/Screen';
import { T } from '@/components/ui';

const LEN = 6;

export default function Verify() {
  const t = useTheme();
  const { phone } = useLocalSearchParams<{ phone: string }>();
  const { setProfile } = useSession();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [wait, setWait] = useState(30);
  const input = useRef<TextInput>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  const submit = async (c: string) => {
    setBusy(true);
    setErr('');
    try {
      await api.verifyCode(phone, c);
      const p = await api.myProfile();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      if (p) {
        setProfile(p);
        landHome();
      } else router.replace('/profile');
    } catch (e) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setErr((e as Error).message);
      setCode('');
    } finally {
      setBusy(false);
    }
  };

  const onChange = (s: string) => {
    const digits = s.replace(/\D/g, '').slice(0, LEN);
    setCode(digits);
    if (digits.length === LEN) submit(digits);
  };

  const resend = async () => {
    setWait(30);
    try {
      await api.sendCode(phone);
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  return (
    <Screen scroll={false}>
      <NavButton />
      <View style={{ marginTop: 28, gap: 10 }}>
        <T v="display">Check your texts</T>
        <T v="body" c={t.ink2}>We sent a 6-digit code to {pretty(phone)}.</T>
      </View>

      <Pressable onPress={() => input.current?.focus()} style={st.boxes} accessibilityLabel="Verification code">
        {Array.from({ length: LEN }).map((_, i) => {
          const active = i === code.length && !busy;
          return (
            <View key={i} style={[st.box, { backgroundColor: t.surface, borderColor: active ? t.brand : err ? t.bad : t.line }]}>
              <Text style={[st.digit, { color: t.ink }]}>{code[i] ?? ''}</Text>
            </View>
          );
        })}
        <TextInput
          ref={input}
          value={code}
          onChangeText={onChange}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="sms-otp"
          autoFocus
          maxLength={LEN}
          editable={!busy}
          style={st.hidden}
          caretHidden
        />
      </Pressable>

      {err ? <T v="small" c={t.bad}>{err}</T> : busy ? <T v="small" c={t.ink2}>Checking…</T> : null}

      <View style={{ marginTop: 22, flexDirection: 'row', gap: 18 }}>
        <Pressable onPress={resend} disabled={wait > 0} accessibilityRole="button">
          <T v="bodyStrong" c={wait > 0 ? t.ink3 : t.brand}>{wait > 0 ? `Resend in ${wait}s` : 'Send a new code'}</T>
        </Pressable>
        <Pressable onPress={() => router.back()} accessibilityRole="button">
          <T v="bodyStrong" c={t.ink2}>Wrong number?</T>
        </Pressable>
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  boxes: { flexDirection: 'row', gap: 8, marginTop: 32, marginBottom: 14 },
  box: { flex: 1, minWidth: 0, aspectRatio: 0.82, maxWidth: 60, borderRadius: radius.md, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  digit: { fontFamily: font.black, fontSize: 30, letterSpacing: -0.35 },
  hidden: { position: 'absolute', opacity: 0, width: 1, height: 1 },
});
