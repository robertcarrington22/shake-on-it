import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { api } from '@/lib/api';
import { asMoney } from '@/lib/bets';
import { useTheme } from '@/lib/theme';
import type { PoolKind } from '@/lib/types';
import { NavButton, Screen } from '@/components/Screen';
import { Btn, Field, Press, T } from '@/components/ui';

/** When picks close: rough choices, like the rest of the app. Null = when you lock them. */
function closeChoices(): { label: string; at: string | null }[] {
  const now = new Date();
  const tonight = new Date(now); tonight.setHours(23, 59, 0, 0);
  const sat = new Date(now); sat.setDate(now.getDate() + ((6 - now.getDay() + 7) % 7 || 7)); sat.setHours(12, 0, 0, 0);
  return [
    { label: 'When I lock it', at: null },
    { label: 'In 1 hour', at: new Date(now.getTime() + 36e5).toISOString() },
    { label: 'Tonight', at: tonight > now ? tonight.toISOString() : new Date(now.getTime() + 36e5).toISOString() },
    { label: 'Saturday noon', at: sat.toISOString() },
  ];
}

/** Start a pool: everyone in the group picks. Pick'em (2 to 6 choices) or over/under on a line. */
export default function NewPool() {
  const t = useTheme();
  const { group, gname } = useLocalSearchParams<{ group: string; gname?: string }>();
  const [kind, setKind] = useState<PoolKind>('pickem');
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [line, setLine] = useState('');
  const [money, setMoney] = useState(true);
  const [stake, setStake] = useState('');
  const [close, setClose] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const closes = closeChoices();

  const cleanLine = line.replace(/[^\d.]/g, '');
  const stakeText = money ? (stake ? `$${stake}` : '') : stake.trim();
  const filled = options.map((o) => o.trim()).filter(Boolean);
  const ready = question.trim().length >= 3 && !!stakeText &&
    (kind === 'overunder' ? !!cleanLine && Number(cleanLine) >= 0 : filled.length >= 2);

  const create = async () => {
    setErr('');
    setBusy(true);
    try {
      const id = await api.createPool({
        groupId: group, kind, question: question.trim(), options: filled, line: kind === 'overunder' ? Number(cleanLine) : null,
        stake: stakeText, stakesKind: money ? 'cash' : 'other', lockAt: closes[close].at,
      });
      router.replace({ pathname: '/pools/[id]', params: { id } });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen footer={<Btn label={`Start it in ${gname ?? 'the group'}`} kind="brand" big disabled={!ready} loading={busy} onPress={create} />}>
      <NavButton kind="close" />
      <View style={{ marginTop: 22, gap: 22 }}>
        <View style={{ gap: 6 }}>
          <T v="display">Everyone picks</T>
          <T v="body" c={t.ink2}>The whole group gets a ping. When it’s over you call it, they get 24 hours to dispute, then losers pay winners.</T>
        </View>

        <View style={[st.toggle, { backgroundColor: t.sunk }]}>
          {(['pickem', 'overunder'] as PoolKind[]).map((k) => (
            <Press key={k} onPress={() => setKind(k)} style={[st.toggleOpt, kind === k && { backgroundColor: t.ink }]} flex={1}>
              <T v="bodyStrong" c={kind === k ? t.bg : t.ink2} center>{k === 'pickem' ? 'Pick’em' : 'Over/under'}</T>
            </Press>
          ))}
        </View>

        <Field label="the question" value={question} onChangeText={setQuestion} maxLength={200}
          placeholder={kind === 'pickem' ? 'Who wins the Super Bowl?' : 'Times Matt’s late this month'} />

        {kind === 'pickem' ? (
          <View style={{ gap: 10 }}>
            {options.map((o, i) => (
              <Field key={i} label={`choice ${i + 1}`} value={o} maxLength={60}
                onChangeText={(v) => setOptions((cur) => cur.map((x, j) => (j === i ? v : x)))}
                placeholder={['Chiefs', 'Eagles', 'Bills', 'Ravens', 'Lions', '49ers'][i]} />
            ))}
            <View style={{ flexDirection: 'row', gap: 18 }}>
              {options.length < 6 ? (
                <Press onPress={() => setOptions((cur) => [...cur, ''])} accessibilityLabel="Add a choice">
                  <T v="bodyStrong" c={t.brand}>+ Add a choice</T>
                </Press>
              ) : null}
              {options.length > 2 ? (
                <Press onPress={() => setOptions((cur) => cur.slice(0, -1))} accessibilityLabel="Remove the last choice">
                  <T v="bodyStrong" c={t.ink3}>Remove last</T>
                </Press>
              ) : null}
            </View>
          </View>
        ) : (
          <Field label="the line" value={line} onChangeText={setLine} keyboardType="decimal-pad" placeholder="3.5" big
            accessibilityLabel="The over/under line" />
        )}

        <View style={{ gap: 10 }}>
          <View style={[st.toggle, { backgroundColor: t.sunk }]}>
            {[true, false].map((m) => (
              <Press key={String(m)} onPress={() => { setMoney(m); setStake(''); }} style={[st.toggleOpt, money === m && { backgroundColor: t.ink }]} flex={1}>
                <T v="bodyStrong" c={money === m ? t.bg : t.ink2} center>{m ? 'Money' : 'Something else'}</T>
              </Press>
            ))}
          </View>
          <Field label="each loser owes" value={money ? (stake ? `$${stake}` : '') : stake} maxLength={120}
            onChangeText={(v) => setStake(money ? v.replace(/[^\d.]/g, '').slice(0, 7) : v)}
            keyboardType={money ? 'decimal-pad' : 'default'} placeholder={money ? '$10' : 'A round of drinks'} big={money} />
          {money && stake ? (
            <T v="mono" c={t.ink3}>losers’ {asMoney(`$${stake}`)} each gets split across the winners</T>
          ) : null}
        </View>

        <View style={{ gap: 10 }}>
          <T v="mono" c={t.ink2}>picks close</T>
          <View style={st.wrap}>
            {closes.map((c, i) => (
              <Press key={c.label} onPress={() => setClose(i)} style={[st.chip, { borderColor: close === i ? t.ink : t.line }, close === i && { backgroundColor: t.ink }]}>
                <T v="bodyStrong" c={close === i ? t.bg : t.ink}>{c.label}</T>
              </Press>
            ))}
          </View>
        </View>
        {err ? <T v="small" c={t.bad}>{err}</T> : null}
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  toggle: { flexDirection: 'row', borderRadius: 14, padding: 4, gap: 4 },
  toggleOpt: { borderRadius: 11, paddingVertical: 11 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1.5, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
});
