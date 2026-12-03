import { useState } from 'react';
import { Linking, Platform, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { api } from '@/lib/api';
import { legalLink } from '@/lib/invite';
import { toKey, typeAhead } from '@/lib/phone';
import { font, useTheme } from '@/lib/theme';
import { useKeyboardShown } from '@/lib/keyboard';
import { Screen } from '@/components/Screen';
import { Btn, T } from '@/components/ui';
import { Logo } from '@/components/Logo';

export default function Welcome() {
  const t = useTheme();
  const typing = useKeyboardShown();
  const { height } = useWindowDimensions();
  // The keypad takes ~40% of the screen, so the brand steps back while you type: a smaller mark, and no logo on short phones.
  const logo = !typing ? 150 : height >= 760 ? 64 : 0;
  const [raw, setRaw] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const intl = raw.trim().startsWith('+');
  const key = toKey(raw);

  const send = async () => {
    if (!key) return setErr('That doesn’t look like a full phone number.');
    setErr('');
    setBusy(true);
    try {
      await api.sendCode(key);
      router.push({ pathname: '/verify', params: { phone: key } });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      bg={t.brand}
      light
      style={{ flexGrow: 1, justifyContent: 'space-between', gap: 24 }}
      footer={<Btn label="Text me a code" kind="paper" big loading={busy} disabled={!key} onPress={send} />}
    >
      <View style={{ paddingTop: typing ? 8 : 28, gap: typing ? 10 : 14 }}>
        {logo ? <Logo size={logo} /> : null}
        <Text style={[st.mark, typing && st.markSmall]}>{'Shake\non it.'}</Text>
        <Text style={st.tag}>Friendly challenges, on the record.</Text>
      </View>

      <View style={{ gap: 10 }}>
        <T v="mono" c="rgba(255,255,255,0.75)">your number</T>
        <View style={st.row}>
          {!intl ? <Text style={st.cc}>+1</Text> : null}
          <TextInput
            value={raw}
            onChangeText={(s) => setRaw(s.startsWith('+') ? s : typeAhead(s))}
            placeholder="(212) 555-0182"
            placeholderTextColor="rgba(255,255,255,0.45)"
            keyboardType="phone-pad"
            textContentType="telephoneNumber"
            autoComplete="tel"
            autoFocus
            returnKeyType="go"
            onSubmitEditing={send}
            selectionColor="#FFFFFF"
            style={[st.input, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]}
            accessibilityLabel="Phone number"
          />
        </View>
        {err ? <T v="small" c="#FFFFFF" style={{ fontFamily: font.bold }}>{err}</T> : null}
        <T v="small" c="rgba(255,255,255,0.8)">
          Your number is your account. It’s how friends find you, and how challenges find you before you join.
          {api.demo ? ' Demo: any number works, the code is 123456.' : ''}
        </T>
        <T v="small" c="rgba(255,255,255,0.8)">
          By continuing you confirm you’re 18 or older and agree to the{' '}
          <Text style={st.link} onPress={() => Linking.openURL(legalLink('terms'))}>Terms</Text> and{' '}
          <Text style={st.link} onPress={() => Linking.openURL(legalLink('privacy'))}>Privacy Policy</Text>.
        </T>
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  mark: { fontFamily: font.black, fontSize: 64, lineHeight: 64, letterSpacing: -1.75, color: '#FFFFFF' },
  link: { color: '#FFFFFF', fontFamily: font.bold, textDecorationLine: 'underline' },
  markSmall: { fontSize: 46, lineHeight: 48, letterSpacing: -1.05 },
  tag: { fontFamily: font.heavy, fontSize: 20, lineHeight: 26, letterSpacing: -0.28, color: '#FFFFFF' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 2.5, borderBottomColor: '#FFFFFF', paddingBottom: 6 },
  cc: { fontFamily: font.black, fontSize: 28, letterSpacing: -0.35, color: 'rgba(255,255,255,0.6)' },
  input: { flex: 1, minWidth: 0, fontFamily: font.black, fontSize: 28, letterSpacing: -0.42, color: '#FFFFFF', height: 52, paddingVertical: 0 },
});
