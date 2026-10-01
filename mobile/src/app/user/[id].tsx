import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { api } from '@/lib/api';
import { useTheme } from '@/lib/theme';
import type { UserProfile } from '@/lib/types';
import { useData } from '@/state/data';
import { useSession } from '@/state/session';
import { FeedRow } from '@/components/FeedRow';
import { NavButton, Screen } from '@/components/Screen';
import { Avatar, Btn, T } from '@/components/ui';

/** Someone else on Shake On It: face, record, public bets, and the two things you'd do here: follow, or bet them. */
export default function UserPage() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useSession();
  const { follow, following } = useData();
  const [p, setP] = useState<UserProfile | null | undefined>(undefined);

  const load = useCallback(() => {
    api.userProfile(id).then(setP).catch(() => setP(null));
  }, [id]);
  useEffect(load, [load]);

  useEffect(() => {
    if (id === session?.userId) router.replace('/me');
  }, [id, session]);

  if (p === undefined) return <Screen><NavButton /></Screen>;
  if (!p) {
    return (
      <Screen>
        <NavButton />
        <T v="display" style={{ marginTop: 30 }}>Couldn’t find them</T>
      </Screen>
    );
  }

  const name = p.person.name;
  const firstName = name.split(' ')[0];
  const iFollow = following.has(id);
  const total = p.wins + p.losses;

  return (
    <Screen
      footer={
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Btn label={iFollow ? 'Following' : 'Follow'} kind={iFollow ? 'outline' : 'ink'} style={{ flex: 1 }}
            onPress={async () => { await follow(id, !iFollow); load(); }} />
          <Btn label={`Bet ${firstName}`} kind="brand" style={{ flex: 1 }}
            onPress={() => router.push({ pathname: '/new', params: { uid: id, uname: name, uimg: p.person.avatar_url ?? '' } })} />
        </View>
      }
    >
      <NavButton />
      <View style={{ marginTop: 24, gap: 14 }}>
        <Avatar name={name} seed={id} image={p.person.avatar_url} size={96} />
        <View style={{ gap: 4 }}>
          <T v="hero">{name}</T>
          {p.follows_me ? <T v="mono" c={t.brand}>follows you</T> : null}
        </View>
        <View style={st.stats}>
          <Stat n={`${p.wins}–${p.losses}`} label={total ? `${Math.round((100 * p.wins) / total)}% wins` : 'record'} />
          <Stat n={String(p.followers)} label="followers" />
          <Stat n={String(p.following)} label="following" />
        </View>
      </View>

      <View style={{ marginTop: 30 }}>
        <T v="h1">Public bets</T>
        {p.bets.length ? (
          p.bets.map((c, i) => <FeedRow key={c.id} c={c} first={i === 0} />)
        ) : (
          <T v="body" c={t.ink2} style={{ marginTop: 10 }}>Nothing public yet. Be the first to bet {firstName}.</T>
        )}
      </View>
    </Screen>
  );
}

function Stat({ n, label }: { n: string; label: string }) {
  const t = useTheme();
  return (
    <View style={{ gap: 0 }}>
      <T v="h1">{n}</T>
      <T v="mono" c={t.ink3}>{label}</T>
    </View>
  );
}

const st = StyleSheet.create({
  stats: { flexDirection: 'row', gap: 28, marginTop: 4 },
});
