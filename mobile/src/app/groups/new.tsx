import { useMemo, useState } from 'react';
import { Platform, StyleSheet, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { api } from '@/lib/api';
import { groupInviteText, sendInvite } from '@/lib/invite';
import { font, useTheme } from '@/lib/theme';
import type { GroupInvite, Person } from '@/lib/types';
import { useData } from '@/state/data';
import { useSession } from '@/state/session';
import { Check, Search } from '@/components/icons';
import { NavButton, Screen } from '@/components/Screen';
import { Avatar, Btn, Field, Press, T } from '@/components/ui';

/**
 * Start a group (or add people to one with ?add=<groupId>): name it, pick people from your contacts.
 * Friends already on the app are in right away; everyone else gets a text and joins when they sign up.
 */
export default function NewGroup() {
  const t = useTheme();
  const { add, addName } = useLocalSearchParams<{ add?: string; addName?: string }>();
  const { profile, session } = useSession();
  const { people, access, loadContacts } = useData();
  const [name, setName] = useState('');
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<Record<string, Person>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  // After creating: friends who still need a text.
  const [done, setDone] = useState<{ id: string; name: string; invite: Person[] } | null>(null);

  const query = q.trim().toLowerCase();
  const list = useMemo(() => {
    const f = people.filter((p) => p.phone !== session?.phone && (!query || p.name.toLowerCase().includes(query)));
    return [...f.filter((p) => p.onApp), ...f.filter((p) => !p.onApp)].slice(0, 150);
  }, [people, query, session]);
  const chosen = Object.values(picked);
  const noContacts = access !== 'granted' && access !== 'limited';
  const groupName = add ? addName ?? 'the group' : name.trim();

  const toggle = (p: Person) =>
    setPicked((cur) => {
      const next = { ...cur };
      if (next[p.phone]) delete next[p.phone];
      else next[p.phone] = p;
      return next;
    });

  const save = async () => {
    setErr('');
    setBusy(true);
    try {
      const invites: GroupInvite[] = chosen.map((p) => (p.onApp && p.profileId ? { id: p.profileId, name: p.name } : { phone: p.phone, name: p.name }));
      const id = add ?? (await api.createGroup(name, invites));
      if (add) await api.addToGroup(add, invites);
      const notOnApp = chosen.filter((p) => !p.onApp);
      if (notOnApp.length) setDone({ id, name: groupName, invite: notOnApp });
      else router.replace({ pathname: '/groups/[id]', params: { id } });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <Screen footer={<Btn label="Go to the group" kind="ink" big onPress={() => router.replace({ pathname: '/groups/[id]', params: { id: done.id } })} />}>
        <View style={{ marginTop: 28, gap: 12 }}>
          <T v="display">Text them in</T>
          <T v="body" c={t.ink2}>These friends aren’t on Shake On It yet. They join {done.name} as soon as they sign up with their number.</T>
        </View>
        <View style={{ marginTop: 18 }}>
          {done.invite.map((p, i) => (
            <View key={p.phone} style={[st.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line }]}>
              <Avatar name={p.name} seed={p.phone} image={p.image} size={40} />
              <T v="h2" lines={1} style={{ flex: 1 }}>{p.name}</T>
              <Press onPress={() => sendInvite(p.phone, groupInviteText(done.name, profile?.name ?? ''), 'sms')} accessibilityLabel={`Text ${p.name}`}>
                <T v="bodyStrong" c={t.brand}>Text</T>
              </Press>
            </View>
          ))}
        </View>
      </Screen>
    );
  }

  const ready = (add || name.trim().length > 0) && chosen.length > 0;
  return (
    <Screen
      footer={
        <Btn
          label={add ? `Add ${chosen.length || ''} to ${groupName}`.replace('  ', ' ') : chosen.length ? `Start group with ${chosen.length}` : 'Start group'}
          kind="brand" big disabled={!ready} loading={busy} onPress={save}
        />
      }
    >
      <NavButton kind="close" />
      <View style={{ marginTop: 22, gap: 18 }}>
        <T v="display">{add ? `Add to ${groupName}` : 'New group'}</T>
        {!add ? <Field label="name it" value={name} onChangeText={setName} placeholder="UVA Group" maxLength={40} big autoFocus /> : null}

        {chosen.length ? (
          <View style={st.chips}>
            {chosen.map((p) => (
              <Press key={p.phone} onPress={() => toggle(p)} style={[st.chip, { backgroundColor: t.sunk }]} accessibilityLabel={`Remove ${p.name}`}>
                <T v="bodyStrong">{p.name.split(' ')[0]} ×</T>
              </Press>
            ))}
          </View>
        ) : null}

        {noContacts ? (
          <View style={{ gap: 12 }}>
            <T v="body" c={t.ink2}>Groups are built from your contacts. Sync them to pick people.</T>
            {access !== 'unsupported' ? <Btn label="Sync contacts" kind="brand" onPress={() => loadContacts(true)} /> : null}
          </View>
        ) : (
          <View style={{ gap: 6 }}>
            <View style={[st.search, { borderBottomColor: t.ink }]}>
              <Search color={t.ink2} />
              <TextInput
                value={q}
                onChangeText={setQ}
                placeholder="Search your contacts"
                placeholderTextColor={t.ink3}
                selectionColor={t.brand}
                autoCorrect={false}
                style={[st.input, { color: t.ink }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]}
                accessibilityLabel="Search your contacts"
              />
            </View>
            {list.map((p, i) => {
              const on = !!picked[p.phone];
              return (
                <Press key={p.phone} onPress={() => toggle(p)} scaleTo={0.99}
                  style={[st.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line }]}
                  accessibilityLabel={`${on ? 'Remove' : 'Add'} ${p.name}`}>
                  <Avatar name={p.name} seed={p.phone} image={p.image} size={40} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T v="h2" lines={1}>{p.name}</T>
                    <T v="mono" c={t.ink3}>{p.onApp ? 'gets an invite to join' : 'gets a text invite'}</T>
                  </View>
                  <View style={[st.tick, on ? { backgroundColor: t.brand, borderColor: t.brand } : { borderColor: t.line }]}>
                    {on ? <Check color="#FFFFFF" size={16} stroke={3.2} /> : null}
                  </View>
                </Press>
              );
            })}
          </View>
        )}
        {err ? <T v="small" c={t.bad}>{err}</T> : null}
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 2, paddingBottom: 6 },
  input: { flex: 1, fontFamily: font.heavy, fontSize: 20, letterSpacing: -0.17, paddingVertical: 6 },
  tick: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
