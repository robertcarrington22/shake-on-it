import { useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { api } from '@/lib/api';
import { ago } from '@/lib/bets';
import { appLink, sendInvite } from '@/lib/invite';
import { font, useTheme } from '@/lib/theme';
import type { PersonLite } from '@/lib/types';
import { useData } from '@/state/data';
import { useSession } from '@/state/session';
import { Search } from '@/components/icons';
import { NavButton, Screen } from '@/components/Screen';
import { Avatar, Press, T } from '@/components/ui';

/** Find people: search the app by name, follow contacts who are already here, invite the rest. */
export default function Friends() {
  const t = useTheme();
  const { profile } = useSession();
  const { people, access, loadContacts, syncing, syncedAt, bookSize, following, follow } = useData();
  const [q, setQ] = useState('');
  const [results, setResults] = useState<PersonLite[]>([]);

  // Too short to search: clear during render rather than in the effect.
  const tooShort = q.trim().length < 2;
  if (tooShort && results.length) setResults([]);

  useEffect(() => {
    const s = q.trim();
    if (s.length < 2) return;
    const id = setTimeout(() => api.searchPeople(s).then(setResults).catch(() => setResults([])), 250);
    return () => clearTimeout(id);
  }, [q]);

  const onApp = useMemo(() => people.filter((p) => p.onApp && p.profileId), [people]);
  const invite = useMemo(() => people.filter((p) => !p.onApp).slice(0, 60), [people]);
  const granted = access === 'granted' || access === 'limited';
  const me = (profile?.name ?? '').split(' ')[0] || 'I';
  const link = appLink();
  const joinMsg = `${me} wants to settle something with you on Shake On It. Friendly challenges, on the record. ${link ?? 'Get the app and sign up with this number.'}`;

  return (
    <Screen>
      <NavButton />
      <T v="display" style={{ marginTop: 18 }}>Find friends</T>

      <View style={[st.search, { borderBottomColor: t.ink }]}>
        <Search color={t.ink2} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Search by name"
          placeholderTextColor={t.ink3}
          selectionColor={t.brand}
          autoCorrect={false}
          style={[st.input, { color: t.ink }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]}
          accessibilityLabel="Search people by name"
        />
      </View>

      {q.trim().length >= 2 ? (
        <View style={{ marginTop: 10 }}>
          {results.length === 0 ? <T v="small" c={t.ink2}>No one by that name yet.</T> : null}
          {results.map((p, i) => (
            <Row key={p.id} first={i === 0} name={p.name} seed={p.id} image={p.avatar_url}
              onOpen={() => router.push({ pathname: '/user/[id]', params: { id: p.id } })}
              action={following.has(p.id) ? 'Following' : 'Follow'} on={following.has(p.id)}
              onAction={() => follow(p.id, !following.has(p.id))} />
          ))}
        </View>
      ) : (
        <>
          <View style={[st.sync, { borderColor: t.line }]}>
            <View style={{ flex: 1, gap: 2 }}>
              <T v="bodyStrong">{granted ? `${bookSize} contacts synced` : 'Contacts aren’t synced'}</T>
              <T v="mono" c={t.ink3}>
                {syncing ? 'syncing…' : granted && syncedAt ? `${onApp.length} on shake on it · updated ${ago(new Date(syncedAt).toISOString())}` : 'find friends who are already here'}
              </T>
            </View>
            {/* Once synced, contacts refresh on their own each time the app opens, so no button. */}
            {access !== 'unsupported' && !granted ? (
              <Press onPress={() => loadContacts(true)} accessibilityLabel="Sync contacts">
                <T v="bodyStrong" c={t.brand}>Sync</T>
              </Press>
            ) : null}
          </View>

          {onApp.length ? (
            <View style={{ marginTop: 26 }}>
              <T v="h1">On Shake On It</T>
              {onApp.map((p, i) => (
                <Row key={p.phone} first={i === 0} name={p.name} seed={p.phone} image={p.image}
                  onOpen={() => router.push({ pathname: '/user/[id]', params: { id: p.profileId! } })}
                  action={following.has(p.profileId!) ? 'Following' : 'Follow'} on={following.has(p.profileId!)}
                  onAction={() => follow(p.profileId!, !following.has(p.profileId!))} />
              ))}
            </View>
          ) : null}

          {invite.length ? (
            <View style={{ marginTop: 26 }}>
              <T v="h1">Invite</T>
              <T v="small" c={t.ink2}>Or skip the invite: challenge them, and that brings them in.</T>
              {invite.map((p, i) => (
                <Row key={p.phone} first={i === 0} name={p.name} seed={p.phone} image={p.image}
                  action="Invite" onAction={() => sendInvite(p.phone, joinMsg, 'sms')} />
              ))}
            </View>
          ) : null}
        </>
      )}
    </Screen>
  );
}

function Row({ name, seed, image, action, on, onAction, onOpen, first }: {
  name: string; seed: string; image?: string | null; action: string; on?: boolean; onAction: () => void; onOpen?: () => void; first: boolean;
}) {
  const t = useTheme();
  return (
    <View style={[st.row, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line }]}>
      <Press onPress={onOpen} disabled={!onOpen} haptic={false} scaleTo={0.99} flex={1} style={st.who}>
        <Avatar name={name} seed={seed} image={image} size={44} />
        <T v="h2" lines={1} style={{ flex: 1 }}>{name}</T>
      </Press>
      <Press onPress={onAction} style={[st.pill, on ? { borderColor: t.line } : { backgroundColor: t.ink, borderColor: t.ink }]} accessibilityLabel={`${action} ${name}`}>
        <T v="bodyStrong" c={on ? t.ink2 : t.bg} style={{ fontSize: 14 }}>{action}</T>
      </Press>
    </View>
  );
}

const st = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 2, paddingBottom: 4, marginTop: 18 },
  input: { flex: 1, fontFamily: font.heavy, fontSize: 22, letterSpacing: -0.21, height: 48 },
  sync: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5, borderRadius: 16, padding: 16, marginTop: 22 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  pill: { borderRadius: 999, borderWidth: 1.5, paddingHorizontal: 16, paddingVertical: 8 },
});
