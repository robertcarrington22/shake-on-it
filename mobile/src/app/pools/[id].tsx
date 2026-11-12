import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { api } from '@/lib/api';
import { asMoney, timeLeft } from '@/lib/bets';
import { font, useTheme } from '@/lib/theme';
import type { PoolDebt, PoolDetail } from '@/lib/types';
import { openVenmo } from '@/lib/venmo';
import { useSession } from '@/state/session';
import { poolStatus } from '@/components/PoolRow';
import { NavButton, Screen } from '@/components/Screen';
import { Avatar, Btn, Press, T } from '@/components/ui';

const usd = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;
const first = (n?: string | null) => (n ?? 'Someone').split(' ')[0];

/** A pool: everyone in the group picks; the creator calls it; 24 hours to dispute; then losers pay winners. */
export default function PoolPage() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useSession();
  const [p, setP] = useState<PoolDetail | null | undefined>(undefined);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [calling, setCalling] = useState(false);

  const load = useCallback(() => { api.poolView(id).then(setP).catch(() => setP(null)); }, [id]);
  useEffect(() => {
    load();
    const iv = setInterval(load, 6000);
    return () => clearInterval(iv);
  }, [load]);

  const run = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key);
    setErr('');
    try {
      await fn();
      Haptics.selectionAsync().catch(() => {});
      load();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  if (p === undefined) return <Screen><NavButton /></Screen>;
  if (!p) {
    return (
      <Screen>
        <NavButton />
        <T v="display" style={{ marginTop: 30 }}>This pool isn’t here</T>
        <T v="body" c={t.ink2} style={{ marginTop: 8 }}>It’s in a group you’re not in anymore.</T>
      </Screen>
    );
  }

  const s = poolStatus(p);
  const open = p.status === 'open';
  const decided = p.status === 'settled' || p.status === 'called';
  const kind = p.kind === 'overunder' ? 'over/under' : 'pick’em';
  const me = session?.userId;

  const footer = (() => {
    if (p.i_created && p.status === 'open' && !p.lock_at) {
      return <Btn label="Lock picks" kind="ink" big loading={busy === 'lock'} onPress={() => run('lock', () => api.lockPool(p.id))} />;
    }
    if (p.i_created && (p.status === 'locked' || p.status === 'disputed' || (p.status === 'open' && !open))) {
      return calling ? (
        <View style={{ gap: 8 }}>
          <T v="h2" center>Who won?</T>
          {p.options.map((o) => (
            <Btn key={o.idx} label={o.label} kind="ink" loading={busy === 'call'} onPress={() => run('call', () => api.callPool(p.id, o.idx)).then(() => setCalling(false))} />
          ))}
          <Btn label="No contest (nobody pays)" kind="outline" onPress={() => run('call', () => api.callPool(p.id, null)).then(() => setCalling(false))} />
          <Btn label="Not yet" kind="ghost" onPress={() => setCalling(false)} />
        </View>
      ) : (
        <Btn label={p.status === 'disputed' ? 'Call it again' : 'Call it'} kind="brand" big onPress={() => setCalling(true)} />
      );
    }
    if (p.can_dispute) {
      return <Btn label="Dispute the call" kind="outline" loading={busy === 'dispute'} onPress={() => run('dispute', () => api.disputePool(p.id))} />;
    }
    return null;
  })();

  return (
    <Screen footer={footer}>
      <View style={st.top}>
        <NavButton />
        <Press onPress={() => router.push({ pathname: '/groups/[id]', params: { id: p.group_id } })} accessibilityLabel={`Open ${p.group_name}`}>
          <T v="mono" c={t.ink2}>{(p.group_name ?? 'group').toLowerCase()} · {kind}</T>
        </Press>
      </View>

      <View style={{ marginTop: 22, gap: 10 }}>
        <T v="mono" c={s.hot ? t.brand : t.ink3}>{s.text.toLowerCase()}</T>
        <Text style={[st.q, { color: t.ink }]}>{p.question}</Text>
        <T v="mono" c={t.ink3}>
          {first(p.creator?.name)} started it · losers owe {asMoney(p.stake).toLowerCase()}
          {open ? (p.lock_at ? ` · picks close in ${timeLeft(p.lock_at).replace(' left', '')}` : ' · open until it’s locked') : ''}
        </T>
      </View>

      {/* The choices: tap to pick (or change your pick) until picks close. */}
      <View style={{ marginTop: 22, gap: 10 }}>
        {p.options.map((o) => {
          const mine = p.my_pick === o.idx;
          const won = decided && p.winning_idx === o.idx;
          const who = p.pickers.filter((k) => k.idx === o.idx);
          return (
            <Press key={o.idx} disabled={!open || busy === 'pick'} scaleTo={0.98}
              onPress={() => run('pick', () => api.pick(p.id, o.idx))}
              style={[st.opt, { borderColor: won ? t.good : mine ? t.brand : t.line, backgroundColor: mine ? t.brand + '14' : 'transparent' }]}
              accessibilityLabel={`${o.label}, ${o.count} picks${mine ? ', your pick' : ''}`}>
              <View style={st.optTop}>
                <Text style={[st.optLabel, { color: won ? t.good : mine ? t.brand : t.ink }]}>{o.label}</Text>
                <T v="mono" c={t.ink3}>{won ? 'winner · ' : mine ? 'your pick · ' : ''}{o.count}</T>
              </View>
              {who.length ? (
                <View style={st.faces}>
                  {who.slice(0, 8).map((k, i) => (
                    <View key={k.id} style={{ marginLeft: i ? -8 : 0, borderRadius: 14, borderWidth: 2, borderColor: t.bg }}>
                      <Avatar name={k.name} seed={k.id} image={k.avatar_url} size={24} />
                    </View>
                  ))}
                </View>
              ) : null}
            </Press>
          );
        })}
        {open && p.my_pick === null ? <T v="small" c={t.ink2}>Tap a choice to lock in your pick. You can change it until picks close.</T> : null}
        {p.status === 'called' && p.dispute_until ? (
          <T v="small" c={t.ink2}>Settles in {timeLeft(p.dispute_until).replace(' left', '')} unless someone disputes.</T>
        ) : null}
        {err ? <T v="small" c={t.bad}>{err}</T> : null}
      </View>

      {/* Settled: who owes whom, in as few payments as possible. */}
      {p.status === 'settled' && p.debts.length ? (
        <View style={{ marginTop: 30 }}>
          <T v="h1">Settle up</T>
          {p.debts.map((d, i) => <DebtRow key={d.id} d={d} me={me} first={i === 0} question={p.question} stake={p.stake} onDone={load} />)}
        </View>
      ) : null}
      {p.status === 'void' ? <T v="body" c={t.ink2} style={{ marginTop: 24 }}>No contest. Nobody owes anybody on this one.</T> : null}
    </Screen>
  );
}

function DebtRow({ d, me, first: isFirst, question, stake, onDone }: { d: PoolDebt; me?: string; first: boolean; question: string; stake: string; onDone: () => void }) {
  const t = useTheme();
  const iOwe = d.from?.id === me;
  const owedMe = d.to?.id === me;
  const what = d.amount !== null ? usd(d.amount) : stake.toLowerCase();
  const to = d.to ? (owedMe ? 'you' : first(d.to.name)) : 'the winners';
  const from = iOwe ? 'You' : first(d.from?.name);
  const state = d.confirmed_at ? 'paid' : d.paid_at ? 'sent, waiting on confirm' : 'owed';
  return (
    <View style={[st.debt, !isFirst && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line }]}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T v="h2" c={iOwe && !d.confirmed_at ? t.bad : owedMe && !d.confirmed_at ? t.good : t.ink}>{from} {iOwe ? 'owe' : 'owes'} {to} {what}</T>
        <T v="mono" c={t.ink3}>{state}</T>
      </View>
      {iOwe && !d.paid_at ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {d.to_venmo && d.amount !== null ? (
            <Btn label="Venmo" kind="ink" onPress={() => openVenmo({ handle: d.to_venmo!, amount: d.amount, note: `Shake On It: ${question}` })} />
          ) : null}
          <Btn label="Paid" kind="outline" onPress={() => api.markPoolPaid(d.id).then(onDone).catch(() => {})} />
        </View>
      ) : (owedMe || (!d.to && !iOwe)) && d.paid_at && !d.confirmed_at ? (
        <Btn label="Got it" kind="good" onPress={() => api.confirmPoolPaid(d.id).then(onDone).catch(() => {})} />
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  q: { fontFamily: font.black, fontSize: 34, lineHeight: 36, letterSpacing: -0.49 },
  opt: { borderWidth: 2, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14, gap: 8 },
  optTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  optLabel: { fontFamily: font.heavy, fontSize: 22, letterSpacing: -0.21, flexShrink: 1 },
  faces: { flexDirection: 'row' },
  debt: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14 },
});
