import type { Bet, Outcome, Spread } from './types';
import { FEATURES } from './features';

type Side = 'maker' | 'taker';
export type Tone = 'brand' | 'live' | 'good' | 'bad' | 'wait' | 'muted';

/** Everything about a bet from the viewer's side. */
export type View = {
  bet: Bet;
  iMade: boolean;
  /** Stable key for the other side: their number if it's in YOUR contacts (or you entered it), else "id:<profile>". */
  theirPhone: string;
  /** True when theirPhone is a real number you can text. */
  canText: boolean;
  theirId: string | null;
  myCall: string;
  theirCall: string;
  myOutcome: Side; // the outcome value that means "I won"
  theirOutcome: Side;
  iWon: boolean | null; // null until there's a result (or a push)
  iCalled: boolean;
  /** Short label for the stamp. */
  label: string;
  tone: Tone;
  /** One line, plain English, from my side. */
  line: string;
  /** True when the next move is mine. */
  needsMe: boolean;
  /** live/offered bets past their settle date. */
  overdue: boolean;
  open: boolean;
  closed: boolean;
  /** What I owe if I lose / what they owe if they lose. Same string when the bet is even. */
  myStake: string;
  theirStake: string;
  even: boolean;
  /** Once decided: what the loser owes. */
  owedNow: string;
};

type Stakes = { stakes: string; taker_stakes: string | null; outcome?: Outcome | null };

/** A stake that's only a number is money: "25" reads as "$25". Anything else ("A beer") is left alone. */
// Just for fun (Dec 3, 2026): with money off, a bare number stays a number ("20" push-ups), never "$20".
export const asMoney = (s: string) => (FEATURES.money && /^\s*\d[\d,]*(\.\d+)?\s*$/.test(s) ? `$${s.trim()}` : s);

export function stakeOf(b: Stakes, side: 'maker' | 'taker'): string {
  return asMoney(side === 'maker' ? b.stakes : b.taker_stakes ?? b.stakes);
}
export function owedOf(b: Stakes): string {
  return b.outcome === 'maker' ? stakeOf(b, 'taker') : stakeOf(b, 'maker');
}
/** "loser owes $20", but a typed stake that already names the loser ("loser buys tacos") reads as-is. */
export function loserOwes(s: string): string {
  return /^(the )?loser\b/i.test(s.trim()) ? s.trim().replace(/^./, (c) => c.toLowerCase()) : `loser owes ${s}`;
}

/** One line for lists and feeds, from a neutral or "my" point of view. */
export function stakesLine(b: Stakes, mine?: 'maker' | 'taker'): string {
  if (!b.taker_stakes) return loserOwes(asMoney(b.stakes));
  if (!mine) return `${asMoney(b.stakes)} vs ${asMoney(b.taker_stakes)}`;
  const risk = stakeOf(b, mine);
  const win = stakeOf(b, mine === 'maker' ? 'taker' : 'maker');
  return `risk ${risk} to win ${win}`;
}

/**
 * The stake as a ledger entry: exactly as it was typed ("Dinner at Peter Luger", "Loser cooks dinner"),
 * or both sides when they differ ("You: Brunch · Jake: Wings").
 */
export function ledgerStake(b: Stakes, mine?: 'maker' | 'taker', them?: string): string {
  const cap = (s: string) => s.trim().replace(/^./, (c) => c.toUpperCase());
  if (!b.taker_stakes || !mine) return cap(asMoney(b.stakes));
  return `You: ${cap(stakeOf(b, mine))} · ${them ?? 'Them'}: ${cap(stakeOf(b, mine === 'maker' ? 'taker' : 'maker'))}`;
}

/** "Dec 3": the date column of a ledger row. */
export function entryDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.toLocaleDateString('en-US', { month: 'short' })} ${d.getDate()}`;
}

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** The same odds from the other side of the bet: +250 for the maker is -250 for the taker. */
export const flipLine = (l?: string | null) => (!l ? null : l[0] === '+' ? `-${l.slice(1)}` : `+${l.slice(1)}`);

export const isPhoneKey = (k: string) => /^\d{8,15}$/.test(k);

export function view(bet: Bet, myId: string, theirName: string, theirKey: string): View {
  const iMade = bet.maker_id === myId;
  const myOutcome: Side = iMade ? 'maker' : 'taker';
  const theirOutcome: Side = iMade ? 'taker' : 'maker';
  // A result only counts once both sides agree.
  const hasResult = bet.outcome && bet.outcome !== 'push' && ['owed', 'paying', 'paid'].includes(bet.status);
  const iWon = hasResult ? bet.outcome === myOutcome : null;
  const iCalled = bet.called_by === myId;
  const them = theirName.split(' ')[0];
  const overdue = !!bet.settle_by && bet.settle_by < today() && (bet.status === 'live' || bet.status === 'offered');

  let label = '', tone: Tone = 'muted', line = '', needsMe = false;
  switch (bet.status) {
    case 'offered':
      // Thrown out to a group: nobody's taken it yet.
      if (bet.open && !bet.taker_id) {
        label = 'Open'; tone = 'wait';
        line = iMade ? `Open in ${bet.group_name ?? 'your group'} · ${timeLeft(bet.open_until)}` : `Up for grabs in ${bet.group_name ?? 'your group'}`;
        needsMe = false;
        break;
      }
      // Not on the app yet: they accept or pass from the invite link (or after they join).
      if (iMade) { label = 'Waiting'; tone = 'wait'; line = bet.taker_id ? `Waiting on ${them} to shake` : `Waiting on ${them} to answer`; }
      else { label = 'Your move'; tone = 'brand'; line = `${them} challenged you`; needsMe = true; }
      break;
    case 'live':
      label = overdue ? 'Call it' : 'Live'; tone = overdue ? 'brand' : 'live';
      line = overdue ? 'Settle date passed. Who won?' : 'Shook on it';
      needsMe = overdue;
      break;
    case 'called':
      if (iCalled) { label = 'Waiting'; tone = 'wait'; line = `Waiting on ${them} to confirm`; }
      else {
        label = 'Confirm'; tone = 'brand'; needsMe = true;
        line = bet.outcome === 'push' ? `${them} called it a push` : bet.outcome === theirOutcome ? `${them} says they won` : `${them} says you won`;
      }
      break;
    case 'disputed':
      label = 'Disputed'; tone = 'bad'; line = 'You two disagree on who won'; needsMe = true;
      break;
    case 'owed':
      if (iWon) { label = 'Owed'; tone = 'good'; line = `${them} owes you`; }
      else { label = 'You owe'; tone = 'bad'; line = `You owe ${them}`; needsMe = true; }
      break;
    case 'paying':
      if (iWon) { label = 'Confirm'; tone = 'brand'; line = `${them} says they came through`; needsMe = true; }
      else { label = 'Done'; tone = 'wait'; line = `Waiting on ${them} to confirm`; }
      break;
    case 'paid':
      label = 'Settled'; tone = 'muted'; line = iWon ? `${them} came through` : `You came through`;
      break;
    case 'push':
      label = 'Tie'; tone = 'muted'; line = 'Nobody owes anybody';
      break;
    case 'declined':
      label = 'Declined'; tone = 'muted'; line = iMade ? `${them} passed` : 'You passed';
      break;
    case 'withdrawn':
      label = 'Pulled'; tone = 'muted'; line = iMade ? 'You pulled it' : `${them} pulled it`;
      if (bet.open && !bet.taker_id) {
        label = 'Closed';
        line = bet.open_until && new Date(bet.open_until).getTime() <= Date.now() ? 'Nobody took it' : 'You took it down';
      }
      break;
  }

  const closed = ['paid', 'push', 'declined', 'withdrawn'].includes(bet.status);
  return {
    bet, iMade,
    theirPhone: theirKey,
    canText: !(bet.open && !bet.taker_id) && isPhoneKey(theirKey),
    theirId: iMade ? bet.taker_id : bet.maker_id,
    myCall: iMade ? bet.maker_call : bet.taker_call,
    theirCall: iMade ? bet.taker_call : bet.maker_call,
    myOutcome, theirOutcome, iWon, iCalled, label, tone, line, needsMe, overdue,
    myStake: stakeOf(bet, myOutcome),
    theirStake: stakeOf(bet, theirOutcome),
    even: !bet.taker_stakes,
    owedNow: owedOf(bet),
    open: ['offered', 'live', 'called', 'disputed'].includes(bet.status),
    closed,
  };
}

/** "18h left", "40m left", "closing" for an open bet's 24-hour window. */
export function timeLeft(until: string | null | undefined): string {
  const ms = until ? new Date(until).getTime() - Date.now() : 0;
  if (ms <= 0) return 'closing';
  const h = Math.floor(ms / 36e5);
  return h >= 1 ? `${h}h left` : `${Math.max(1, Math.round(ms / 6e4))}m left`;
}

export function fmtDate(d: string | null): string {
  if (!d) return '';
  const [y, m, dd] = d.slice(0, 10).split('-').map(Number);
  const date = new Date(y, m - 1, dd);
  const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' };
  if (y !== new Date().getFullYear()) opts.year = 'numeric';
  return date.toLocaleDateString(undefined, opts);
}

export function daysUntil(d: string): number {
  const [y, m, dd] = d.split('-').map(Number);
  const [ty, tm, td] = today().split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, dd) - Date.UTC(ty, tm - 1, td)) / 864e5);
}

/** How a bet's timing reads. Rough timing ("this fall") is shown as said, until it's overdue. */
export function dueLabel(d: string | null, label?: string | null): string {
  if (label) {
    if (d && daysUntil(d) < 0) return `${label} · past due`;
    return /^(settles|whenever|after|before|by|when|once|until)\b/i.test(label) ? label : `Settles ${label}`;
  }
  if (!d) return 'No deadline';
  const n = daysUntil(d);
  if (n === 0) return 'Settles today';
  if (n === 1) return 'Settles tomorrow';
  if (n > 1 && n < 7) return `Settles in ${n} days`;
  if (n < 0) return `${-n} day${n === -1 ? '' : 's'} overdue`;
  return `Settles ${fmtDate(d)}`;
}

export function ago(iso: string): string {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`;
  return fmtDate(iso);
}

/** "-3.5", "+7", "PK". */
export const spreadLine = (n: number) => (n === 0 ? 'PK' : n > 0 ? `+${n}` : `-${-n}`);
/** Each side as people say it: { a: "Duke -3.5", b: "UNC +3.5" }. */
export const spreadSides = (s: Pick<Spread, 'a' | 'b' | 'line'>) => ({ a: `${s.a} ${spreadLine(s.line)}`, b: `${s.b} ${spreadLine(-s.line)}` });
/** Who covered, from the maker's point of view. Mirrors call_score() on the server. */
export function spreadOutcome(s: Spread, scoreA: number, scoreB: number): 'maker' | 'taker' | 'push' {
  const m = scoreA + s.line - scoreB;
  if (m === 0) return 'push';
  return (m > 0) === (s.side === 'a') ? 'maker' : 'taker';
}
