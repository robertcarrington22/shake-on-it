import { useCallback, useEffect, useMemo, useState } from 'react';
import { Linking, Platform, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { api } from '@/lib/api';
import { ago } from '@/lib/bets';
import { legalLink } from '@/lib/invite';
import { FEATURES } from '@/lib/features';
import { pretty } from '@/lib/phone';
import { disablePushForThisDevice, enablePush, pushStatus, type PushStatus } from '@/lib/push';
import { font, useTheme, useThemeMode } from '@/lib/theme';
import { useData } from '@/state/data';
import { useSession } from '@/state/session';
import { NavButton, Screen } from '@/components/Screen';
import { Avatar, Btn, Press, T } from '@/components/ui';
import { GripCard } from '@/components/Grip';
import type { Grip } from '@/lib/types';

type Rival = { phone: string; id: string | null; w: number; l: number; open: number; owesMe: number; iOwe: number; last: string };

export default function Me() {
  const t = useTheme();
  const { mode, setMode } = useThemeMode();
  const { profile, session, signOut } = useSession();
  const { views, nameFor, imageFor, access, loadContacts, people, syncedAt, syncing, bookSize } = useData();
  const [counts, setCounts] = useState<{ followers: number; following: number; referrals: number; grip?: Grip } | null>(null);
  const [push, setPush] = useState<PushStatus>('unsupported');
  const [crowns, setCrowns] = useState<{ group_name: string; season_no: number }[]>([]);
  // Checked fresh each visit: the saved profile in memory doesn't carry the admin flag after an edit.
  const [isAdmin, setIsAdmin] = useState(false);
  const [onGlobal, setOnGlobal] = useState(true);
  useFocusEffect(useCallback(() => { api.myProfile().then((p) => { setIsAdmin(!!p?.is_admin); setOnGlobal(p?.on_global_board !== false); }).catch(() => {}); }, []));
  useEffect(() => { if (session && FEATURES.seasons) api.crowns(session.userId).then(setCrowns).catch(() => {}); }, [session]);

  useFocusEffect(
    useCallback(() => {
      if (!session) return;
      Promise.all([api.userProfile(session.userId), api.myReferrals().catch(() => 0)])
        .then(([p, r]) => setCounts({ followers: p?.followers ?? 0, following: p?.following ?? 0, referrals: r, grip: p?.grip }))
        .catch(() => {});
      pushStatus().then(setPush).catch(() => {});
    }, [session]),
  );

  const { rivals, w, l } = useMemo(() => {
    const m = new Map<string, Rival>();
    let w = 0, l = 0;
    for (const v of views) {
      const r = m.get(v.theirPhone) ?? { phone: v.theirPhone, id: v.theirId, w: 0, l: 0, open: 0, owesMe: 0, iOwe: 0, last: '' };
      const decided = ['owed', 'paying', 'paid'].includes(v.bet.status);
      if (decided && v.iWon) { r.w++; w++; }
      if (decided && v.iWon === false) { r.l++; l++; }
      if (v.open) r.open++;
      if ((v.bet.status === 'owed' || v.bet.status === 'paying') && v.iWon) r.owesMe++;
      if ((v.bet.status === 'owed' || v.bet.status === 'paying') && v.iWon === false) r.iOwe++;
      if (v.bet.updated_at > r.last) r.last = v.bet.updated_at;
      m.set(v.theirPhone, r);
    }
    return { rivals: [...m.values()].sort((a, b) => b.w + b.l + b.open - (a.w + a.l + a.open) || b.last.localeCompare(a.last)), w, l };
  }, [views]);

  const granted = access === 'granted' || access === 'limited';
  const onApp = people.filter((p) => p.onApp).length;

  return (
    <Screen>
      <View style={st.head}>
        <NavButton />
        <Press onPress={() => router.push({ pathname: '/profile', params: { edit: '1' } })} accessibilityLabel="Edit profile">
          <T v="bodyStrong" c={t.brand}>Edit profile</T>
        </Press>
      </View>

      <View style={{ marginTop: 22, gap: 14 }}>
        <Avatar name={profile?.name ?? '?'} seed={session?.phone ?? 'me'} image={profile?.avatar_url} size={96} />
        <View style={{ gap: 4 }}>
          <T v="hero">{profile?.name}</T>
          <T v="mono" c={t.ink3}>{session ? pretty(session.phone) : ''}{FEATURES.money && profile?.venmo ? `  ·  venmo @${profile.venmo}` : ''}</T>
          {crowns.length ? (
            <T v="mono" c={t.brand}>👑 {crowns.slice(0, 3).map((c) => `${c.group_name} champ (season ${c.season_no})`).join(' · ')}</T>
          ) : null}
        </View>
        <View style={st.stats}>
          <Stat n={`${w}–${l}`} label={w + l ? `${Math.round((100 * w) / (w + l))}% wins` : 'record'} />
          <Stat n={String(counts?.followers ?? '–')} label="followers" />
          <Stat n={String(counts?.following ?? '–')} label="following" />
        </View>
        {counts?.grip ? <GripCard grip={counts.grip} mine /> : null}
        {counts?.referrals ? (
          <T v="small" c={t.brand} style={{ fontFamily: font.bold }}>
            {counts.referrals} {counts.referrals === 1 ? 'friend' : 'friends'} joined from your bets.
          </T>
        ) : null}
      </View>

      {rivals.length ? (
        <View style={{ marginTop: 32 }}>
          <T v="h1">Head to head</T>
          {rivals.map((r, i) => {
            const name = nameFor(r.phone, r.id);
            const lead = r.w - r.l;
            return (
              <Press key={r.phone} haptic={false} scaleTo={0.99} disabled={!r.id}
                onPress={() => r.id && router.push({ pathname: '/user/[id]', params: { id: r.id } })}
                style={[st.rival, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line }]}>
                <Avatar name={name} seed={r.phone} image={imageFor(r.phone, r.id)} size={42} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T v="h2" lines={1}>{name}</T>
                  <T v="mono" c={r.iOwe ? t.bad : r.owesMe ? t.good : t.ink3} lines={1}>
                    {r.iOwe ? `you owe them` : r.owesMe ? `they owe you` : r.open ? `${r.open} open` : 'all square'}
                  </T>
                </View>
                <Text style={[st.h2h, { color: lead > 0 ? t.good : lead < 0 ? t.bad : t.ink }]}>{r.w}–{r.l}</Text>
              </Press>
            );
          })}
        </View>
      ) : null}

      <View style={{ marginTop: 32, gap: 2 }}>
        <T v="h1">Settings</T>
        <Setting
          title="Notifications"
          detail={push === 'on' ? 'On' : push === 'unsupported' ? 'Available in the phone app' : 'Off'}
          action={push === 'ask' ? 'Turn on' : push === 'off' && Platform.OS !== 'web' ? 'Open Settings' : push === 'on' ? 'Turn off here' : undefined}
          onAction={async () => {
            if (push === 'ask') setPush(await enablePush(true));
            else if (push === 'off') Linking.openSettings();
            else if (push === 'on') { await disablePushForThisDevice(); Linking.openSettings(); }
          }}
        />
        <Setting
          title="Contacts"
          detail={syncing ? 'Syncing…' : granted ? `${bookSize} synced · ${onApp} on the app${syncedAt ? ` · ${ago(new Date(syncedAt).toISOString())}` : ''}` : access === 'unsupported' ? 'Available in the phone app' : 'Not synced'}
          action={access === 'denied' ? 'Open Settings' : access === 'unsupported' || granted ? undefined : 'Sync'}
          onAction={() => (access === 'denied' ? Linking.openSettings() : loadContacts(true))}
        />
        {FEATURES.money ? <Setting
          title="Venmo"
          detail={profile?.venmo ? `@${profile.venmo}` : 'Link it so friends can pay you in one tap'}
          action={profile?.venmo ? 'Change' : 'Link'}
          onAction={() => router.push({ pathname: '/profile', params: { edit: '1' } })}
        /> : null}
        <Setting title="Find friends" detail="Search, follow, invite" action="Open" onAction={() => router.push('/friends')} />
        <Setting
          title="Appearance"
          detail={mode === 'dark' ? 'Dark' : 'Light'}
          action={mode === 'dark' ? 'Use light' : 'Use dark'}
          onAction={() => setMode(mode === 'dark' ? 'light' : 'dark')}
        />
        {isAdmin ? (
          <Setting title="Reports" detail="Moderation inbox (admins only)" action="Review" onAction={() => router.push('/moderation')} />
        ) : null}
        <Setting title="Global board" detail={onGlobal ? 'You show on the Everyone leaderboard once you’ve settled 3 bets' : 'Hidden from the Everyone leaderboard'}
          action={onGlobal ? 'Hide me' : 'Show me'} onAction={async () => { const next = !onGlobal; setOnGlobal(next); await api.setGlobalBoard(next).catch(() => setOnGlobal(!next)); }} />
        <Setting title="Blocked people" detail="They can’t bet you, follow you, or see your trash talk" action="Manage" onAction={() => router.push('/blocked')} />
        <Setting title="Privacy policy" detail="What we keep and why" action="Read" onAction={() => Linking.openURL(legalLink('privacy'))} />
        <Setting title="Terms" detail="The rules of the app" action="Read" onAction={() => Linking.openURL(legalLink('terms'))} />
      </View>

      <View style={{ marginTop: 28, gap: 8 }}>
        <Btn label="Sign out" kind="ghost" onPress={async () => { await disablePushForThisDevice(); await signOut(); router.replace('/welcome'); }} />
        <Press onPress={() => router.push('/delete-account')} style={{ alignSelf: 'center', paddingVertical: 8 }} accessibilityLabel="Delete account">
          <T v="small" c={t.bad} style={{ fontFamily: font.bold }}>Delete account</T>
        </Press>
        {api.demo ? <T v="mono" c={t.ink3} center>demo mode: sample data, nothing is saved</T> : null}
      </View>
    </Screen>
  );
}

function Stat({ n, label }: { n: string; label: string }) {
  const t = useTheme();
  return (
    <View>
      <T v="h1">{n}</T>
      <T v="mono" c={t.ink3}>{label}</T>
    </View>
  );
}

function Setting({ title, detail, action, onAction }: { title: string; detail: string; action?: string; onAction?: () => void }) {
  const t = useTheme();
  return (
    <View style={[st.setting, { borderTopColor: t.line }]}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T v="bodyStrong">{title}</T>
        <T v="small" c={t.ink2}>{detail}</T>
      </View>
      {action ? (
        <Press onPress={onAction} accessibilityLabel={`${title}: ${action}`}>
          <T v="bodyStrong" c={t.brand}>{action}</T>
        </Press>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stats: { flexDirection: 'row', gap: 28, marginTop: 4 },
  rival: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  h2h: { fontFamily: font.black, fontSize: 22, letterSpacing: -0.28, fontVariant: ['tabular-nums'] },
  setting: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth },
});
