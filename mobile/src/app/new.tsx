import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { api } from '@/lib/api';
import { inviteText, sendInvite } from '@/lib/invite';
import { asMoney, spreadLine, spreadSides } from '@/lib/bets';
import { pretty } from '@/lib/phone';
import { font, radius, useTheme } from '@/lib/theme';
import { FEATURES } from '@/lib/features';
import { RevealContext, useKeyboardScroll } from '@/lib/keyboard';
import type { Bet, Grip, GroupSummary, Person, StakesKind, Visibility } from '@/lib/types';
import { useData } from '@/state/data';
import { useSession } from '@/state/session';
import { Close, GroupsIcon, Search, Chevron } from '@/components/icons';
import { Poster } from '@/components/Poster';
import { Avatar, Btn, Field, Option, Press, T } from '@/components/ui';
import { gripTag } from '@/components/Grip';

// Four steps. Timing isn't a step: it's an optional line on the review screen, defaulting to "whenever".
type Step = 'who' | 'what' | 'stakes' | 'review' | 'sent';
const ORDER: Step[] = ['who', 'what', 'stakes', 'review'];

const SIDES = [
  { label: 'Yes / No', mine: 'Yes', theirs: 'No' },
  { label: 'Over / Under', mine: 'Over', theirs: 'Under' },
  { label: 'Happens / Doesn’t', mine: 'It happens', theirs: 'It doesn’t' },
  { label: 'Can / Can’t', mine: 'I can', theirs: 'You can’t' },
];
const AMOUNTS = ['10', '20', '50', '100'];
const STAKES: { label: string; kind: StakesKind }[] = [
  { label: 'Round of drinks', kind: 'drinks' },
  { label: 'Dinner', kind: 'meal' },
  { label: 'Loser’s choice dare', kind: 'dare' },
  { label: 'Bragging rights', kind: 'other' },
];

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** A timing choice. `date` drives reminders (null = none); `rough` is the words people see instead of a date. */
type When = { label: string; date: string | null; rough?: string; at?: string | null };

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "Sat, Oct 10" */
const dayName = (d: Date) => `${DAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`;
/** Minutes after midnight to "10:30pm". */
const clock = (m: number) => { const h = Math.floor(m / 60) % 24, mm = m % 60; return `${h % 12 || 12}${mm ? `:${String(mm).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`; };

const WHENEVER: When = { label: 'Whenever', date: null, rough: 'whenever it happens' };

/** Quick timing choices, roughest-friendly. Rough ones still carry an end date so a reminder can fire. */
function whenChoices(): When[] {
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth();
  const add = (n: number) => { const d = new Date(now); d.setDate(d.getDate() + n); return d; };
  const [season, end] =
    m >= 8 && m <= 10 ? ['fall', new Date(y, 11, 0)]
    : m >= 2 && m <= 4 ? ['spring', new Date(y, 5, 0)]
    : m >= 5 && m <= 7 ? ['summer', new Date(y, 8, 0)]
    : ['winter', new Date(m === 11 ? y + 1 : y, 2, 0)];
  return [
    WHENEVER,
    { label: 'Tonight', date: ymd(now) },
    { label: 'This weekend', date: ymd(add((7 - now.getDay()) % 7)) },
    { label: 'This month', date: ymd(new Date(y, m + 1, 0)), rough: 'this month' },
    { label: `This ${season}`, date: ymd(end), rough: `this ${season}` },
    { label: 'This year', date: ymd(new Date(y, 11, 31)), rough: 'by the end of the year' },
  ];
}
/** Money boxes show "$25" but keep just the number: digits, one dot, two decimals, up to $999,999. */
const cleanAmount = (s: string) => {
  const [whole, ...rest] = s.replace(/[^\d.]/g, '').split('.');
  const w = whole.replace(/^0+(?=\d)/, '').slice(0, 6);
  return rest.length ? `${w || '0'}.${rest.join('').slice(0, 2)}` : w;
};
/**
 * The odds ladder, sportsbook style (American odds) for YOUR side. +250: you're the long shot, risk 10 to win 25.
 * -200: you're the favorite, risk 20 to win 10. EVEN (+100) is a straight bet.
 */
const LADDER = [-1000, -500, -400, -300, -250, -200, -175, -150, -130, -115, 100, 115, 130, 150, 175, 200, 250, 300, 400, 500, 750, 1000];
const EVEN = LADDER.indexOf(100);
const oddsLabel = (a: number) => (a === 100 ? 'EVEN' : a > 0 ? `+${a}` : `${a}`);
/** How likely the line says your side is, 0 to 1. */
const chance = (a: number) => (a > 0 ? 100 / (a + 100) : -a / (-a + 100));
const feel = (p: number) => (p <= 0.2 ? 'long shot' : p <= 0.42 ? 'underdog' : p < 0.58 ? 'coin flip' : p < 0.8 ? 'favorite' : 'lock');
/** What you win on `risk` at line `a`, rounded to cents. */
const payout = (risk: number, a: number) => Math.round((a > 0 ? (risk * a) / 100 : (risk * 100) / -a) * 100) / 100;

const dollars = (a: string) => {
  const n = Number(a);
  return a && n > 0 ? `$${Number.isInteger(n) ? n : n.toFixed(2)}` : '';
};
const webNoOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

export default function NewBet() {
  const t = useTheme();
  const ins = useSafeAreaInsets();
  const kb = useKeyboardScroll();
  // Pinned buttons ride on the keyboard; the home-indicator inset is under it then.
  const footPad = kb.shown ? 10 : ins.bottom + 14;
  const iosPad = Platform.OS === 'ios' ? 'padding' : undefined;
  const { profile, session } = useSession();
  const { people, views, access, loadContacts, nameFor, imageFor } = useData();
  // Arriving from someone's profile ("Bet them"): skip straight to the bet.
  // From a group page ("Throw out a bet"): the group is already picked.
  const params = useLocalSearchParams<{ uid?: string; uname?: string; uimg?: string; group?: string; gname?: string }>();
  const preset: Person | null = params.uid
    ? people.find((p) => p.profileId === params.uid) ??
      { phone: '', name: params.uname ?? 'Them', onApp: true, profileId: params.uid, image: params.uimg || null }
    : null;

  const [step, setStep] = useState<Step>(preset || params.group ? 'what' : 'who');
  const [who, setWho] = useState<Person | null>(preset);
  // An open bet: thrown out to a whole group, first to shake takes it (instead of a person in `who`).
  const [toGroup, setToGroup] = useState<{ id: string; name: string } | null>(
    params.group ? { id: params.group, name: params.gname ?? 'your group' } : null);
  const [myGroups, setMyGroups] = useState<GroupSummary[]>([]);
  const [spots, setSpots] = useState(1); // how many people can take an open bet (each gets their own 1v1 with you)
  useEffect(() => { api.myGroups().then(setMyGroups).catch(() => {}); }, []);
  // A 1v1 only one group can watch (visibility 'group').
  const [watchGroup, setWatchGroup] = useState<{ id: string; name: string } | null>(null);
  const [terms, setTerms] = useState('');
  const [mine, setMine] = useState('Yes');
  const [theirs, setTheirs] = useState('No');
  const [customSides, setCustomSides] = useState(false);
  // A sports spread: two teams and a line; the final score decides it.
  const [spread, setSpread] = useState(false);
  const [teamA, setTeamA] = useState('');
  const [teamB, setTeamB] = useState('');
  const [spLine, setSpLine] = useState(-3.5); // on team A; negative = A is favored
  const [spSide, setSpSide] = useState<'a' | 'b'>('a');
  const [odds, setOdds] = useState(false);
  const [stakes, setStakes] = useState(''); // what I owe if I lose (and, when even, what they owe too)
  const [theirStakes, setTheirStakes] = useState(''); // what they owe if they lose (uneven only)
  const [kind, setKind] = useState<StakesKind>('other');
  const [money, setMoney] = useState<boolean>(FEATURES.money); // stakes are a dollar amount, or a task you type
  const [amt, setAmt] = useState(''); // what I owe if I lose, in dollars (money mode)
  const [theirAmt, setTheirAmt] = useState(''); // what they owe if they lose, typed (money + odds)
  const [maker, setMaker] = useState(false); // odds maker open: the line sets their amount instead of typing it
  const [line, setLine] = useState(EVEN); // index into LADDER: your side's odds (money + odds + maker)
  const [when, setWhen] = useState<When>(WHENEVER);
  const [timing, setTiming] = useState(false); // timing choices open on the review screen
  const [described, setDescribed] = useState(''); // "after the Super Bowl"
  const [visibility, setVisibility] = useState<Visibility>('public');
  const [made, setMade] = useState<Bet | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const termsRef = useRef<TextInput>(null);

  // What each side is on the hook for, as people read it: "$25" or "Loser buys dinner".
  const odd = LADDER[line];
  const win = payout(Number(amt) || 0, odd);
  const mineStake = money ? dollars(amt) : asMoney(stakes.trim());
  // With money and different odds, what they owe you is worked out from your stake and the line.
  const theirStake = money ? dollars(!odds ? amt : maker ? String(win) : theirAmt) : asMoney(theirStakes.trim());

  // A spread writes the bet and both sides for you: "Duke -3.5 vs UNC", you take one side.
  const spreadReady = spread && !!teamA.trim() && !!teamB.trim();
  useEffect(() => {
    if (!spread) return;
    const a = teamA.trim() || 'Team 1', b = teamB.trim() || 'Team 2';
    const sides = spreadSides({ a, b, line: spLine });
    setTerms(spreadReady ? `${sides.a} vs ${b}` : '');
    setMine(spSide === 'a' ? sides.a : sides.b);
    setTheirs(spSide === 'a' ? sides.b : sides.a);
  }, [spread, teamA, teamB, spLine, spSide, spreadReady]);
  const spreadNow = spreadReady ? { a: teamA.trim(), b: teamB.trim(), line: spLine, side: spSide } : null;

  const idx = ORDER.indexOf(step);
  const them = toGroup ? 'Whoever takes it' : who?.name.split(' ')[0] ?? 'Them';
  const next = () => { setErr(''); setStep(ORDER[idx + 1]); };
  const back = () => { setErr(''); if (idx <= 0) router.back(); else setStep(ORDER[idx - 1]); };

  const canNext = {
    who: !!who || !!toGroup,
    what: terms.trim().length >= 3 && !!mine.trim() && !!theirs.trim(),
    stakes: odds ? !!mineStake && !!theirStake : !!mineStake,
    review: true,
    sent: true,
  }[step];

  const kindNow: StakesKind = money || (mineStake.startsWith('$') && (!odds || theirStake.startsWith('$'))) ? 'cash' : odds ? 'other' : kind;
  const lineNow = money && odds && maker && odd !== 100 ? oddsLabel(odd) : null;

  const send = async () => {
    if (!who && !toGroup) return;
    setBusy(true);
    setErr('');
    try {
      if (toGroup) {
        const b = await api.createOpenBet({
          settleAt: when.at ?? null,
          groupId: toGroup.id, terms: terms.trim(), makerCall: mine.trim(), takerCall: theirs.trim(),
          stakes: mineStake, takerStakes: odds ? theirStake : null, stakesKind: kindNow,
          settleBy: when.date, settleLabel: when.rough ?? null, oddsLine: lineNow, maxTakers: spots, spread: spreadNow,
        });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        setMade(b);
        setStep('sent');
        return;
      }
      if (!who) return;
      const b = await api.createBet({
        takerPhone: who.phone, takerId: who.profileId, takerName: who.name, terms: terms.trim(), makerCall: mine.trim(), takerCall: theirs.trim(),
        stakes: mineStake, takerStakes: odds ? theirStake : null,
        // A typed number in "Something else" is still money ("25" was saved as "$25" above).
        stakesKind: kindNow, settleBy: when.date, settleLabel: when.rough ?? null,
        visibility: watchGroup ? 'group' : visibility, groupId: watchGroup?.id ?? null,
        oddsLine: lineNow, spread: spreadNow, settleAt: when.at ?? null,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setMade(b);
      setStep('sent');
      if (!who.onApp) sendInvite(who.phone, inviteText(b, profile?.name ?? ''), 'sms');
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const rivals = useMemo(() => {
    const seen = new Set<string>();
    const out: Person[] = [];
    for (const v of [...views].sort((a, b) => b.bet.updated_at.localeCompare(a.bet.updated_at))) {
      if (seen.has(v.theirPhone)) continue;
      seen.add(v.theirPhone);
      // A rival you only know through the app has no number on this phone; bet them by profile instead.
      out.push({ phone: v.canText ? v.theirPhone : '', profileId: v.theirId ?? undefined, name: nameFor(v.theirPhone, v.theirId),
        onApp: !!v.theirId, image: imageFor(v.theirPhone, v.theirId) });
    }
    return out.slice(0, 8);
  }, [views, nameFor, imageFor]);

  /* ---------- sent: thrown out to a group ---------- */
  if (step === 'sent' && toGroup && made) {
    return (
      <View style={{ flex: 1, backgroundColor: t.brand, paddingTop: ins.top + 10, paddingBottom: ins.bottom + 14 }}>
        <StatusBar style="light" />
        <View style={{ flex: 1, justifyContent: 'flex-end', paddingHorizontal: 22, gap: 14, paddingBottom: 28 }}>
          <Text style={st.sentTitle}>Thrown out.</Text>
          <Text style={st.sentSub}>Everyone in {toGroup.name} just got a ping. {spots === 1 ? 'First to shake takes it.' : `The first ${spots} to shake each get a bet with you.`} It stays open for 24 hours.</Text>
        </View>
        <View style={{ paddingHorizontal: 20, gap: 10 }}>
          <Btn label="Done" kind="paper" big onPress={() => router.back()} />
        </View>
      </View>
    );
  }

  /* ---------- sent ---------- */
  if (step === 'sent' && who && made) {
    const msg = inviteText(made, profile?.name ?? '');
    return (
      <View style={{ flex: 1, backgroundColor: t.brand, paddingTop: ins.top + 10, paddingBottom: ins.bottom + 14 }}>
        <StatusBar style="light" />
        <View style={{ flex: 1, justifyContent: 'flex-end', paddingHorizontal: 22, gap: 14, paddingBottom: 28 }}>
          <Text style={st.sentTitle}>Sent.</Text>
          <Text style={st.sentSub}>
            {who.onApp ? `${them} just got it. You’ll feel it when they shake.` : `${them} isn’t on Shake On It yet. Your text brings them in, and the bet waits for them.`}
          </Text>
          {!who.onApp ? (
            <View style={[st.quote, { borderColor: 'rgba(255,255,255,0.35)' }]}>
              <T v="mono" c="rgba(255,255,255,0.75)">what {them.toLowerCase()} gets</T>
              <T v="body" c="#FFFFFF">{msg}</T>
            </View>
          ) : null}
        </View>
        <View style={{ paddingHorizontal: 20, gap: 10 }}>
          {!who.onApp ? (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Btn label={`Text ${them}`} kind="glass" style={{ flex: 1 }} onPress={() => sendInvite(who.phone, msg, 'sms')} />
              <Btn label="Share link" kind="glass" style={{ flex: 1 }} onPress={() => sendInvite(null, msg, 'share')} />
            </View>
          ) : null}
          <Btn label="Done" kind="paper" big onPress={() => router.back()} />
        </View>
      </View>
    );
  }

  /* ---------- review (brand field) ---------- */
  if (step === 'review' && (who || toGroup)) {
    return (
      <RevealContext.Provider value={kb.reveal}>
      <KeyboardAvoidingView behavior={iosPad} style={{ flex: 1, backgroundColor: t.brand, paddingTop: ins.top + 6 }}>
        <StatusBar style="light" />
        <TopBar idx={idx} onBack={back} onColor />
        <ScrollView {...kb.scrollProps} contentContainerStyle={{ padding: 22, paddingBottom: 30, gap: 28 }} showsVerticalScrollIndicator={false}>
          <Poster
            terms={terms.trim()}
            me={{ name: profile?.name ?? 'You', seed: session?.phone ?? 'me', call: mine.trim(), image: profile?.avatar_url }}
            them={toGroup ? { name: `Anyone in ${toGroup.name}`, seed: toGroup.id, call: theirs.trim(), image: null }
              : { name: who!.name, seed: who!.phone || who!.profileId || 'x', call: theirs.trim(), image: who!.image }}
            stakes={mineStake}
            theirStakes={odds ? theirStake : null}
            line={money && odds && maker && odd !== 100 ? oddsLabel(odd) : null}
            settleBy={when.date}
            settleLabel=""
            pending="them"
            invited={!toGroup && !who!.onApp}
            fg="#FFFFFF"
            sub="rgba(255,255,255,0.72)"
          />

          {/* Timing: optional, one line until you want it. */}
          <View style={{ gap: 10 }}>
            <View style={st.timingHead}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T v="mono" c="rgba(255,255,255,0.75)">when we’ll know</T>
                <T v="bodyStrong" c="#FFFFFF" lines={1}>{(when.rough ?? 'whenever').replace(/^./, (c) => c.toUpperCase())}</T>
              </View>
              <Press onPress={() => setTiming((x) => !x)} accessibilityLabel="Change when the bet settles">
                <T v="bodyStrong" c="#FFFFFF" style={{ textDecorationLine: 'underline' }}>{timing ? 'Done' : 'Change'}</T>
              </Press>
            </View>
            {timing ? (
              <>
                <View style={st.wrap}>
                  {whenChoices().map((o) => {
                    const on = when.label === o.label;
                    return (
                      <Press key={o.label} onPress={() => { setWhen(o); setDescribed(''); }}
                        style={[st.whenChip, on && { backgroundColor: '#FFFFFF' }]} accessibilityLabel={o.label}>
                        <T v="bodyStrong" c={on ? t.brand : '#FFFFFF'} style={{ fontSize: 15 }}>{o.label}</T>
                      </Press>
                    );
                  })}
                </View>
                <Field
                  onColor
                  label="or describe it"
                  value={described}
                  onChangeText={(s) => {
                    setDescribed(s);
                    setWhen(s.trim() ? { label: 'custom', date: null, rough: s.trim() } : WHENEVER);
                  }}
                  placeholder="after the Super Bowl"
                  maxLength={60}
                />
                <DatePick when={when} onPick={(w) => { setWhen(w); setDescribed(''); }} />
              </>
            ) : null}
          </View>

          {toGroup ? (
            <View style={{ gap: 10 }}>
              {FEATURES.multiTakers ? <T v="mono" c="rgba(255,255,255,0.75)">how many can take it</T> : <T v="mono" c="rgba(255,255,255,0.75)">who can take it</T>}
              {FEATURES.multiTakers ? <View style={st.wrap}>
                {[1, 2, 3, 5].map((n) => (
                  <Press key={n} onPress={() => setSpots(n)} style={[st.whenChip, spots === n && { backgroundColor: '#FFFFFF' }]} accessibilityLabel={`${n} can take it`}>
                    <T v="bodyStrong" c={spots === n ? t.brand : '#FFFFFF'} style={{ fontSize: 15 }}>{n === 1 ? 'Just 1' : `Up to ${n}`}</T>
                  </Press>
                ))}
              </View> : null}
              <T v="small" c="rgba(255,255,255,0.85)">
                {spots === 1
                  ? `Anyone in ${toGroup.name}. First to shake takes it.`
                  : `The first ${spots} people in ${toGroup.name} to shake each get their own bet with you, same stakes.`}
                {' '}Everyone gets a ping, it stays open for 24 hours, and only the group can see it.
              </T>
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              <T v="mono" c="rgba(255,255,255,0.75)">who can see it</T>
              <View style={st.toggle}>
                {(['public', 'private'] as Visibility[]).map((v) => {
                  const on = !watchGroup && visibility === v;
                  return (
                    <Press key={v} onPress={() => { setWatchGroup(null); setVisibility(v); }} style={[st.toggleOpt, on && { backgroundColor: '#FFFFFF' }]} flex={1}>
                      <T v="bodyStrong" c={on ? t.brand : '#FFFFFF'} center>{v === 'public' ? 'Public' : 'Private'}</T>
                    </Press>
                  );
                })}
              </View>
              {myGroups.length ? (
                // Or just one group: a 1v1 only that group can watch.
                <View style={st.wrap}>
                  {myGroups.map((g) => {
                    const on = watchGroup?.id === g.id;
                    return (
                      <Press key={g.id} onPress={() => setWatchGroup(on ? null : { id: g.id, name: g.name })}
                        style={[st.whenChip, on && { backgroundColor: '#FFFFFF' }]} accessibilityLabel={`Only ${g.name} can see it`}>
                        <T v="bodyStrong" c={on ? t.brand : '#FFFFFF'} style={{ fontSize: 15 }}>Only {g.name}</T>
                      </Press>
                    );
                  })}
                </View>
              ) : null}
              <T v="small" c="rgba(255,255,255,0.85)">
                {watchGroup
                  ? `Once you both shake, only ${watchGroup.name} can see it, watch it, and talk trash.`
                  : visibility === 'public'
                    ? 'Once you both shake, friends can see it, watch it, and talk trash.'
                    : 'Only you and ' + them + '. Nobody else ever sees it.'}
              </T>
            </View>
          )}
          {err ? <T v="bodyStrong" c="#FFFFFF">{err}</T> : null}
        </ScrollView>
        <View onLayout={(e) => kb.setFooterHeight(e.nativeEvent.layout.height)} style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: footPad }}>
          <Btn label={toGroup ? `Throw it out to ${toGroup.name}` : `Send to ${them}`} kind="paper" big loading={busy} onPress={send} />
        </View>
      </KeyboardAvoidingView>
      </RevealContext.Provider>
    );
  }

  /* ---------- who / what / stakes ---------- */
  if (step === 'who') kb.setFooterHeight(0); // no Next button on this step
  return (
    <RevealContext.Provider value={kb.reveal}>
    <KeyboardAvoidingView behavior={iosPad} style={{ flex: 1, backgroundColor: t.bg, paddingTop: ins.top + 6 }}>
      <StatusBar style={t.statusBar} />
      <TopBar idx={idx} onBack={back} />

      <ScrollView {...kb.scrollProps} contentContainerStyle={{ padding: 20, paddingBottom: kb.shown ? 20 : 40, gap: 24 }} showsVerticalScrollIndicator={false}>
        {step === 'who' && (
          <Who
            people={people}
            rivals={rivals}
            access={access}
            selfPhone={session?.phone ?? ''}
            onAllow={() => loadContacts(true)}
            onPick={(p) => { setToGroup(null); setWho(p); setStep('what'); setTimeout(() => termsRef.current?.focus(), 350); }}
            groups={myGroups}
            onPickGroup={(g) => { setWho(null); setToGroup({ id: g.id, name: g.name }); setStep('what'); setTimeout(() => termsRef.current?.focus(), 350); }}
          />
        )}

        {step === 'what' && (
          <>
            <T v="display">What’s the bet?</T>
            {spread ? (
              <SpreadForm
                teamA={teamA} teamB={teamB} line={spLine} side={spSide} them={them}
                setTeamA={setTeamA} setTeamB={setTeamB} setLine={setSpLine} setSide={setSpSide}
                onOff={() => { setSpread(false); setTerms(''); setMine('Yes'); setTheirs('No'); }}
              />
            ) : (
            <>
            <TextInput
              ref={termsRef}
              value={terms}
              onChangeText={setTerms}
              placeholder="UVA beats UNC this weekend"
              placeholderTextColor={t.ink3}
              selectionColor={t.brand}
              multiline
              maxLength={200}
              style={[st.terms, { color: t.ink }, webNoOutline]}
              accessibilityLabel="The bet"
            />
            {!customSides ? (
              // The common case: one claim, you're on Yes or No, they get the other. Yes is pre-picked,
              // since whoever writes the claim is usually backing it.
              <View style={{ gap: 12 }}>
                <View style={st.yesNo}>
                  {(['Yes', 'No'] as const).map((side) => {
                    const on = mine === side;
                    return (
                      <Press key={side} flex={1} onPress={() => { setMine(side); setTheirs(side === 'Yes' ? 'No' : 'Yes'); }}
                        style={[st.yn, on ? { backgroundColor: t.brand, borderColor: t.brand } : { borderColor: t.line }]}
                        accessibilityLabel={`I say ${side.toLowerCase()}`}>
                        <Text style={[st.ynText, { color: on ? '#FFFFFF' : t.ink }]}>{side}</Text>
                      </Press>
                    );
                  })}
                </View>
                <View style={st.ynFoot}>
                  <T v="mono" c={t.ink2}>{them.toLowerCase()} gets {theirs.toLowerCase()}</T>
                  <Press onPress={() => setCustomSides(true)} accessibilityLabel="Write different sides">
                    <T v="bodyStrong" c={t.ink2} style={{ textDecorationLine: 'underline' }}>Different sides</T>
                  </Press>
                </View>
              </View>
            ) : (
              // Escape hatch for bets that aren't a yes/no claim: "Eagles or Cowboys", "Over/under 50".
              <View style={{ gap: 12 }}>
                <View style={st.wrap}>
                  {SIDES.filter((s) => s.mine !== 'Yes').map((s) => {
                    const on = mine === s.mine && theirs === s.theirs;
                    return (
                      <Press key={s.label} onPress={() => { setMine(s.mine); setTheirs(s.theirs); }} accessibilityLabel={s.label}>
                        <Text style={[st.side, { color: on ? t.brand : t.ink2, textDecorationLine: on ? 'underline' : 'none' }]}>{s.label}</Text>
                      </Press>
                    );
                  })}
                </View>
                <View style={st.callRow}>
                  <View style={{ flex: 1 }}><Field label="you say" value={mine} onChangeText={setMine} maxLength={120} /></View>
                  <View style={{ flex: 1 }}><Field label={`${them.toLowerCase()} says`} value={theirs} onChangeText={setTheirs} maxLength={120} /></View>
                </View>
                <Press onPress={() => { setCustomSides(false); setMine('Yes'); setTheirs('No'); }} accessibilityLabel="Back to yes or no">
                  <T v="bodyStrong" c={t.ink2} style={{ textDecorationLine: 'underline' }}>Back to yes / no</T>
                </Press>
              </View>
            )}
            {FEATURES.money ? <Press onPress={() => { setSpread(true); setCustomSides(false); }} accessibilityLabel="Sports spread">
              <T v="bodyStrong" c={t.ink2} style={{ textDecorationLine: 'underline' }}>Sports spread (Duke -3.5)</T>
            </Press> : null}
            </>
            )}
          </>
        )}

        {step === 'stakes' && (
          <>
            <T v="display">What’s on the line?</T>
            {FEATURES.money ? <View style={[st.toggle, { backgroundColor: t.sunk }]}>
              {[true, false].map((m) => (
                <Press key={String(m)} onPress={() => setMoney(m)} style={[st.toggleOpt, money === m && { backgroundColor: t.ink }]} flex={1}>
                  <T v="bodyStrong" c={money === m ? t.bg : t.ink2} center>{m ? 'Money' : 'Something else'}</T>
                </Press>
              ))}
            </View> : null}

            {!odds ? (
              money ? (
                <View style={{ gap: 14 }}>
                  <Field
                    label="loser owes"
                    value={amt ? `$${amt}` : ''}
                    onChangeText={(v) => setAmt(cleanAmount(v))}
                    placeholder="$25"
                    keyboardType="decimal-pad"
                    big
                    accessibilityLabel="Amount the loser owes"
                  />
                  <View style={st.wrap}>
                    {AMOUNTS.map((a) => (
                      <Press key={a} onPress={() => setAmt(a)} style={[st.chip, { borderColor: amt === a ? t.ink : t.line }, amt === a && { backgroundColor: t.ink }]} accessibilityLabel={`$${a}`}>
                        <T v="bodyStrong" c={amt === a ? t.bg : t.ink}>${a}</T>
                      </Press>
                    ))}
                  </View>
                </View>
              ) : (
                <View style={{ gap: 14 }}>
                  <Field
                    label="loser owes"
                    value={STAKES.some((s) => s.label === stakes) ? '' : stakes}
                    onChangeText={(v) => { setStakes(v); setKind('other'); }}
                    placeholder="50 push-ups"
                    maxLength={120}
                  />
                  <View>
                    {STAKES.map((s, i) => (
                      <Option key={s.label} label={s.label} first={i === 0} on={stakes === s.label}
                        onPress={() => { setStakes(s.label); setKind(s.kind); }} />
                    ))}
                  </View>
                </View>
              )
            ) : (
              <View style={{ gap: 22 }}>
                {money ? (
                  <>
                    {!maker ? (
                      <>
                        {/* Plain version first: just say what each side owes. */}
                        <Field label={`if you lose, you owe ${them.toLowerCase()}`} value={amt ? `$${amt}` : ''} onChangeText={(v) => setAmt(cleanAmount(v))} placeholder="$50" keyboardType="decimal-pad" big />
                        <Field label={`if ${them.toLowerCase()} loses, they owe you`} value={theirAmt ? `$${theirAmt}` : ''} onChangeText={(v) => setTheirAmt(cleanAmount(v))} placeholder="$10" keyboardType="decimal-pad" big />
                        <View style={{ gap: 6 }}>
                          <Btn label="Create odds" kind="outline" onPress={() => setMaker(true)} />
                          <T v="small" c={t.ink2} center>Know your odds? Set a line like +250 and we’ll do the math.</T>
                        </View>
                      </>
                    ) : (
                      <>
                        <Field label="you risk" value={amt ? `$${amt}` : ''} onChangeText={(v) => setAmt(cleanAmount(v))} placeholder="$10" keyboardType="decimal-pad" big accessibilityLabel="Amount you risk" />
                        {/* Make the odds: step toward long shot (+) or favorite (-) depending on how likely your side is. */}
                        <View style={{ gap: 10 }}>
                          <T v="mono" c={t.ink2}>your odds</T>
                          <View style={st.oddsRow}>
                            <Press onPress={() => setLine((i) => Math.max(0, i - 1))} disabled={line === 0}
                              style={[st.step, { borderColor: t.line, opacity: line === 0 ? 0.35 : 1 }]} accessibilityLabel="More likely: shorter odds">
                              <Text style={[st.stepText, { color: t.ink }]}>−</Text>
                            </Press>
                            <View style={{ flex: 1, alignItems: 'center' }}>
                              <Text style={[st.oddsNum, { color: odd === 100 ? t.ink : t.brand }]}>{oddsLabel(odd)}</Text>
                              <T v="mono" c={t.ink2}>{Math.round(chance(odd) * 100)}% · {feel(chance(odd))}</T>
                            </View>
                            <Press onPress={() => setLine((i) => Math.min(LADDER.length - 1, i + 1))} disabled={line === LADDER.length - 1}
                              style={[st.step, { borderColor: t.line, opacity: line === LADDER.length - 1 ? 0.35 : 1 }]} accessibilityLabel="Less likely: longer odds">
                              <Text style={[st.stepText, { color: t.ink }]}>+</Text>
                            </Press>
                          </View>
                          <T v="small" c={t.ink2} center>Long shot? Tap +. Sure thing? Tap −.</T>
                        </View>
                        <Press onPress={() => setMaker(false)} accessibilityLabel="Type both amounts instead">
                          <T v="bodyStrong" c={t.ink2} style={{ textDecorationLine: 'underline' }}>Type both amounts instead</T>
                        </Press>
                      </>
                    )}
                  </>
                ) : (
                  <>
                    <Field label="if you lose, you have to" value={stakes} onChangeText={setStakes} placeholder="Buy dinner" maxLength={120} />
                    <Field label={`if ${them.toLowerCase()} loses, they have to`} value={theirStakes} onChangeText={setTheirStakes} placeholder="Do 50 push-ups" maxLength={120} />
                  </>
                )}
                {mineStake && theirStake ? (
                  money ? (
                    <View style={{ gap: 4 }}>
                      <T v="bodyStrong" c={t.brand}>You risk {mineStake} to win {theirStake}</T>
                      <T v="mono" c={t.ink2}>{them.toLowerCase()} risks {theirStake} to win {mineStake}</T>
                    </View>
                  ) : (
                    <T v="mono" c={t.brand}>you: {mineStake.toLowerCase()} · {them.toLowerCase()}: {theirStake.toLowerCase()}</T>
                  )
                ) : null}
              </View>
            )}

            <Press onPress={() => setOdds((o) => !o)} accessibilityLabel={odds ? 'Same stakes for both' : 'Different stakes for each side'}>
              <T v="bodyStrong" c={t.ink2} style={{ textDecorationLine: 'underline' }}>{odds ? 'Same for both of us' : FEATURES.money ? 'Different odds' : 'Different stakes for each side'}</T>
            </Press>
          </>
        )}

        {err ? <T v="small" c={t.bad}>{err}</T> : null}
      </ScrollView>

      {step !== 'who' && (
        <View onLayout={(e) => kb.setFooterHeight(e.nativeEvent.layout.height)} style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: footPad }}>
          <Btn label="Next" kind="ink" big disabled={!canNext} onPress={next} />
        </View>
      )}
    </KeyboardAvoidingView>
    </RevealContext.Provider>
  );
}

function TopBar({ idx, onBack, onColor }: { idx: number; onBack: () => void; onColor?: boolean }) {
  const t = useTheme();
  const fg = onColor ? '#FFFFFF' : t.ink;
  return (
    <View style={st.top}>
      <Press onPress={onBack} style={[st.nav, { backgroundColor: onColor ? 'rgba(255,255,255,0.16)' : t.surface }]} accessibilityLabel={idx ? 'Back' : 'Close'}>
        {idx ? <View style={{ transform: [{ rotate: '180deg' }] }}><Chevron color={fg} size={22} /></View> : <Close color={fg} />}
      </Press>
      <View style={st.progress}>
        {ORDER.map((s, i) => (
          <View key={s} style={[st.pseg, { backgroundColor: i <= idx ? (onColor ? '#FFFFFF' : t.brand) : onColor ? 'rgba(255,255,255,0.3)' : t.line }]} />
        ))}
      </View>
      <T v="mono" c={onColor ? 'rgba(255,255,255,0.8)' : t.ink3}>{idx + 1}/{ORDER.length}</T>
    </View>
  );
}

/**
 * "Or choose the date": the next 60 days, plus an optional time in 15-minute steps.
 * With a time, both people get pinged the moment it passes ("It's over. Who won?").
 */
function DatePick({ when, onPick }: { when: When; onPick: (w: When) => void }) {
  const t = useTheme();
  const [open, setOpen] = useState(when.label === 'pick');
  const [day, setDay] = useState<Date | null>(null);
  const [mins, setMins] = useState<number | null>(null); // minutes after midnight; null = no time
  const days = useMemo(() => {
    const base = new Date(); base.setHours(0, 0, 0, 0);
    return Array.from({ length: 60 }, (_, i) => { const d = new Date(base); d.setDate(base.getDate() + i); return d; });
  }, []);
  const pick = (d: Date | null, m: number | null) => {
    setDay(d); setMins(m);
    if (!d) return;
    const at = m === null ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(m / 60), m % 60);
    onPick({ label: 'pick', date: ymd(d), rough: m === null ? dayName(d) : `${dayName(d)} at ${clock(m)}`, at: at ? at.toISOString() : null });
  };
  const step = (dm: number) => pick(day, Math.max(0, Math.min(24 * 60 - 15, (mins ?? 20 * 60) + dm)));
  if (!open) {
    return (
      <Press onPress={() => setOpen(true)} accessibilityLabel="Choose the date" style={{ alignSelf: 'flex-start' }}>
        <T v="bodyStrong" c="#FFFFFF" style={{ textDecorationLine: 'underline' }}>or choose the date</T>
      </Press>
    );
  }
  return (
    <View style={{ gap: 10 }}>
      <T v="mono" c="rgba(255,255,255,0.75)">choose the date</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {days.map((d, i) => {
          const on = !!day && d.getTime() === day.getTime() && when.label === 'pick';
          return (
            <Press key={i} onPress={() => pick(d, mins)} style={[st.dayChip, on && { backgroundColor: '#FFFFFF' }]} accessibilityLabel={dayName(d)}>
              <T v="mono" c={on ? t.brand : 'rgba(255,255,255,0.75)'} center>{i === 0 ? 'today' : i === 1 ? 'tmrw' : DAYS[d.getDay()].toLowerCase()}</T>
              <T v="h2" c={on ? t.brand : '#FFFFFF'} center>{d.getDate()}</T>
              <T v="mono" c={on ? t.brand : 'rgba(255,255,255,0.75)'} center>{MONTHS[d.getMonth()].toLowerCase()}</T>
            </Press>
          );
        })}
      </ScrollView>
      {day ? (
        mins === null ? (
          <Press onPress={() => pick(day, 20 * 60)} accessibilityLabel="Add a time" style={{ alignSelf: 'flex-start' }}>
            <T v="bodyStrong" c="#FFFFFF" style={{ textDecorationLine: 'underline' }}>+ add a time (we’ll ping you both)</T>
          </Press>
        ) : (
          <View style={{ gap: 6 }}>
            <View style={st.oddsRow}>
              <Press onPress={() => step(-15)} style={[st.step, { borderColor: 'rgba(255,255,255,0.4)' }]} accessibilityLabel="Earlier">
                <Text style={[st.stepText, { color: '#FFFFFF' }]}>−</Text>
              </Press>
              <View style={{ flex: 1, alignItems: 'center' }}>
                <Text style={[st.oddsNum, { color: '#FFFFFF', fontSize: 40, lineHeight: 46 }]}>{clock(mins)}</Text>
              </View>
              <Press onPress={() => step(15)} style={[st.step, { borderColor: 'rgba(255,255,255,0.4)' }]} accessibilityLabel="Later">
                <Text style={[st.stepText, { color: '#FFFFFF' }]}>+</Text>
              </Press>
            </View>
            <View style={st.timingHead}>
              <T v="small" c="rgba(255,255,255,0.8)">You both get a ping at {clock(mins)} to call it.</T>
              <Press onPress={() => pick(day, null)} accessibilityLabel="No time">
                <T v="bodyStrong" c="#FFFFFF" style={{ textDecorationLine: 'underline' }}>No time</T>
              </Press>
            </View>
          </View>
        )
      ) : null}
    </View>
  );
}

/** Two teams, a line in half points, and your side. The final score settles it. */
function SpreadForm({ teamA, teamB, line, side, them, setTeamA, setTeamB, setLine, setSide, onOff }: {
  teamA: string; teamB: string; line: number; side: 'a' | 'b'; them: string;
  setTeamA: (v: string) => void; setTeamB: (v: string) => void; setLine: (n: number) => void; setSide: (s: 'a' | 'b') => void; onOff: () => void;
}) {
  const t = useTheme();
  const a = teamA.trim() || 'Team 1', b = teamB.trim() || 'Team 2';
  const sides = spreadSides({ a, b, line });
  const step = (d: number) => setLine(Math.max(-60, Math.min(60, line + d)));
  return (
    <View style={{ gap: 16 }}>
      <View style={st.callRow}>
        <View style={{ flex: 1 }}><Field label="team" value={teamA} onChangeText={setTeamA} placeholder="Duke" maxLength={40} /></View>
        <View style={{ flex: 1 }}><Field label="vs" value={teamB} onChangeText={setTeamB} placeholder="UNC" maxLength={40} /></View>
      </View>
      <View style={{ gap: 6 }}>
        <T v="mono" c={t.ink2}>{a.toLowerCase()}’s spread</T>
        <View style={st.oddsRow}>
          <Press onPress={() => step(-0.5)} style={[st.step, { borderColor: t.line }]} accessibilityLabel="Bigger favorite">
            <Text style={[st.stepText, { color: t.ink }]}>−</Text>
          </Press>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={[st.oddsNum, { color: t.brand }]}>{spreadLine(line)}</Text>
          </View>
          <Press onPress={() => step(0.5)} style={[st.step, { borderColor: t.line }]} accessibilityLabel="Bigger underdog">
            <Text style={[st.stepText, { color: t.ink }]}>+</Text>
          </Press>
        </View>
        <T v="small" c={t.ink2} center>{line < 0 ? `${a} has to win by more than ${-line}.` : line > 0 ? `${a} can lose by less than ${line} and still cover.` : 'Pick ’em: whoever wins, wins.'}</T>
      </View>
      <View style={{ gap: 8 }}>
        <T v="mono" c={t.ink2}>you take</T>
        <View style={st.yesNo}>
          {(['a', 'b'] as const).map((k) => {
            const on = side === k;
            return (
              <Press key={k} flex={1} onPress={() => setSide(k)}
                style={[st.yn, on ? { backgroundColor: t.brand, borderColor: t.brand } : { borderColor: t.line }]}
                accessibilityLabel={`I take ${sides[k]}`}>
                <Text style={[st.ynText, { color: on ? '#FFFFFF' : t.ink, fontSize: 22 }]} numberOfLines={1} adjustsFontSizeToFit>{sides[k]}</Text>
              </Press>
            );
          })}
        </View>
        <View style={st.ynFoot}>
          <T v="mono" c={t.ink2}>{them.toLowerCase()} gets {(side === 'a' ? sides.b : sides.a).toLowerCase()}</T>
          <Press onPress={onOff} accessibilityLabel="Back to a regular bet">
            <T v="bodyStrong" c={t.ink2} style={{ textDecorationLine: 'underline' }}>Regular bet</T>
          </Press>
        </View>
        <T v="small" c={t.ink3}>When it’s over, enter the final score and the app works out who covered.</T>
      </View>
    </View>
  );
}

function Who({ people, rivals, access, selfPhone, onAllow, onPick, groups, onPickGroup }: {
  people: Person[]; rivals: Person[]; access: string; selfPhone: string; onAllow: () => void; onPick: (p: Person) => void;
  groups: GroupSummary[]; onPickGroup: (g: GroupSummary) => void;
}) {
  const t = useTheme();
  const [q, setQ] = useState('');
  const query = q.trim().toLowerCase();

  // Everyone comes from your synced contacts; nobody types a phone number.
  const list = useMemo(() => {
    const f = people.filter((p) => p.phone !== selfPhone && (!query || p.name.toLowerCase().includes(query)));
    return { on: f.filter((p) => p.onApp), off: f.filter((p) => !p.onApp).slice(0, query ? 80 : 120) };
  }, [people, query, selfPhone]);

  const noContacts = access !== 'granted' && access !== 'limited';

  // Each friend's grip, so you see who pays before you bet them.
  const [grips, setGrips] = useState<Record<string, Grip>>({});
  const ids = useMemo(() => people.filter((p) => p.onApp && p.profileId).map((p) => p.profileId!).slice(0, 300), [people]);
  useEffect(() => { api.grips(ids).then(setGrips).catch(() => {}); }, [ids]);

  return (
    <>
      <T v="display">Who are you betting?</T>

      {!noContacts ? (
        <View style={[st.search, { borderBottomColor: t.ink }]}>
          <Search color={t.ink2} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="Search your contacts"
            placeholderTextColor={t.ink3}
            selectionColor={t.brand}
            autoCorrect={false}
            style={[st.searchInput, { color: t.ink }, webNoOutline]}
            accessibilityLabel="Search your contacts"
          />
        </View>
      ) : null}

      {!query && groups.length > 0 && (
        // Throw it out to a group: everyone gets a ping, first to shake takes it.
        <View style={{ gap: 8 }}>
          <T v="mono" c={t.ink2}>throw it out to a group</T>
          <View style={st.wrap}>
            {groups.map((g) => (
              <Press key={g.id} onPress={() => onPickGroup(g)} style={[st.groupChip, { borderColor: t.ink }]} accessibilityLabel={`Throw it out to ${g.name}`}>
                <GroupsIcon color={t.ink} size={18} />
                <T v="bodyStrong">{g.name}</T>
              </Press>
            ))}
          </View>
        </View>
      )}

      {!query && rivals.length > 0 && (
        <View style={{ gap: 12 }}>
          <T v="mono" c={t.ink2}>usual suspects</T>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 16 }}>
            {rivals.map((p) => (
              <Press key={p.phone} onPress={() => onPick(p)} style={{ alignItems: 'center', gap: 6, width: 62 }} accessibilityLabel={p.name}>
                <Avatar name={p.name} seed={p.phone} image={p.image} size={58} />
                <T v="small" lines={1} style={{ fontFamily: font.bold }}>{p.name.split(' ')[0]}</T>
              </Press>
            ))}
          </ScrollView>
        </View>
      )}

      {noContacts ? (
        <View style={{ gap: 14 }}>
          <T v="body" c={t.ink2}>
            {access === 'unsupported'
              ? 'Contacts live in the phone app. Bet people you’ve bet before, or find them from Friends.'
              : 'Pick anyone from your contacts. We only use numbers to match friends, and never store your address book.'}
          </T>
          {access !== 'unsupported' ? <Btn label="Sync contacts" kind="brand" onPress={onAllow} /> : null}
        </View>
      ) : null}

      {list.on.length > 0 && <Group title="on shake on it">{list.on.map((p, i) => <PersonRow key={p.phone} p={p} grip={p.profileId ? grips[p.profileId] : undefined} first={i === 0} onPress={() => onPick(p)} />)}</Group>}
      {list.off.length > 0 && <Group title="gets a text with a download link">{list.off.map((p, i) => <PersonRow key={p.phone} p={p} first={i === 0} onPress={() => onPick(p)} />)}</Group>}
      {query && !list.on.length && !list.off.length ? (
        <T v="small" c={t.ink2}>No one in your contacts by that name.</T>
      ) : null}
    </>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ gap: 4 }}>
      <T v="mono" c={t.ink2}>{title}</T>
      <View>{children}</View>
    </View>
  );
}

function PersonRow({ p, grip, onPress, first }: { p: Person; grip?: Grip; onPress: () => void; first: boolean }) {
  const t = useTheme();
  return (
    <Press onPress={onPress} scaleTo={0.99} style={[st.person, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line }]} accessibilityLabel={`Bet ${p.name}`}>
      <Avatar name={p.name} seed={p.phone} image={p.image} size={44} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T v="h2" lines={1}>{p.name}</T>
        <T v="mono" c={t.ink3} lines={1}>{[gripTag(grip), pretty(p.phone)].filter(Boolean).join(' · ')}</T>
      </View>
      {p.onApp ? <View style={[st.dot, { backgroundColor: t.brand }]} /> : null}
    </Press>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 14 },
  nav: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  progress: { flex: 1, flexDirection: 'row', gap: 4 },
  pseg: { flex: 1, height: 4, borderRadius: 2 },
  terms: { fontFamily: font.black, fontSize: 36, lineHeight: 38, letterSpacing: -0.56, minHeight: 120, textAlignVertical: 'top', padding: 0 },
  oddsRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  step: { width: 56, height: 56, borderRadius: 28, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontFamily: font.black, fontSize: 30, lineHeight: 34 },
  oddsNum: { fontFamily: font.black, fontSize: 48, lineHeight: 52, letterSpacing: -0.7 },
  chip: { borderWidth: 1.5, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8 },
  groupChip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1.5, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 6 },
  side: { fontFamily: font.heavy, fontSize: 16, letterSpacing: -0.1 },
  callRow: { flexDirection: 'row', gap: 16 },
  yesNo: { flexDirection: 'row', gap: 10 },
  yn: { height: 72, borderRadius: radius.lg, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  ynText: { fontFamily: font.black, fontSize: 30, letterSpacing: -0.42 },
  ynFoot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  timingHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  dayChip: { width: 58, borderRadius: radius.md, paddingVertical: 8, backgroundColor: 'rgba(255,255,255,0.16)', gap: 2 },
  whenChip: { borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 9, backgroundColor: 'rgba(255,255,255,0.16)' },
  toggle: { flexDirection: 'row', borderRadius: radius.md, padding: 4, backgroundColor: 'rgba(255,255,255,0.16)' },
  toggleOpt: { borderRadius: radius.sm + 2, paddingVertical: 12 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 2, paddingBottom: 4 },
  searchInput: { flex: 1, fontFamily: font.heavy, fontSize: 22, letterSpacing: -0.21, height: 48 },
  allow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5, borderRadius: radius.md, padding: 16 },
  person: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  quote: { borderLeftWidth: 3, paddingLeft: 14, gap: 4, marginTop: 8 },
  sentTitle: { fontFamily: font.black, fontSize: 96, lineHeight: 88, letterSpacing: -1.75, color: '#FFFFFF' },
  sentSub: { fontFamily: font.heavy, fontSize: 22, lineHeight: 26, letterSpacing: -0.21, color: '#FFFFFF' },
});
