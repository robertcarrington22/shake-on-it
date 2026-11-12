import { useState } from 'react';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { api } from '@/lib/api';
import { cleanHandle, validHandle } from '@/lib/venmo';
import { font, useTheme } from '@/lib/theme';
import { useSession } from '@/state/session';
import { NavButton, Screen } from '@/components/Screen';
import { Btn, Field, Press, T } from '@/components/ui';
import { FEATURES } from '@/lib/features';

/** Onboarding step two (and "Edit profile" later): the face and name friends see on every bet. */
export default function ProfileSetup() {
  const t = useTheme();
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const editing = edit === '1';
  const { profile, setProfile } = useSession();
  const [name, setName] = useState(profile?.name ?? '');
  const [photo, setPhoto] = useState<{ uri: string; mime?: string; local: boolean } | null>(
    profile?.avatar_url ? { uri: profile.avatar_url, local: false } : null,
  );
  const [venmo, setVenmo] = useState(profile?.venmo ?? '');
  const [choosing, setChoosing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const ok = name.trim().length >= 1;

  const pick = async (from: 'camera' | 'library') => {
    setChoosing(false);
    setErr('');
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.7 };
    if (from === 'camera') {
      const p = await ImagePicker.requestCameraPermissionsAsync();
      if (!p.granted) return setErr('Camera access is off. Choose from your library instead, or turn it on in Settings.');
    }
    const r = from === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (!r.canceled && r.assets[0]) setPhoto({ uri: r.assets[0].uri, mime: r.assets[0].mimeType, local: true });
  };

  const save = async () => {
    if (!ok) return;
    const handle = cleanHandle(venmo);
    if (handle && !validHandle(handle)) return setErr('Venmo usernames are 5–30 letters, numbers, dashes or underscores.');
    setBusy(true);
    setErr('');
    try {
      let url = photo && !photo.local ? photo.uri : null;
      if (photo?.local) url = await api.uploadAvatar(photo.uri, photo.mime);
      const p = await api.saveProfile(name, url);
      if ((handle || null) !== (profile?.venmo ?? null)) await api.setVenmo(handle || null);
      setProfile({ ...p, venmo: handle || null });
      if (editing) router.back();
      else router.replace('/people');
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const letter = (name.match(/\p{L}/u)?.[0] ?? '').toUpperCase();
  const c = t.ink;

  return (
    <Screen footer={<Btn label={editing ? 'Save' : 'Continue'} kind={editing ? 'ink' : 'brand'} big disabled={!ok} loading={busy} onPress={save} />}>
      {editing ? <NavButton /> : null}
      <View style={{ marginTop: editing ? 18 : 40, gap: 30 }}>
        <View style={{ gap: 8 }}>
          <T v="display">{editing ? 'Edit profile' : 'Put a face to the name'}</T>
          <T v="body" c={t.ink2}>This is what friends see on every bet you make, take, and win.</T>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
          <Press onPress={() => (Platform.OS === 'web' ? pick('library') : setChoosing((x) => !x))} accessibilityLabel="Choose a profile photo">
            {photo ? (
              <Image source={{ uri: photo.uri }} style={st.photo} />
            ) : (
              <View style={[st.photo, st.empty, { backgroundColor: c + '22', borderColor: c }]}>
                {letter ? <Text style={[st.letter, { color: c }]}>{letter}</Text> : <T v="bodyStrong" c={c}>Add photo</T>}
              </View>
            )}
          </Press>
          <View style={{ flex: 1, gap: 6 }}>
            <T v="bodyStrong">{photo ? 'Looking good.' : 'Add a photo'}</T>
            <T v="small" c={t.ink2}>{photo ? 'Tap it to change.' : 'Bets hit different with a face on them.'}</T>
          </View>
        </View>

        {choosing ? (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Btn label="Take photo" kind="ink" style={{ flex: 1 }} onPress={() => pick('camera')} />
            <Btn label="Library" kind="outline" style={{ flex: 1 }} onPress={() => pick('library')} />
          </View>
        ) : null}

        <Field
          label="display name"
          value={name}
          onChangeText={setName}
          placeholder="What friends call you"
          autoFocus={!editing}
          big
          maxLength={40}
          autoCapitalize="words"
          textContentType="name"
          autoComplete="name"
          returnKeyType="done"
          onSubmitEditing={save}
        />
        {FEATURES.money ? <View style={{ gap: 6 }}>
          <Field
            label="venmo (optional)"
            value={venmo}
            onChangeText={setVenmo}
            placeholder="@your-username"
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={31}
          />
          <T v="small" c={t.ink2}>When you win, friends can pay you in one tap. Only people you bet with see it.</T>
        </View> : null}
        {err ? <T v="small" c={t.bad}>{err}</T> : null}
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  photo: { width: 112, height: 112, borderRadius: 56 },
  empty: { alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderStyle: 'dashed' },
  letter: { fontFamily: font.black, fontSize: 52, letterSpacing: -0.7 },
});
