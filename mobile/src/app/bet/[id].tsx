import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { api } from '@/lib/api';
import { ago, flipLine, spreadOutcome, timeLeft, type View as BetView } from '@/lib/bets';
import { inviteText, sendInvite } from '@/lib/invite';
import { betMenu, commentMenu, reportBet } from '@/lib/safety';
import { field, font, useTheme } from '@/lib/theme';
import type { BetDetail, BetEvent, Outcome } from '@/lib/types';
import { cashAmount, openVenmo } from '@/lib/venmo';
import { useData } from '@/state/data';
import { useSession } from '@/state/session';
import { status as spectatorStatus } from '@/components/FeedRow';
import { Moment } from '@/components/Moment';
import { NavButton, Screen } from '@/components/Screen';
import { ShakeToAccept } from '@/components/ShakeToAccept';
import { Poster } from '@/components/Poster';
import { Avatar, Btn, Press, T } from '@/components/ui';
import { FEATURES } from '@/lib/features';

const W = '#FFFFFF';
const W2 = 'rgba(255,255,255,0.72)';

export default function BetPage() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { byId, nameFor, imageFor, refresh, venmoFor } = useData();
  const { profile, session } = useSession();
  const v = byId(id);
  const [detail, setDetail] = useState<BetDetail | null | undefined>(undefined);
  const [events, setEvents] = useState<BetEvent[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');
  const [moment, setMoment] = useState<null | { title: string; sub: string; color: string }>(null);
  const [choosing, setChoosing] = useState(false);
  // Spread bets are called from the final score.
  const [scoreA, setScoreA] = useState('');
  const [scoreB, setScoreB] = useState('');
  const [pulling, setPulling] = useState(false);
  const [venmoPending, setVenmoPending] = useState(false);
  const [draft, setDraft] = useState('');

  const loadSocial = useCallback(() => {
    api.betView(id).then(setDetail).catch(() => setDetail(null));
  }, [id]);

  useEffect(() => {
    loadSocial();
    if (v) api.listEvents(v.bet.id).then(setEvents).catch(() => {});
    const iv = setInterval(loadSocial, 8000);
    return () => clearInterval(iv);
  }, [id, v?.bet.updated_at, loadSocial]); // eslint-disable-line react-hooks/exhaustive-deps

  // Back from Venmo: ask whether it went through.
  const venmoOut = useRef(false);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active' && venmoOut.current) {
        venmoOut.current = false;
        setVenmoPending(true);
      }
    });
    return () => sub.remove();
  }, []);

  const run = useCallback(async (key: string, fn: () => Promise<unknown>, after?: () => void) => {
    setBusy(key);
    setErr('');
    try {
      await fn();
      await refresh();
      loadSocial();
      after?.();
    } catch (e) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  }, [refresh, loadSocial]);

  if (!session) return null;
  if (!v && detail === undefined) return <Screen><NavButton /></Screen>;
  if (!v && !detail) {
    return (
      <Screen>
        <NavButton />
        <T v="display" style={{ marginTop: 30 }}>This bet isn’t here</T>
        <T v="body" c={t.ink2} style={{ marginTop: 8 }}>It’s private, it was pulled, or it was made with a different number.</T>
      </Screen>
    );
  }

  /* ---------- what to draw ---------- */
  const party = !!v;
  const c = detail ?? null;
  let bg: string, fg = W, sub = W2, light = true, line: string, label: string;
  if (v) {
    const f = field(t, v);
    bg = f.bg; fg = f.fg; sub = f.sub; light = f.light;
    line = v.line;
    label = v.label;
  } else {
    const s = spectatorStatus(c!);
    bg = { live: t.live, good: t.good, brand: t.brand, muted: t.sunk }[s.tone];
    if (s.tone === 'muted') { fg = t.ink; sub = t.ink2; light = false; }
    line = s.text;
    label = 'watching';
  }
  // An open bet in one of your groups that nobody's taken: you're looking at it as the would-be taker.
  const takeable = !v && !!c && !!c.open && c.status === 'offered' && !c.taker && !c.i_took && c.maker.id !== session.userId;
  const spotsLeft = c ? (c.max_takers ?? 1) - (c.taken_count ?? 0) : 0;
  if (takeable && c) {
    bg = t.brand; fg = W; sub = W2; light = true;
    line = `${c.maker.name.split(' ')[0]} threw this out to ${c.group_name ?? 'the group'}`;
    label = `up for grabs · ${timeLeft(c.open_until)}`;
  }
  const onColor = fg === W;
  const bet = v?.bet;
  // Your own open bet nobody's taken yet is against "the group".
  const openMine = !!bet?.open && !bet?.taker_id;
  const them = v ? (openMine ? bet?.group_name ?? 'your group' : nameFor(v.theirPhone, v.theirId)) : '';
  const first = them.split(' ')[0];
  const winner = v ? (v.iWon === true ? 'me' : v.iWon === false ? 'them' : null)
    : c && ['owed', 'paying', 'paid'].includes(c.status) ? (c.outcome === 'maker' ? 'me' : c.outcome === 'taker' ? 'them' : null) : null;

  const nudge = async () => {
    if (!v) return;
    if (v.theirId) {
      await api.logNudge(v.bet.id).catch(() => {});
      setNote(`Pinged ${first}.`);
      return;
    }
    if (!v.canText) return;
    await sendInvite(v.theirPhone, inviteText(v.bet, profile?.name ?? ''), 'sms');
    await api.logNudge(v.bet.id).catch(() => {});
  };

  return (
    <>
      <Screen bg={bg} light={light} footer={party ? dock() : spectatorDock()} hideFooterWhileTyping>
        <View style={st.head}>
          <NavButton onColor={onColor} />
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
            {(bet?.visibility ?? c?.visibility) === 'private' ? <T v="mono" c={sub}>private</T> : null}
            {(bet?.visibility ?? c?.visibility) === 'group' ? <T v="mono" c={sub}>{(bet?.group_name ?? c?.group_name ?? 'group').toLowerCase()} only</T> : null}
            <T v="mono" c={fg}>{label.toLowerCase()}</T>
            {party && bet ? (
              // People in the bet can report it or block the other side, right here.
              <Press onPress={() => betMenu(bet.id, v?.theirId && !openMine ? { id: v.theirId, name: them } : null, () => router.back())}
                haptic={false} style={st.betMore} accessibilityLabel="Report or block">
                <T v="bodyStrong" c={fg}>···</T>
              </Press>
            ) : null}
          </View>
        </View>

        <T v="h1" c={fg} style={{ marginTop: 22, marginBottom: bet?.spread?.final ? 6 : 20 }}>{line}</T>
        {bet?.spread?.final ? (
          <T v="mono" c={sub} style={{ marginBottom: 20 }}>final: {bet.spread.a} {bet.spread.final[0]} · {bet.spread.b} {bet.spread.final[1]}</T>
        ) : null}

        {v && bet ? (
          <Poster
            terms={bet.terms}
            secret={bet.visibility === 'private'}
            me={{ name: profile?.name ?? 'You', seed: session.phone, call: v.myCall, image: profile?.avatar_url }}
            them={openMine ? { name: `Anyone in ${them}`, seed: bet.group_id ?? 'g', call: v.theirCall, image: null }
              : { name: them, seed: v.theirPhone, call: v.theirCall, image: imageFor(v.theirPhone, v.theirId) }}
            stakes={v.myStake}
            theirStakes={v.even ? null : v.theirStake}
            // Odds are stored from the maker's side; the taker sees the other side of the same line.
            line={v.iMade ? bet.odds_line : flipLine(bet.odds_line)}
            settleBy={bet.settle_by}
            settleLabel={bet.settle_label}
            pending={bet.status === 'offered' ? (v.iMade ? 'them' : 'me') : null}
            invited={bet.status === 'offered' && v.iMade && !bet.taker_id && !bet.open}
            settledAt={bet.settled_at}
            shookAt={bet.accepted_at}
            winner={winner as 'me' | 'them' | null}
            fg={fg}
            sub={sub}
          />
        ) : c && takeable ? (
          <Poster
            terms={c.terms}
            me={{ name: profile?.name ?? 'You', seed: session.phone, call: c.taker_call, image: profile?.avatar_url }}
            them={{ name: c.maker.name, seed: c.maker.id, call: c.maker_call, image: c.maker.avatar_url }}
            stakes={c.taker_stakes ?? c.stakes}
            theirStakes={c.taker_stakes ? c.stakes : null}
            line={flipLine(c.odds_line)}
            settleBy={c.settle_by}
            settleLabel={c.settle_label}
            pending="me"
            fg={fg}
            sub={sub}
          />
        ) : c ? (
          <Poster
            terms={c.terms}
            secret={c.visibility === 'private'}
            meLabel={c.maker.name}
            me={{ name: c.maker.name, seed: c.maker.id, call: c.maker_call, image: c.maker.avatar_url }}
            them={{ name: c.taker?.name ?? 'Someone', seed: c.taker?.id ?? 'x', call: c.taker_call, image: c.taker?.avatar_url }}
            stakes={c.stakes}
            theirStakes={c.taker_stakes}
            line={c.odds_line}
            settleBy={c.settle_by}
            settleLabel={c.settle_label}
            settledAt={c.settled_at}
            shookAt={c.accepted_at}
            winner={winner as 'me' | 'them' | null}
            fg={fg}
            sub={sub}
          />
        ) : null}

        {/* ---------- social ---------- */}
        {c && (party || c.visibility !== 'private') ? (
          <View style={{ marginTop: 34, gap: 16 }}>
            {c.watcher_people.length ? (
              <View style={st.watchers}>
                <View style={{ flexDirection: 'row' }}>
                  {c.watcher_people.slice(0, 5).map((p, i) => (
                    <View key={p.id} style={{ marginLeft: i ? -10 : 0, borderRadius: 20, borderWidth: 2, borderColor: bg }}>
                      <Avatar name={p.name} seed={p.id} image={p.avatar_url} size={28} />
                    </View>
                  ))}
                </View>
                <T v="mono" c={sub}>{c.watchers} watching</T>
              </View>
            ) : null}

            <T v="mono" c={sub}>trash talk</T>
            {c.thread.length === 0 ? <T v="small" c={sub}>Quiet so far.</T> : null}
            {c.thread.map((m) => {
              const mine = m.author.id === session.userId;
              return (
                <Press key={m.id} haptic={false} scaleTo={1} onPress={() => !mine && router.push({ pathname: '/user/[id]', params: { id: m.author.id } })}
                  onLongPress={mine ? undefined : () => commentMenu(m, loadSocial)} style={st.msg}>
                  <Avatar name={m.author.name} seed={m.author.id} image={m.author.avatar_url} size={30} onColor={onColor && !m.author.avatar_url} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T v="bodyStrong" c={fg}>{mine ? 'You' : m.author.name.split(' ')[0]}  <T v="mono" c={sub}>{ago(m.created_at)}</T></T>
                    <T v="body" c={fg}>{m.body}</T>
                  </View>
                  {/* Report or block: always one tap away on other people's comments. */}
                  {!mine ? (
                    <Press onPress={() => commentMenu(m, loadSocial)} haptic={false} style={st.more} accessibilityLabel={`Report or block ${m.author.name}`}>
                      <T v="bodyStrong" c={sub}>···</T>
                    </Press>
                  ) : null}
                </Press>
              );
            })}
            <View style={[st.compose, { borderColor: onColor ? 'rgba(255,255,255,0.4)' : t.line }]}>
              <TextInput
                value={draft}
                onChangeText={setDraft}
                placeholder="Say something…"
                placeholderTextColor={sub}
                selectionColor={fg}
                maxLength={280}
                style={[st.composeInput, { color: fg }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]}
                onSubmitEditing={() => draft.trim() && run('say', () => api.addComment(id, draft), () => setDraft(''))}
                returnKeyType="send"
                accessibilityLabel="Write a comment"
              />
              <Press onPress={() => draft.trim() && run('say', () => api.addComment(id, draft), () => setDraft(''))} disabled={!draft.trim()} accessibilityLabel="Send comment">
                <T v="bodyStrong" c={fg}>Send</T>
              </Press>
            </View>
          </View>
        ) : null}

        {events.length ? (
          <View style={{ marginTop: 34, gap: 8 }}>
            <T v="mono" c={sub}>on the record</T>
            {events.map((e) => (
              <View key={e.id} style={st.ev}>
                <T v="small" c={fg} style={{ flex: 1, fontFamily: font.bold }}>{v ? eventText(e, session.userId, first, v) : ''}</T>
                <T v="mono" c={sub}>{ago(e.created_at)}</T>
              </View>
            ))}
          </View>
        ) : null}

        {v && bet && (bet.visibility === 'public' || (bet.status === 'offered' && v.iMade)) ? (
          <Press haptic onPress={() => run('vis', () => api.setVisibility(bet.id, bet.visibility === 'public' ? 'private' : 'public'))} style={{ marginTop: 26 }} accessibilityLabel="Change who can see this bet">
            <T v="small" c={sub} style={{ textDecorationLine: 'underline' }}>
              {bet.visibility === 'public' ? 'Make this bet private' : 'Make this bet public'}
            </T>
          </Press>
        ) : null}
        {!party && c ? (
          <Press haptic onPress={() => reportBet(c.id)} style={{ marginTop: 26 }} accessibilityLabel="Report this bet">
            <T v="small" c={sub} style={{ textDecorationLine: 'underline' }}>Report this bet</T>
          </Press>
        ) : null}
      </Screen>
      <Moment visible={!!moment} title={moment?.title ?? ''} sub={moment?.sub ?? ''} color={moment?.color ?? t.brand} onDone={() => setMoment(null)} />
    </>
  );

  function spectatorDock() {
    if (c && takeable) {
      const maker = c.maker.name.split(' ')[0];
      return (
        <>
          <ShakeToAccept
            theirName={c.maker.name}
            field={bg}
            disabled={!!busy}
            onAccept={() => run('take', () => api.takeOpenBet(c.id), () => setMoment({ title: 'It’s yours.', sub: `You took ${maker}’s bet. It’s on.`, color: t.live }))}
          />
          <T v="small" c={sub} center>
            {(c.max_takers ?? 1) > 1
              ? `${spotsLeft} of ${c.max_takers} spots left. Each taker gets their own bet with ${maker}.`
              : `First to shake takes it. Everyone else in ${c.group_name ?? 'the group'} misses out.`}
          </T>
          {err ? <T v="small" c={fg} center style={{ fontFamily: font.bold }}>{err}</T> : null}
        </>
      );
    }
    if (!c || c.visibility === 'private') return null;
    return (
      <Btn
        label={c.i_watch ? 'Watching' : 'Watch this bet'}
        kind={onColor ? (c.i_watch ? 'glass' : 'paper') : c.i_watch ? 'outline' : 'ink'}
        loading={busy === 'watch'}
        onPress={() => run('watch', () => api.setWatch(c.id, !c.i_watch))}
      />
    );
  }

  function dock() {
    if (!v || !bet) return null;
    const s = bet.status;
    const msg = err || note ? <T v="small" c={fg} center style={{ fontFamily: font.bold }}>{err || note}</T> : null;
    const primary = onColor ? 'paper' : 'ink';
    const nudgeBtn = <Btn label={v.theirId ? `Ping ${first}` : `Text ${first} again`} kind={onColor ? 'glass' : 'outline'} onPress={nudge} />;

    const call = (o: Outcome) => run('call', () => api.callResult(bet.id, o), () => setChoosing(false));

    if (s === 'offered' && !v.iMade) {
      return (
        <>
          <ShakeToAccept
            theirName={them}
            field={bg}
            disabled={!!busy}
            onAccept={() => run('shake', () => api.respond(bet.id, true), () => setMoment({ title: 'It’s on.', sub: `You and ${first} shook on it.`, color: t.live }))}
          />
          <Btn label="Pass" kind="ghost" color={fg} loading={busy === 'decline'} onPress={() => run('decline', () => api.respond(bet.id, false))} />
          {msg}
        </>
      );
    }
    if (s === 'offered' && v.iMade && openMine) {
      return pulling ? (
        <>
          <T v="h2" c={fg} center>Take it down? Nobody in {them} will be able to take it.</T>
          <Btn label="Take it down" kind="bad" loading={busy === 'pull'} onPress={() => run('pull', () => api.withdraw(bet.id))} />
          <Btn label="Keep it up" kind="ghost" color={fg} onPress={() => setPulling(false)} />
        </>
      ) : (
        <>
          <T v="small" c={sub} center>
            {(bet.max_takers ?? 1) > 1
              ? `${bet.taken_count ?? 0} of ${bet.max_takers} spots taken · ${timeLeft(bet.open_until)}. Each taker gets their own bet with you.`
              : `Everyone in ${them} got a ping. First to shake takes it · ${timeLeft(bet.open_until)}.`}
          </T>
          <Btn label="Take it down" kind="ghost" color={sub} onPress={() => setPulling(true)} />
          {msg}
        </>
      );
    }
    if (s === 'offered' && v.iMade) {
      return pulling ? (
        <>
          <T v="h2" c={fg} center>Pull this bet? {first} won’t be able to shake on it.</T>
          <Btn label="Pull it" kind="bad" loading={busy === 'pull'} onPress={() => run('pull', () => api.withdraw(bet.id))} />
          <Btn label="Keep it" kind="ghost" color={fg} onPress={() => setPulling(false)} />
        </>
      ) : (
        <>
          {nudgeBtn}
          <Btn label="Pull the bet" kind="ghost" color={sub} onPress={() => setPulling(true)} />
          {msg}
        </>
      );
    }
    if (s === 'live' || s === 'disputed') {
      if (choosing && bet.spread) {
        const sp = bet.spread;
        const ok = scoreA !== '' && scoreB !== '';
        const o = ok ? spreadOutcome(sp, Number(scoreA), Number(scoreB)) : null;
        const preview = !o ? 'Enter the final score.' : o === 'push' ? 'That’s a push. Nobody owes anybody.' : o === v.myOutcome ? 'You covered.' : `${first} covered.`;
        const box = (label: string, val: string, set: (x: string) => void) => (
          <View style={{ flex: 1, gap: 4 }}>
            <T v="mono" c={sub} lines={1}>{label.toLowerCase()}</T>
            <TextInput value={val} onChangeText={(x) => set(x.replace(/\D/g, '').slice(0, 3))} keyboardType="number-pad" placeholder="0"
              placeholderTextColor={sub} selectionColor={fg} accessibilityLabel={`${label} final score`}
              style={[{ color: fg, borderBottomColor: fg, borderBottomWidth: 2, fontFamily: font.black, fontSize: 36, paddingVertical: 4 },
                Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]} />
          </View>
        );
        return (
          <>
            <T v="h2" c={fg} center>Final score</T>
            <View style={{ flexDirection: 'row', gap: 16 }}>
              {box(sp.a, scoreA, setScoreA)}
              {box(sp.b, scoreB, setScoreB)}
            </View>
            <T v="small" c={fg} center style={{ fontFamily: font.bold }}>{preview}</T>
            <Btn label="Call it" kind={primary} big disabled={!ok} loading={busy === 'call'}
              onPress={() => run('call', () => api.callScore(bet.id, Number(scoreA), Number(scoreB)), () => setChoosing(false))} />
            <T v="small" c={sub} center>{first} confirms before it counts.</T>
            <Btn label="Cancel" kind="ghost" color={fg} onPress={() => setChoosing(false)} />
            {msg}
          </>
        );
      }
      if (choosing) {
        return (
          <>
            <T v="h2" c={fg} center>Who won?</T>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Btn label="I did" kind={primary} style={{ flex: 1 }} loading={busy === 'call'} onPress={() => call(v.myOutcome)} />
              <Btn label={`${first} did`} kind={primary} style={{ flex: 1 }} loading={busy === 'call'} onPress={() => call(v.theirOutcome)} />
            </View>
            <Btn label="Push" kind={onColor ? 'glass' : 'outline'} onPress={() => call('push')} />
            <T v="small" c={sub} center>{first} confirms before it counts.</T>
            {msg}
          </>
        );
      }
      return (
        <>
          {s === 'disputed' ? <T v="small" c={fg} center>Talk it out, then call it again. It counts when you both agree.</T> : null}
          <Btn label={s === 'disputed' ? 'Call it again' : 'Call it'} kind={primary} big onPress={() => setChoosing(true)} />
          {msg}
        </>
      );
    }
    if (s === 'called') {
      if (v.iCalled) return <>{nudgeBtn}{msg}</>;
      const theyWon = bet.outcome === v.theirOutcome;
      return (
        <>
          <T v="small" c={fg} center>
            {theyWon ? `Confirm and you’ll owe ${first} ${v.myStake}.` : bet.outcome === 'push' ? 'Confirm and nobody owes anybody.' : `Confirm and ${first} owes you ${v.theirStake}.`}
          </T>
          <Btn label="That’s right" kind={primary} big loading={busy === 'confirm'}
            onPress={() => run('confirm', () => api.confirmResult(bet.id, true), () => {
              if (!theyWon && bet.outcome !== 'push') setMoment({ title: 'You won.', sub: `${first} owes you ${v.theirStake}.`, color: t.good });
            })} />
          <Btn label="I dispute it" kind={onColor ? 'glass' : 'outline'} loading={busy === 'dispute'} onPress={() => run('dispute', () => api.confirmResult(bet.id, false))} />
          {msg}
        </>
      );
    }
    if (s === 'owed') {
      if (v.iWon) {
        return (
          <>
            <Btn label={`${first} paid me`} kind={primary} big loading={busy === 'paid'}
              onPress={() => run('paid', () => api.markPaid(bet.id), () => setMoment({ title: 'Paid up.', sub: `${first} is square with you.`, color: t.brand }))} />
            {nudgeBtn}
            {msg}
          </>
        );
      }
      const handle = FEATURES.money ? venmoFor(v.theirId) : null;
      const amount = cashAmount(v.owedNow);
      if (venmoPending) {
        return (
          <>
            <T v="h2" c={fg} center>Did the Venmo go through?</T>
            <Btn label="Yes, I paid" kind={primary} big loading={busy === 'paid'} onPress={() => run('paid', () => api.markPaid(bet.id), () => setVenmoPending(false))} />
            <Btn label="Not yet" kind="ghost" color={fg} onPress={() => setVenmoPending(false)} />
          </>
        );
      }
      return (
        <>
          {handle ? (
            <Btn label={amount ? `Pay $${amount % 1 ? amount.toFixed(2) : amount} on Venmo` : `Open Venmo to pay ${first}`} kind={primary} big
              onPress={async () => { venmoOut.current = true; await openVenmo({ handle, amount, note: `Shake On It: ${bet.terms}` }); }} />
          ) : null}
          <Btn label={`I paid ${first}`} kind={handle ? (onColor ? 'glass' : 'outline') : primary} big={!handle} loading={busy === 'paid'} onPress={() => run('paid', () => api.markPaid(bet.id))} />
          <T v="small" c={sub} center>{payNudge(bet.settled_at)} {first} confirms they got it, then it’s off your tab.</T>
          {msg}
        </>
      );
    }
    if (s === 'paying') {
      return v.iWon ? (
        <>
          <Btn label="Got it" kind={primary} big loading={busy === 'paid'}
            onPress={() => run('paid', () => api.markPaid(bet.id), () => setMoment({ title: 'Paid up.', sub: `${first} is square with you.`, color: t.brand }))} />
          <T v="small" c={sub} center>Only tap this if {first} actually paid.</T>
          {msg}
        </>
      ) : (
        <>{nudgeBtn}{msg}</>
      );
    }
    return null;
  }
}

function eventText(e: BetEvent, me: string, first: string, v: BetView): string {
  const who = e.actor_id === me ? 'You' : first;
  switch (e.kind) {
    case 'offered': return `${who} made the bet`;
    case 'shook': return `${who} shook on it`;
    case 'declined': return `${who} passed`;
    case 'withdrawn': return `${who} pulled the bet`;
    case 'called':
      if (e.outcome === 'push') return `${who} called it a push`;
      return `${who} called it: ${e.outcome === v.myOutcome ? 'you won' : `${first} won`}`;
    case 'confirmed': return `${who} confirmed the result`;
    case 'disputed': return `${who} disputed the call`;
    case 'paid': return `${who} said they paid`;
    case 'received': return `${who} confirmed it’s paid`;
    case 'nudged': return `${who} sent a reminder`;
    default: return '';
  }
}

const st = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  betMore: { paddingHorizontal: 6, paddingVertical: 4 },
  watchers: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  more: { paddingHorizontal: 6, paddingVertical: 2 },
  msg: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  // An underline, like every other field: typed text starts on the same left edge as the labels above it.
  compose: { flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 2, marginTop: 2 },
  composeInput: { flex: 1, fontFamily: font.semi, fontSize: 16, height: 44, paddingHorizontal: 0, paddingVertical: 0 },
  ev: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
});

/** Grip nudge for whoever owes: the clock that moves their badge. */
function payNudge(settledAt: string | null) {
  const days = settledAt ? (Date.now() - new Date(settledAt).getTime()) / 864e5 : 0;
  if (days <= 3) return 'Pay within 3 days to keep a firm grip.';
  if (days <= 7) return 'Pay this week before your grip goes loose.';
  if (days <= 30) return 'Your grip is loose until this is paid.';
  return 'Dead fish until this is paid.';
}
