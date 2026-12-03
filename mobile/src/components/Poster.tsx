import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { asMoney, dueLabel, fmtDate } from '@/lib/bets';
import { FEATURES } from '@/lib/features';
import { font } from '@/lib/theme';
import { Avatar, T } from './ui';
import { InvisibleInk } from './InvisibleInk';

type Side = { name: string; seed: string; call: string; image?: string | null };

/**
 * The bet as a poster on a color field: the sentence, the two sides, what each side owes if they lose,
 * and, once both have shaken, the signature line. Used for review and the bet page,
 * so what you send is exactly what they see.
 *
 * `me` is the viewer's side (labelled "You"); spectators pass `meLabel` with the maker's name instead.
 * `stakes` = what the `me` side owes if it loses; `theirStakes` = what the other side owes (null when even).
 */
export function Poster({ terms, me, them, stakes, theirStakes, line, settleBy, settleLabel, settledAt, shookAt, winner, fg, sub, meLabel = 'You', pending, invited, secret }: {
  terms: string; me: Side; them: Side; stakes: string; theirStakes?: string | null; settleBy: string | null; settleLabel?: string | null; settledAt?: string | null;
  shookAt?: string | null; winner?: 'me' | 'them' | null; fg: string; sub: string; meLabel?: string;
  /** Not accepted yet: the challenged side "would have" their call; they haven't said it. */
  pending?: 'me' | 'them' | null;
  /** The other side isn't on the app; they were invited by text. */
  invited?: boolean;
  /** The odds line the `me` side set with Create odds ("+250"), shown beside the payout. */
  line?: string | null;
  /** Private bet: the sentence sits in invisible ink until tapped. */
  secret?: boolean;
}) {
  const rule = { height: StyleSheet.hairlineWidth * 2, backgroundColor: sub, opacity: 0.5 };
  stakes = asMoney(stakes);
  theirStakes = theirStakes ? asMoney(theirStakes) : theirStakes;
  const uneven = !!theirStakes && theirStakes !== stakes;
  const themFirst = first(them.name);
  return (
    <View style={{ gap: 22 }}>
      {secret ? <SecretTerms terms={terms} fg={fg} sub={sub} /> : <Text style={[st.terms, { color: fg }]}>{terms || 'Write the call'}</Text>}

      <View style={{ gap: 14 }}>
        <SideLine s={me} label={meLabel === 'You' ? 'you' : first(meLabel)} fg={fg} sub={sub} won={winner === 'me'} lost={winner === 'them'}
          verb={pending === 'me' ? 'would have' : undefined} />
        <SideLine s={them} label={themFirst} fg={fg} sub={sub} won={winner === 'them'} lost={winner === 'me'}
          verb={pending === 'them' ? 'would have' : undefined} note={invited ? 'invited by text' : undefined} />
      </View>

      <View style={rule} />

      {uneven ? (
        // Odds read like a sportsbook line, from the `me` side: "you risk $25 to win $10".
        <View style={st.odds}>
          <View style={{ gap: 2 }}>
            <T v="mono" c={sub}>{FEATURES.money ? (meLabel === 'You' ? 'you risk' : `${first(meLabel).toLowerCase()} risks`) : (meLabel === 'You' ? 'if you lose' : `if ${first(meLabel).toLowerCase()} loses`)}</T>
            <Text style={[st.stakes, { color: fg }]}>{stakes}</Text>
          </View>
          <View style={{ gap: 2 }}>
            <T v="mono" c={sub}>{FEATURES.money ? 'to win' : `if ${themFirst.toLowerCase()} loses`}</T>
            <Text style={[st.stakes, { color: fg }]}>{theirStakes}</Text>
          </View>
          {FEATURES.money && line ? (
            <View style={{ gap: 2 }}>
              <T v="mono" c={sub}>odds</T>
              <Text style={[st.stakes, { color: fg }]}>{line}</Text>
            </View>
          ) : null}
        </View>
      ) : (
        <View style={{ gap: 2 }}>
          {/^(the )?loser\b/i.test((stakes || "").trim()) ? null : <T v="mono" c={sub}>loser owes</T>}
          <Text style={[st.stakes, { color: fg }]}>{stakes || '…'}</Text>
        </View>
      )}
      {settleLabel === '' && !settledAt ? null : (
        <T v="mono" c={sub} style={{ marginTop: -10 }}>
          {settledAt ? `settled ${fmtDate(settledAt).toLowerCase()}` : dueLabel(settleBy, settleLabel).toLowerCase()}
        </T>
      )}

      {shookAt ? (
        <View style={{ gap: 6 }}>
          <View style={rule} />
          <View style={st.sig}>
            <Text style={[st.sigNames, { color: fg }]} numberOfLines={1}>
              {first(me.name)} <Text style={{ color: sub }}>×</Text> {themFirst}
            </Text>
            <T v="mono" c={sub}>shook {fmtDate(shookAt).toLowerCase()}</T>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const first = (n: string) => n.split(' ')[0];

function SideLine({ s, label, fg, sub, won, lost, verb, note }: {
  s: Side; label: string; fg: string; sub: string; won: boolean; lost: boolean; verb?: string; note?: string;
}) {
  const who = label.toLowerCase();
  const said = verb ? (who === 'you' ? 'you’d have' : `${who} ${verb}`) : who === 'you' ? 'you say' : `${who} says`;
  return (
    <View style={[st.side, lost && { opacity: 0.5 }]}>
      {/* Frosted white initials only read on a saturated field; on light fields use the normal tinted monogram. */}
      <Avatar name={s.name} seed={s.seed} image={s.image} size={36} onColor={fg === '#FFFFFF'} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T v="mono" c={sub}>{said}{note ? `  ·  ${note}` : ''}</T>
        <Text style={[st.call, { color: fg }]}>{s.call || '…'}</Text>
      </View>
      {won ? (
        <View style={[st.won, { backgroundColor: fg }]}>
          <Text style={st.wonText}>Won</Text>
        </View>
      ) : null}
    </View>
  );
}

// Swipe or tap to reveal; it goes back under the ink after a few seconds, like iMessage.
function SecretTerms({ terms, fg, sub }: { terms: string; fg: string; sub: string }) {
  const [open, setOpen] = useState(false);
  const rubbedAt = useRef(0);
  useEffect(() => {
    if (!open) return;
    const id = setTimeout(() => setOpen(false), 8000);
    return () => clearTimeout(id);
  }, [open]);
  return (
    <Pressable onPress={() => { if (Date.now() - rubbedAt.current > 600) setOpen((o) => !o); }} accessibilityRole="button" accessibilityLabel={open ? terms : 'Private bet. Swipe or tap to reveal.'}>
      <InvisibleInk text={terms} style={st.terms} color={fg} hidden={!open} onRub={() => { rubbedAt.current = Date.now(); }} />
      {!open ? <T v="mono" c={sub} style={{ marginTop: 8 }}>swipe or tap to reveal</T> : null}
    </Pressable>
  );
}

const st = StyleSheet.create({
  terms: { fontFamily: font.black, fontSize: 32, lineHeight: 37, letterSpacing: -0.63 },
  side: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  call: { fontFamily: font.heavy, fontSize: 20, lineHeight: 24, letterSpacing: -0.21 },
  stakes: { fontFamily: font.black, fontSize: 24, lineHeight: 29, letterSpacing: -0.35 },
  odds: { flexDirection: 'row', gap: 36, flexWrap: 'wrap' },
  sig: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 },
  sigNames: { fontFamily: font.heavy, fontSize: 18, letterSpacing: -0.17, flexShrink: 1 },
  won: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  wonText: { fontFamily: font.heavy, fontSize: 13, color: '#0E0D0B', letterSpacing: -0.07 },
});
