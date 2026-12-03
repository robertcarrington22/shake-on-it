import { useCallback, useState } from 'react';
import { Alert, Platform, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { api } from '@/lib/api';
import { ago } from '@/lib/bets';
import { useTheme } from '@/lib/theme';
import type { ModReport } from '@/lib/types';
import { NavButton, Screen } from '@/components/Screen';
import { Avatar, Btn, T } from '@/components/ui';

const KIND = { comment: 'Trash talk', message: 'Group chat', bet: 'Challenge', user: 'Profile' } as const;

function confirm(title: string, message: string, action: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title} ${message}`));
  return new Promise((done) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => done(false) },
      { text: action, style: 'destructive', onPress: () => done(true) },
    ]),
  );
}

/** Admins only: every open report, oldest first. Apple expects reports handled within 24 hours. */
export default function Moderation() {
  const t = useTheme();
  const [reports, setReports] = useState<ModReport[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState('');

  const load = useCallback(() => { api.adminReports().then(setReports).catch((e) => { setErr((e as Error).message); setReports([]); }); }, []);
  useFocusEffect(load);

  const act = async (r: ModReport, action: 'remove' | 'ban' | 'dismiss') => {
    if (action === 'ban') {
      const who = r.subject?.name ?? 'this person';
      if (!(await confirm(`Ban ${who}?`, 'Their content comes down, they’re signed out and can’t sign back in, and they’re removed from every group.', 'Ban'))) return;
    }
    setBusy(`${r.id}:${action}`);
    setErr('');
    try { await api.adminAct(r.id, action); load(); } catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  };

  return (
    <Screen>
      <NavButton />
      <View style={{ marginTop: 26, gap: 8 }}>
        <T v="display">Reports</T>
        <T v="body" c={t.ink2}>Handle each within 24 hours. Remove takes the content down; Ban also locks the person out.</T>
        {err ? <T v="small" c={t.bad}>{err}</T> : null}
      </View>
      <View style={{ marginTop: 16 }}>
        {reports === null ? (
          <T v="mono" c={t.ink3}>loading…</T>
        ) : reports.length === 0 ? (
          <T v="body" c={t.ink3}>All clear. Nothing to review.</T>
        ) : (
          reports.map((r, i) => {
            const what = r.snapshot?.body ?? r.snapshot?.terms ?? r.snapshot?.name ?? '';
            return (
              <View key={r.id} style={[st.card, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line }]}>
                <T v="mono" c={t.ink3}>{KIND[r.kind].toLowerCase()} · reported {ago(r.created_at)} by {r.reporter?.name.split(' ')[0] ?? 'someone'}</T>
                <View style={st.who}>
                  <Avatar name={r.subject?.name ?? '?'} seed={r.subject?.id ?? 'x'} image={r.subject?.avatar_url} size={32} />
                  <T v="h2" lines={1} style={{ flex: 1 }}>{r.subject?.name ?? 'Unknown'}</T>
                </View>
                {what ? <T v="body" style={[st.quote, { borderLeftColor: t.brand }]}>“{what}”</T> : null}
                {r.reason ? <T v="small" c={t.ink2}>Reason: {r.reason}</T> : null}
                {!r.still_there ? <T v="small" c={t.ink3}>Already gone.</T> : null}
                <View style={st.actions}>
                  <Btn label="Remove" kind="ink" style={{ flex: 1 }} loading={busy === `${r.id}:remove`} onPress={() => act(r, 'remove')} />
                  <Btn label="Ban" kind="bad" style={{ flex: 1 }} loading={busy === `${r.id}:ban`} onPress={() => act(r, 'ban')} />
                  <Btn label="Dismiss" kind="outline" style={{ flex: 1 }} loading={busy === `${r.id}:dismiss`} onPress={() => act(r, 'dismiss')} />
                </View>
              </View>
            );
          })
        )}
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  card: { paddingVertical: 16, gap: 8 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  quote: { borderLeftWidth: 3, paddingLeft: 10 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 4 },
});
