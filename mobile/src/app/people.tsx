import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { landHome } from '@/lib/landing';
import { enablePush, pushStatus } from '@/lib/push';
import { useTheme } from '@/lib/theme';
import { useData } from '@/state/data';
import { Screen } from '@/components/Screen';
import { Avatar, Btn, Press, T } from '@/components/ui';
import { Check } from '@/components/icons';

type Step = 'contacts' | 'follow' | 'notify';

/** Onboarding step three: find your people, follow them, and turn on the pings that make it work. */
export default function People() {
  const t = useTheme();
  const { loadContacts, people, followMany } = useData();
  const [step, setStep] = useState<Step>('contacts');
  const [busy, setBusy] = useState(false);
  const [denied, setDenied] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const found = people.filter((p) => p.onApp && p.profileId);

  // Everyone found starts selected; most people want to follow all their friends.
  // Re-picked whenever the step or the number found changes (state adjusted during render, not in an effect).
  const pickKey = `${step}:${found.length}`;
  const [pickedFor, setPickedFor] = useState('');
  if (pickedFor !== pickKey) {
    setPickedFor(pickKey);
    if (step === 'follow') setPicked(new Set(found.map((p) => p.profileId!)));
  }

  const next = async () => {
    const s = await pushStatus().catch(() => 'unsupported' as const);
    if (s === 'ask') setStep('notify');
    else landHome();
  };

  const sync = async () => {
    setBusy(true);
    const a = await loadContacts(true);
    setBusy(false);
    if (a === 'granted' || a === 'limited') setStep('follow');
    else if (a === 'denied') setDenied(true);
    else next();
  };

  if (step === 'notify') {
    return (
      <Screen
        bg={t.brand}
        light
        scroll={false}
        style={{ justifyContent: 'flex-end' }}
        footer={
          <>
            <Btn label="Turn on notifications" kind="paper" big loading={busy}
              onPress={async () => { setBusy(true); await enablePush(true); setBusy(false); landHome(); }} />
            <Btn label="Not now" kind="ghost" color="#FFFFFF" onPress={() => landHome()} />
          </>
        }
      >
        <View style={{ gap: 14 }}>
          <T v="hero" c="#FFFFFF">Know the second a friend challenges you.</T>
          <T v="body" c="rgba(255,255,255,0.85)">
            Challenges, shakes, results to confirm, and who still owes you. Only app stuff, never marketing.
          </T>
        </View>
      </Screen>
    );
  }

  if (step === 'follow') {
    return (
      <Screen
        footer={
          found.length ? (
            <>
              <Btn label={picked.size ? `Follow ${picked.size} and continue` : 'Continue'} kind="brand" big
                onPress={async () => { if (picked.size) await followMany([...picked]); next(); }} />
            </>
          ) : (
            <Btn label="Continue" kind="brand" big onPress={next} />
          )
        }
      >
        <View style={{ marginTop: 40, gap: 8 }}>
          <T v="num" c={t.brand}>{found.length}</T>
          <T v="display">{found.length === 1 ? 'friend is already here.' : 'friends are already here.'}</T>
          <T v="body" c={t.ink2}>
            {found.length
              ? 'Follow them to see what they shake on in public, watch the big ones, and talk trash.'
              : 'Nobody yet. Challenge anyone in your contacts and they’ll get a text to join.'}
          </T>
        </View>
        <View style={{ marginTop: 22 }}>
          {found.map((p, i) => {
            const on = picked.has(p.profileId!);
            return (
              <Press key={p.phone} scaleTo={0.99}
                onPress={() => setPicked((s) => { const n = new Set(s); if (on) n.delete(p.profileId!); else n.add(p.profileId!); return n; })}
                style={[st.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line }]}
                accessibilityLabel={`${on ? 'Unfollow' : 'Follow'} ${p.name}`}
              >
                <Avatar name={p.name} seed={p.phone} image={p.image} size={44} />
                <T v="h2" style={{ flex: 1 }}>{p.name}</T>
                <View style={[st.tick, on ? { backgroundColor: t.brand, borderColor: t.brand } : { borderColor: t.line }]}>
                  {on ? <Check color="#FFFFFF" size={16} stroke={3.2} /> : null}
                </View>
              </Press>
            );
          })}
        </View>
      </Screen>
    );
  }

  return (
    <Screen
      footer={
        <>
          <Btn label="Sync contacts" kind="brand" big loading={busy} onPress={sync} />
          <Btn label="Skip for now" kind="ghost" onPress={next} />
        </>
      }
    >
      <View style={{ marginTop: 40, gap: 26 }}>
        <T v="hero">Find your people.</T>
        <View style={{ gap: 18 }}>
          <Line n="1" text="We match your contacts against Shake On It so you can challenge anyone in two taps." />
          <Line n="2" text="Friends who aren’t here yet get a text with your challenge. It waits for them." />
          <Line n="3" text="Numbers are only used to match. Your address book is never stored." />
        </View>
        {denied ? (
          <T v="small" c={t.bad}>Contacts are off. You can still challenge anyone by typing their number, or turn contacts on in Settings.</T>
        ) : null}
      </View>
    </Screen>
  );
}

function Line({ n, text }: { n: string; text: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 14 }}>
      <T v="h2" c={t.brand} style={{ width: 16 }}>{n}</T>
      <T v="body" style={{ flex: 1 }}>{text}</T>
    </View>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
  tick: { width: 28, height: 28, borderRadius: 4, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
