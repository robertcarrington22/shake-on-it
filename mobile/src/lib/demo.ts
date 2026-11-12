// Demo backend: in-memory, follows the same rules as the Supabase functions.
// A small social world: friends on the app bet each other in public, talk trash, and answer your bets
// a few seconds later (with local notifications) so every flow can be felt in Expo Go.
import type { Api, Session } from './api';
import type { Balance, GroupInviteIn, ModReport, Season, SeasonLength, Bet as PublicBet, BetDetail, BetEvent, Card, Comment, GroupDetail, GroupInvite, Grip, GroupSummary, LeaderRow, Match, NewBet, NewOpenBet, NewPool, Outcome, PersonLite, Pool, PoolDebt, PoolDetail, PoolKind, PoolStatus, Profile, StakesKind, UserProfile } from './types';
import { cashAmount } from './venmo';
import { localPush } from './localPush';
import { owedOf, spreadOutcome } from './bets';
import { FEATURES } from './features';

// Internally the demo keeps both numbers (like the database does); the app only ever gets `safe()` copies.
type Bet = Omit<PublicBet, 'their_phone'> & { maker_phone: string; taker_phone: string; taker_phone_entered: boolean };
function safe(b: Bet): PublicBet {
  const { maker_phone: _m, taker_phone, taker_phone_entered, ...rest } = b;
  return { ...rest, group_name: groupOf(b.group_id)?.name ?? null, taken_count: b.open ? takenCount(b) : 0, their_phone: b.maker_id === 'me' && taker_phone_entered && taker_phone ? taker_phone : null };
}

type Person = Profile & { phone: string };
const ME: Person = { id: 'me', phone: '12125550100', name: '', avatar_url: null };
const FRIENDS: Person[] = [
  { id: 'u_jake', phone: '12125550111', name: 'Jake Moreno', avatar_url: null, venmo: 'jake-moreno' },
  { id: 'u_priya', phone: '12125550122', name: 'Priya Shah', avatar_url: null, venmo: 'priyashah' },
  { id: 'u_marcus', phone: '12125550133', name: 'Marcus Bell', avatar_url: null },
  { id: 'u_clyde', phone: '12125550188', name: 'Clyde Osei', avatar_url: null, venmo: 'clyde-osei' },
];
// On the app but not in your contacts: reachable through search and friends' bets.
const OTHERS: Person[] = [
  { id: 'u_lena', phone: '13105550101', name: 'Lena Park', avatar_url: null },
  { id: 'u_sam', phone: '13105550102', name: 'Sam Ortiz', avatar_url: null },
];
const EVERYONE = [...FRIENDS, ...OTHERS];

/** Sample address book used when the device has no contacts API (web) in demo mode. */
export const DEMO_CONTACTS = [
  { name: 'Jake Moreno', phone: '+1 (212) 555-0111' },
  { name: 'Priya Shah', phone: '+1 (212) 555-0122' },
  { name: 'Marcus Bell', phone: '+1 (212) 555-0133' },
  { name: 'Clyde Osei', phone: '+1 (212) 555-0188' },
  { name: 'Dev Patel', phone: '+1 (212) 555-0144' },
  { name: 'Tess Long', phone: '+1 (212) 555-0155' },
  { name: 'Coach Ray', phone: '+1 (212) 555-0166' },
  { name: 'Nina Alvarez', phone: '+1 (212) 555-0177' },
];

const iso = (daysAgo: number, h = 0) => new Date(Date.now() - daysAgo * 864e5 - h * 36e5).toISOString();
const day = (daysAhead: number) => {
  const d = new Date(Date.now() + daysAhead * 864e5);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

let session: Session = null;
let me: Profile | null = null;
let bets: Bet[] = [];
let events: BetEvent[] = [];
let comments: Record<string, Comment[]> = {};
// Groups: members by id (you are 'me'); `invited` holds names of contacts who aren't on the app yet.
type Group = {
  id: string; name: string; owner: string; members: Set<string>; muted: boolean; invited: string[]; created_at: string;
  season_no: number; season_length: SeasonLength; season_start: string; join_code: string;
  past: { season_no: number; started_at: string; ended_at: string; champion: string | null; wins: number; cash_won: number }[];
};
const newGroupBits = () => ({ season_no: 1, season_length: 'month' as SeasonLength, season_start: new Date().toISOString(), join_code: uid().slice(0, 6).toUpperCase(), past: [] });
// Group chat, by group id. Reported messages are hidden for you.
let chats: Record<string, { id: number; author: string; body: string; created_at: string }[]> = {};
let messageId = 1;
const hiddenMessages = new Set<number>();
// Group invites waiting on your yes/no, and reports for the moderation inbox (the demo user is an admin).
let pendingInvites: { group_id: string; invited_by: string }[] = [];
let reports: ModReport[] = [];
let reportId = 1;
let groups: Group[] = [];
const groupOf = (id: string | null | undefined) => groups.find((g) => g.id === id);
const inGroup = (id: string | null | undefined, who = 'me') => !!groupOf(id)?.members.has(who);
const isUpForGrabs = (b: Bet) => !!b.open && b.status === 'offered' && !b.taker_id && new Date(b.open_until ?? 0).getTime() > Date.now();
// Open bets with several spots: extra takers get copies pointing back with parent_id.
const takenCount = (b: Bet) => bets.filter((c) => c.parent_id === b.id).length + (b.taker_id ? 1 : 0);
const iTook = (b: Bet) => b.taker_id === 'me' || bets.some((c) => c.parent_id === b.id && c.taker_id === 'me');

// Pools: everyone in a group picks.
type DemoDebt = Omit<PoolDebt, 'from' | 'to' | 'to_venmo'> & { from: string; to: string | null };
type DemoPool = {
  id: string; group_id: string; creator: string; kind: PoolKind; question: string; line: number | null; stake: string; stakes_kind: StakesKind;
  lock_at: string | null; status: PoolStatus; winning_idx: number | null; called_at: string | null; settled_at: string | null; created_at: string;
  labels: string[]; picks: Map<string, number>; debts: DemoDebt[];
};
let pools: DemoPool[] = [];
let debtId = 1;
const poolOf = (id: string) => pools.find((p) => p.id === id);
const poolOpen = (p: DemoPool) => p.status === 'open' && (!p.lock_at || new Date(p.lock_at).getTime() > Date.now());
function poolCard(p: DemoPool): Pool {
  return {
    id: p.id, group_id: p.group_id, group_name: groupOf(p.group_id)?.name ?? null, creator: lite(p.creator), kind: p.kind, question: p.question,
    line: p.line, stake: p.stake, stakes_kind: p.stakes_kind, lock_at: p.lock_at, status: p.status === 'open' && !poolOpen(p) ? 'locked' : p.status,
    winning_idx: p.winning_idx, called_at: p.called_at, settled_at: p.settled_at, created_at: p.created_at,
    options: p.labels.map((label, idx) => ({ idx, label, count: [...p.picks.values()].filter((v) => v === idx).length })),
    picks: p.picks.size, my_pick: p.picks.get('me') ?? null,
  };
}
/** Losers each owe the stake; with money it's split across winners in as few payments as possible. */
function settlePool(p: DemoPool) {
  if (p.status !== 'called') return;
  const winners = [...p.picks].filter(([, i]) => i === p.winning_idx).map(([u]) => u);
  const losers = [...p.picks].filter(([, i]) => i !== p.winning_idx).map(([u]) => u);
  if (p.winning_idx === null || !winners.length || !losers.length) { Object.assign(p, { status: 'void', settled_at: new Date().toISOString() }); return; }
  const s = cashAmount(p.stake.startsWith('$') ? p.stake : `$${p.stake}`);
  if (s === null) {
    losers.forEach((l) => p.debts.push({ id: debtId++, from: l, to: null, amount: null, paid_at: null, confirmed_at: null }));
  } else {
    const per = Math.round((s * losers.length / winners.length) * 100) / 100;
    let li = 0, wi = 0, lrem = s, wrem = per;
    while (li < losers.length && wi < winners.length) {
      const amt = Math.min(lrem, wrem);
      if (amt >= 0.01) p.debts.push({ id: debtId++, from: losers[li], to: winners[wi], amount: Math.round(amt * 100) / 100, paid_at: null, confirmed_at: null });
      lrem -= amt; wrem -= amt;
      if (lrem < 0.01) { li++; lrem = s; }
      if (wrem < 0.01) { wi++; wrem = per; }
    }
  }
  Object.assign(p, { status: 'settled', settled_at: new Date().toISOString() });
}
// Safety: people you blocked, and comment ids you reported (hidden for you).
const blocked = new Set<string>();
const hidden = new Set<number>();
let watchers: Record<string, Set<string>> = {};
let follows = new Set<string>(); // "follower>followee"
let eventId = 1;
let commentId = 1;
const listeners = new Set<() => void>();
const authListeners = new Set<(s: Session) => void>();

const emit = () => listeners.forEach((l) => l());
const uid = () => Math.random().toString(36).slice(2, 10);
const ACCEPTED = ['live', 'called', 'disputed', 'owed', 'paying', 'paid', 'push'];

function profileOf(id: string | null): Profile | null {
  if (!id) return null;
  if (id === 'me') return me ?? { ...ME, name: 'You' };
  return EVERYONE.find((p) => p.id === id) ?? null;
}
const lite = (id: string | null): PersonLite | null => {
  const p = profileOf(id);
  return p ? { id: p.id, name: p.name, avatar_url: p.avatar_url ?? null } : null;
};
const isParty = (b: Bet) => b.maker_id === 'me' || b.taker_id === 'me' || b.taker_phone === ME.phone;
const canView = (b: Bet) => isParty(b) || (b.visibility === 'public' && ACCEPTED.includes(b.status))
  || (b.visibility === 'group' && inGroup(b.group_id) && (ACCEPTED.includes(b.status) || isUpForGrabs(b)));

function card(b: Bet): Card {
  return {
    id: b.id, terms: b.terms, maker_call: b.maker_call, taker_call: b.taker_call, stakes: b.stakes, taker_stakes: b.taker_stakes,
    status: b.status, outcome: b.outcome, visibility: b.visibility, settle_by: b.settle_by, settle_label: b.settle_label, odds_line: b.odds_line ?? null, spread: b.spread ?? null, accepted_at: b.accepted_at,
    settled_at: b.settled_at, created_at: b.created_at, updated_at: b.updated_at,
    group_id: b.group_id ?? null, group_name: groupOf(b.group_id)?.name ?? null, open: !!b.open, open_until: b.open_until ?? null,
    max_takers: b.max_takers ?? 1, taken_count: b.open ? takenCount(b) : 0, i_took: iTook(b), parent_id: b.parent_id ?? null,
    maker: lite(b.maker_id)!, taker: lite(b.taker_id),
    watchers: watchers[b.id]?.size ?? 0, comments: comments[b.id]?.length ?? 0, i_watch: !!watchers[b.id]?.has('me'),
  };
}

function base(p: Partial<Bet> & Pick<Bet, 'maker_id' | 'maker_phone' | 'taker_phone' | 'taker_name' | 'terms' | 'maker_call' | 'taker_call' | 'stakes'>): Bet {
  const now = new Date().toISOString();
  return {
    id: uid(), taker_id: null, taker_stakes: null, stakes_kind: 'other', settle_by: null, settle_label: null, status: 'offered', outcome: null,
    visibility: 'public', invite_code: uid() + uid().slice(0, 4), called_by: null, accepted_at: null, called_at: null, settled_at: null, paid_at: null,
    created_at: now, updated_at: now, taker_phone_entered: true, ...p,
  };
}

function log(bet_id: string, actor_id: string | null, kind: BetEvent['kind'], outcome: Outcome | null = null, at?: string) {
  events.push({ id: eventId++, bet_id, actor_id, kind, outcome, created_at: at ?? new Date().toISOString() });
}
function say(bet_id: string, author: string, body: string, at: string) {
  (comments[bet_id] ??= []).push({ id: commentId++, body, created_at: at, author: lite(author)! });
}
function watch(bet_id: string, ...ids: string[]) {
  const s = (watchers[bet_id] ??= new Set());
  ids.forEach((i) => s.add(i));
}

function seed() {
  const [jake, priya, marcus, clyde] = FRIENDS;
  const [lena, sam] = OTHERS;
  const add = (b: Bet, trail: [string | null, BetEvent['kind'], Outcome | null, string][]) => {
    bets.push(b);
    trail.forEach(([a, k, o, at]) => log(b.id, a, k, o, at));
    return b;
  };

  // ---- yours ----
  add(base({ maker_id: jake.id, maker_phone: jake.phone, taker_phone: ME.phone, taker_id: 'me', taker_name: 'You',
    terms: 'Knicks win 50 games this season', maker_call: 'Over 50 wins', taker_call: '49 or fewer',
    stakes: 'Dinner at Peter Luger', stakes_kind: 'meal', settle_by: day(190), created_at: iso(0, 2), updated_at: iso(0, 2) }),
    [[jake.id, 'offered', null, iso(0, 2)]]);

  const miami = add(base({ maker_id: 'me', maker_phone: ME.phone, taker_phone: clyde.phone, taker_id: clyde.id, taker_name: 'Clyde Osei',
    terms: 'Miami wins the college football national championship', maker_call: 'Miami doesn’t win it', taker_call: 'Miami wins it',
    stakes: 'Loser buys dinner', stakes_kind: 'meal', settle_by: day(100), status: 'live',
    accepted_at: iso(2), created_at: iso(2, 3), updated_at: iso(2) }),
    [['me', 'offered', null, iso(2, 3)], [clyde.id, 'shook', null, iso(2)]]);
  say(miami.id, clyde.id, '5 to 1 and you still think they choke', iso(1, 20));
  say(miami.id, jake.id, 'Easiest $10 Clyde ever lost', iso(1, 4));
  watch(miami.id, jake.id, marcus.id);

  add(base({ maker_id: marcus.id, maker_phone: marcus.phone, taker_phone: ME.phone, taker_id: 'me', taker_name: 'You',
    terms: 'The new Frank Ocean album drops before Halloween', maker_call: 'It drops', taker_call: 'It doesn’t',
    stakes: 'Round of drinks', stakes_kind: 'drinks', settle_by: day(-1), status: 'called', outcome: 'maker', called_by: marcus.id,
    visibility: 'private', accepted_at: iso(20), called_at: iso(0, 5), created_at: iso(21), updated_at: iso(0, 5) }),
    [[marcus.id, 'offered', null, iso(21)], ['me', 'shook', null, iso(20)], [marcus.id, 'called', 'maker', iso(0, 5)]]);

  const run = add(base({ maker_id: 'me', maker_phone: ME.phone, taker_phone: priya.phone, taker_id: priya.id, taker_name: 'Priya Shah',
    terms: 'I run a sub-25 minute 5K before Thanksgiving', maker_call: 'I can do it', taker_call: 'No chance',
    stakes: 'Loser runs the next 5K in a costume', stakes_kind: 'dare', settle_by: day(55), status: 'live', accepted_at: iso(6), created_at: iso(6, 3), updated_at: iso(6) }),
    [['me', 'offered', null, iso(6, 3)], [priya.id, 'shook', null, iso(6)]]);
  say(run.id, priya.id, 'I’ve seen you take the elevator to the 2nd floor', iso(5));
  watch(run.id, marcus.id);

  add(base({ maker_id: 'me', maker_phone: ME.phone, taker_phone: jake.phone, taker_id: jake.id, taker_name: 'Jake Moreno',
    terms: 'Eagles beat the Cowboys on Sunday', maker_call: 'Eagles', taker_call: 'Cowboys',
    stakes: 'Loser buys the next round', stakes_kind: 'drinks', settle_by: day(-4), status: 'owed', outcome: 'maker', called_by: 'me',
    accepted_at: iso(9), called_at: iso(4), settled_at: iso(4), created_at: iso(9, 2), updated_at: iso(4) }),
    [['me', 'offered', null, iso(9, 2)], [jake.id, 'shook', null, iso(9)], ['me', 'called', 'maker', iso(4, 1)], [jake.id, 'confirmed', 'maker', iso(4)]]);

  add(base({ maker_id: 'me', maker_phone: ME.phone, taker_phone: priya.phone, taker_id: priya.id, taker_name: 'Priya Shah',
    terms: 'I go a full week without coffee', maker_call: 'Easy', taker_call: 'You crack by Wednesday',
    stakes: 'Loser cooks dinner', stakes_kind: 'meal', status: 'owed', outcome: 'taker', called_by: priya.id,
    accepted_at: iso(15), called_at: iso(8), settled_at: iso(8), created_at: iso(15, 1), updated_at: iso(8) }),
    [['me', 'offered', null, iso(15, 1)], [priya.id, 'shook', null, iso(15)], [priya.id, 'called', 'taker', iso(8, 2)], ['me', 'confirmed', 'taker', iso(8)]]);

  add(base({ maker_id: 'me', maker_phone: ME.phone, taker_phone: '12125550144', taker_name: 'Dev Patel',
    terms: 'It snows in NYC before December 1', maker_call: 'It snows', taker_call: 'No snow',
    stakes: 'Bagels for the group', stakes_kind: 'meal', settle_by: day(61), created_at: iso(1), updated_at: iso(1) }),
    [['me', 'offered', null, iso(1)]]);

  add(base({ maker_id: marcus.id, maker_phone: marcus.phone, taker_phone: ME.phone, taker_id: 'me', taker_name: 'You',
    terms: 'You can’t name all 50 state capitals', maker_call: 'You can’t', taker_call: 'Watch me',
    stakes: 'Loser buys coffee', stakes_kind: 'meal', status: 'paid', outcome: 'taker', called_by: 'me',
    accepted_at: iso(40), called_at: iso(39), settled_at: iso(39), paid_at: iso(37), created_at: iso(40, 1), updated_at: iso(37) }),
    [[marcus.id, 'offered', null, iso(40, 1)], ['me', 'shook', null, iso(40)], ['me', 'called', 'taker', iso(39, 1)],
     [marcus.id, 'confirmed', 'taker', iso(39)], [marcus.id, 'paid', null, iso(38)], ['me', 'received', null, iso(37)]]);

  // ---- your friends, betting each other ----
  const marathon = add(base({ maker_id: jake.id, maker_phone: jake.phone, taker_phone: marcus.phone, taker_id: marcus.id, taker_name: 'Marcus Bell',
    terms: 'Jake runs the NYC Marathon in under 4 hours', maker_call: 'Sub-4, easy', taker_call: 'Not a chance',
    stakes: 'Loser cleans the other’s car', stakes_kind: 'dare', settle_by: day(33), status: 'live',
    accepted_at: iso(0, 6), created_at: iso(0, 8), updated_at: iso(0, 6) }),
    [[jake.id, 'offered', null, iso(0, 8)], [marcus.id, 'shook', null, iso(0, 6)]]);
  say(marathon.id, marcus.id, 'He’s been training on the couch', iso(0, 5));
  say(marathon.id, priya.id, 'Watching this one closely', iso(0, 4));
  watch(marathon.id, priya.id, clyde.id, lena.id);

  const plant = add(base({ maker_id: priya.id, maker_phone: priya.phone, taker_phone: lena.phone, taker_id: lena.id, taker_name: 'Lena Park',
    terms: 'Lena keeps a plant alive for 30 days', maker_call: 'It dies by day 10', taker_call: 'It lives',
    stakes: 'Brunch', stakes_kind: 'meal', status: 'owed', outcome: 'maker', called_by: priya.id,
    accepted_at: iso(34), called_at: iso(1, 2), settled_at: iso(1), created_at: iso(35), updated_at: iso(1) }),
    [[priya.id, 'offered', null, iso(35)], [lena.id, 'shook', null, iso(34)], [priya.id, 'called', 'maker', iso(1, 2)], [lena.id, 'confirmed', 'maker', iso(1)]]);
  say(plant.id, lena.id, 'It was a cactus. A CACTUS.', iso(0, 20));
  watch(plant.id, jake.id);

  add(base({ maker_id: sam.id, maker_phone: sam.phone, taker_phone: marcus.phone, taker_id: marcus.id, taker_name: 'Marcus Bell',
    terms: 'Sam beats Marcus at chess, best of three', maker_call: 'Sam takes it', taker_call: 'Marcus takes it',
    stakes: 'Loser shaves his beard', stakes_kind: 'dare', status: 'paid', outcome: 'taker', called_by: marcus.id,
    accepted_at: iso(12), called_at: iso(10), settled_at: iso(10), paid_at: iso(9), created_at: iso(13), updated_at: iso(9) }),
    [[sam.id, 'offered', null, iso(13)], [marcus.id, 'shook', null, iso(12)], [marcus.id, 'called', 'taker', iso(10, 1)],
     [sam.id, 'confirmed', 'taker', iso(10)], [sam.id, 'paid', null, iso(9, 2)], [marcus.id, 'received', null, iso(9)]]);

  add(base({ maker_id: jake.id, maker_phone: jake.phone, taker_phone: priya.phone, taker_id: priya.id, taker_name: 'Priya Shah',
    terms: 'A private one you shouldn’t see', maker_call: 'x', taker_call: 'y', stakes: 'Loser buys tacos', status: 'live',
    visibility: 'private', accepted_at: iso(3), created_at: iso(3), updated_at: iso(3) }), []);

  // A few settled bets between friends in the last month, so the leaderboard has a race.
  const settled = (m: Profile & { phone: string }, k: Profile & { phone: string }, terms: string, stakes: string, outcome: Outcome,
    days: number, paidAfter: number | null) =>
    add(base({ maker_id: m.id, maker_phone: m.phone, taker_phone: k.phone, taker_id: k.id, taker_name: k.name, terms,
      maker_call: 'Yes', taker_call: 'No', stakes, stakes_kind: stakes.startsWith('$') ? 'cash' : 'other',
      status: paidAfter === null ? 'owed' : 'paid', outcome, called_by: m.id, accepted_at: iso(days + 2), called_at: iso(days),
      settled_at: iso(days), paid_at: paidAfter === null ? null : iso(days - paidAfter), created_at: iso(days + 2), updated_at: iso(days) }), []);
  settled(jake, clyde, 'Clyde finishes Elden Ring this month', 'Loser buys dinner', 'taker', 12, 1);
  settled(marcus, priya, 'Priya beats Marcus at pickleball', 'Round of drinks', 'taker', 3, null);
  settled(clyde, priya, 'Priya can name 10 Taylor Swift songs in a minute', 'Loser sings karaoke', 'maker', 6, 1);
  settled(jake, marcus, 'Jake eats three hot dogs in five minutes', 'Loser buys hot dogs', 'maker', 9, 0);
  settled(clyde, marcus, 'Marcus makes a half-court shot in 10 tries', 'Loser buys wings', 'maker', 15, 2);

  // ---- groups ----
  const now = Date.now();
  const uva: Group = { id: 'g_uva', name: 'UVA Group', owner: 'me', members: new Set(['me', jake.id, priya.id, marcus.id, clyde.id]), muted: false, invited: ['Dev Patel'], created_at: iso(40),
    season_no: 2, season_length: 'month', season_start: iso(12), join_code: 'HOOS42',
    past: [{ season_no: 1, started_at: iso(42), ended_at: iso(12), champion: clyde.id, wins: 4, cash_won: 85 }] };
  const fantasy: Group = { id: 'g_fantasy', name: 'Fantasy League', owner: marcus.id, members: new Set(['me', marcus.id, sam.id, lena.id]), muted: false, invited: [], created_at: iso(40),
    season_no: 1, season_length: 'quarter', season_start: iso(30), join_code: 'FFL777', past: [] };
  chats = {
    [uva.id]: [
      { id: messageId++, author: jake.id, body: 'Duke by double digits. Calling it now.', created_at: iso(0, 9) },
      { id: messageId++, author: priya.id, body: 'You said that last year', created_at: iso(0, 8) },
      { id: messageId++, author: clyde.id, body: 'Reigning champ has entered the chat 👑', created_at: iso(0, 6) },
    ],
  };
  // Marcus invited you to his golf group; you haven't answered.
  const golf: Group = { id: 'g_golf', name: 'Golf Crew', owner: marcus.id, members: new Set([marcus.id, jake.id]), muted: false, invited: [], created_at: iso(3),
    season_no: 1, season_length: 'month', season_start: iso(3), join_code: 'GOLF2345', past: [] };
  pendingInvites = [{ group_id: golf.id, invited_by: marcus.id }];
  groups = [uva, fantasy, golf];
  // Up for grabs right now: Jake threw one out to the UVA group.
  add(base({ maker_id: jake.id, maker_phone: jake.phone, taker_phone: '', taker_name: 'Open bet', taker_phone_entered: false,
    terms: 'Duke beats UNC on Saturday', maker_call: 'Duke wins', taker_call: 'UNC wins',
    stakes: 'Loser buys wings', stakes_kind: 'meal', visibility: 'group', group_id: uva.id,
    open: true, open_until: new Date(now + 17 * 36e5).toISOString(), created_at: iso(0, 7), updated_at: iso(0, 7) }),
    [[jake.id, 'offered', null, iso(0, 7)]]);
  // Already taken; only the fantasy group can watch.
  add(base({ maker_id: marcus.id, maker_phone: marcus.phone, taker_phone: sam.phone, taker_id: sam.id, taker_name: 'Sam Ortiz',
    terms: 'Sam’s team finishes last in the league', maker_call: 'Dead last', taker_call: 'Not last', stakes: 'Loser wears a Cowboys hat for a week', stakes_kind: 'dare',
    status: 'live', visibility: 'group', group_id: fantasy.id, open: true, accepted_at: iso(2), created_at: iso(2, 5), updated_at: iso(2) }),
    [[marcus.id, 'offered', null, iso(2, 5)], [sam.id, 'shook', null, iso(2)]]);

  // A pick'em waiting on your pick, and a settled over/under where Sam still owes you.
  pools = [{
    id: 'p_uva', group_id: uva.id, creator: jake.id, kind: 'pickem', question: 'Who wins UVA vs Duke on Saturday?', line: null,
    stake: 'Loser buys pizza', stakes_kind: 'meal', lock_at: new Date(now + 20 * 36e5).toISOString(), status: 'open', winning_idx: null, called_at: null,
    settled_at: null, created_at: iso(0, 3), labels: ['UVA', 'Duke'], picks: new Map([[jake.id, 0], [priya.id, 1], [marcus.id, 0]]), debts: [],
  }, {
    id: 'p_trades', group_id: fantasy.id, creator: marcus.id, kind: 'overunder', question: 'Trades in the league this week', line: 2.5,
    stake: 'Round of drinks', stakes_kind: 'drinks', lock_at: iso(6), status: 'settled', winning_idx: 0, called_at: iso(2), settled_at: iso(1),
    created_at: iso(8), labels: ['Over 2.5', 'Under 2.5'], picks: new Map([['me', 0], [sam.id, 1], [lena.id, 0], [marcus.id, 1]]),
    debts: [
      { id: debtId++, from: sam.id, to: 'me', amount: 5, paid_at: null, confirmed_at: null },
      { id: debtId++, from: marcus.id, to: lena.id, amount: 5, paid_at: null, confirmed_at: null },
    ],
  }];

  // Friends follow each other and you.
  for (const a of EVERYONE) for (const b of EVERYONE) if (a.id !== b.id && Math.random() < 0.7) follows.add(`${a.id}>${b.id}`);
  for (const f of FRIENDS) follows.add(`${f.id}>me`);
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
function find(id: string) {
  const b = bets.find((x) => x.id === id);
  if (!b || !isParty(b)) throw new Error('Bet not found');
  return b;
}
function patch(b: Bet, p: Partial<Bet>) {
  Object.assign(b, p, { updated_at: new Date().toISOString() });
  emit();
  return safe(b);
}
const friendFor = (b: Bet) => EVERYONE.find((f) => f.id === (b.maker_id === 'me' ? b.taker_id : b.maker_id) || f.phone === b.taker_phone);
const later = (fn: () => void, ms = 2600) => setTimeout(fn, ms);
const first = (p: Profile) => p.name.split(' ')[0];

// Mirrors the server's _grip(): does this person pay what they lose?
function gripOf(id: string): Grip {
  const day = 864e5;
  const debts = bets.filter((b) => ['owed', 'paying', 'paid'].includes(b.status) && (b.outcome === 'maker' || b.outcome === 'taker') && b.taker_id
    && (b.outcome === 'maker' ? b.taker_id : b.maker_id) === id);
  const paid = debts.filter((b) => b.status === 'paid' && b.paid_at && b.settled_at)
    .map((b) => ({ days: (new Date(b.paid_at!).getTime() - new Date(b.settled_at!).getTime()) / day, at: new Date(b.settled_at!).getTime() }));
  const recent = paid.filter((x) => x.at > Date.now() - 90 * day);
  const judged = recent.length ? recent : paid;
  const oldest = Math.max(0, ...debts.filter((b) => b.status === 'owed').map((b) => (Date.now() - new Date(b.settled_at ?? b.updated_at).getTime()) / day));
  const fast = judged.length ? judged.filter((x) => x.days <= 3).length / judged.length : 0;
  const sorted = paid.map((x) => x.days).sort((a, b) => a - b);
  const mid = sorted.length ? (sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2) : null;
  const tier = oldest > 30 ? 'dead' : oldest > 7 ? 'loose' : paid.length < 2 ? 'new' : fast >= 0.9 && oldest <= 3 ? 'firm' : 'solid';
  return { tier, paid: paid.length, debts: debts.length, owes: debts.filter((b) => b.status !== 'paid').length, days: mid === null ? null : Math.round(mid * 10) / 10 };
}

let onGlobal = true; // the demo user shows on the global board until they hide

export const demoApi: Api = {
  demo: true,
  async getSession() {
    return session;
  },
  onSession(cb) {
    authListeners.add(cb);
    return () => authListeners.delete(cb);
  },
  async sendCode() {
    await wait(500);
  },
  async verifyCode(phoneKey, code) {
    await wait(400);
    if (code !== '123456') throw new Error('That code didn’t work. In the demo it’s 123456.');
    ME.phone = phoneKey;
    session = { userId: 'me', phone: phoneKey };
    if (!bets.length) {
      seed();
      // A fresh challenge arrives shortly after you get in, to show what a push feels like.
      later(() => {
        if (!session) return;
        const m = FRIENDS[2];
        const b = base({ maker_id: m.id, maker_phone: m.phone, taker_phone: ME.phone, taker_id: 'me', taker_name: 'You',
          terms: 'You can’t do 50 push-ups in a row', maker_call: 'You can’t', taker_call: 'Easy money',
          stakes: 'Loser buys tacos', stakes_kind: 'meal', settle_by: day(3) });
        bets.push(b);
        log(b.id, m.id, 'offered');
        emit();
        localPush('Marcus wants to bet you', `“${b.terms}” · Loser owes ${b.stakes}`, b.id);
      }, 25000);
    }
    authListeners.forEach((l) => l(session));
    return session;
  },
  async signOut() {
    session = null;
    me = null;
    bets = [];
    events = [];
    comments = {};
    watchers = {};
    follows = new Set();
    authListeners.forEach((l) => l(null));
  },
  async myProfile() {
    return me ? { ...me, is_admin: true, grip: gripOf('me'), on_global_board: onGlobal } : me;
  },
  async saveProfile(name, avatarUrl) {
    me = { ...ME, venmo: me?.venmo ?? null, name: name.trim(), avatar_url: avatarUrl };
    emit();
    return me;
  },
  async setVenmo(handle) {
    if (me) me = { ...me, venmo: handle ? handle.replace(/^@/, '') : null };
    emit();
  },
  async uploadAvatar(uri) {
    await wait(300);
    return uri; // local file uri stands in for the hosted photo
  },
  async listBets() {
    return bets.filter(isParty).map(safe).sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  },
  async listEvents(betId) {
    return events.filter((e) => e.bet_id === betId);
  },
  async profiles(ids) {
    return [...EVERYONE, ...(me ? [me] : [])].filter((p) => ids.includes(p.id))
      .map(({ id, name, avatar_url, venmo }) => ({ id, name, avatar_url, venmo }));
  },
  async matchContacts(keys): Promise<Match[]> {
    return FRIENDS.filter((f) => keys.includes(f.phone)).map((f) => ({ ...f, i_follow: follows.has(`me>${f.id}`) }));
  },
  subscribe(cb) {
    listeners.add(cb);
    return () => listeners.delete(cb);
  },
  async createBet(n: NewBet) {
    await wait(350);
    const friend = EVERYONE.find((f) => (n.takerId ? f.id === n.takerId : f.phone === n.takerPhone));
    const b = base({ maker_id: 'me', maker_phone: ME.phone, taker_phone: friend?.phone ?? n.takerPhone, taker_id: friend?.id ?? null,
      taker_name: n.takerName, terms: n.terms, maker_call: n.makerCall, taker_call: n.takerCall, stakes: n.stakes,
      taker_stakes: n.takerStakes && n.takerStakes !== n.stakes ? n.takerStakes : null,
      stakes_kind: n.stakesKind, settle_by: n.settleBy, settle_label: n.settleLabel, odds_line: n.oddsLine ?? null, spread: n.spread ?? null, settle_at: n.settleAt ?? null, visibility: n.visibility, group_id: n.visibility === 'group' ? n.groupId ?? null : null,
      taker_phone_entered: !n.takerId || !!n.takerPhone });
    bets.push(b);
    log(b.id, 'me', 'offered');
    emit();
    if (friend) later(() => {
      if (b.status !== 'offered') return;
      log(b.id, friend.id, 'shook');
      patch(b, { status: 'live', accepted_at: new Date().toISOString() });
      localPush(`${first(friend)} shook on it. It’s on.`, `“${b.terms}”`, b.id);
    }, 4000);
    return safe(b);
  },
  async respond(id, accept) {
    await wait(300);
    const b = find(id);
    if (b.status !== 'offered') throw new Error('This bet was already answered');
    log(id, 'me', accept ? 'shook' : 'declined');
    return patch(b, { status: accept ? 'live' : 'declined', taker_id: 'me', accepted_at: accept ? new Date().toISOString() : null });
  },
  async withdraw(id) {
    const b = find(id);
    log(id, 'me', 'withdrawn');
    return patch(b, { status: 'withdrawn' });
  },
  async callScore(id, a, b) {
    const bet = find(id);
    if (!bet.spread) throw new Error('This bet doesn’t have a spread');
    const res = await demoApi.callResult(id, spreadOutcome(bet.spread, a, b));
    return patch(find(id), { spread: { ...bet.spread, final: [a, b] } }) ?? res;
  },
  async callResult(id, outcome) {
    await wait(300);
    const b = find(id);
    log(id, 'me', 'called', outcome);
    const r = patch(b, { status: 'called', outcome, called_by: 'me', called_at: new Date().toISOString() });
    const f = friendFor(b);
    if (f) later(() => {
      if (b.status !== 'called') return;
      log(id, f.id, 'confirmed', outcome);
      patch(b, { status: outcome === 'push' ? 'push' : 'owed', settled_at: new Date().toISOString() });
      const iWon = (outcome === 'maker') === (b.maker_id === 'me');
      localPush(outcome === 'push' ? `${first(f)} confirmed: it’s a push` : iWon ? `Confirmed: you won. ${first(f)} owes you ${owedOf(b)}` : `Confirmed: you owe ${first(f)} ${owedOf(b)}`, `“${b.terms}”`, id);
    });
    return r;
  },
  async confirmResult(id, agree) {
    await wait(300);
    const b = find(id);
    if (b.called_by === 'me') throw new Error('The other side has to confirm your call');
    log(id, 'me', agree ? 'confirmed' : 'disputed', b.outcome);
    return patch(b, agree ? { status: b.outcome === 'push' ? 'push' : 'owed', settled_at: new Date().toISOString() } : { status: 'disputed' });
  },
  async markPaid(id) {
    await wait(300);
    const b = find(id);
    const iWon = (b.outcome === 'maker') === (b.maker_id === 'me');
    if (iWon) {
      log(id, 'me', 'received');
      return patch(b, { status: 'paid', paid_at: new Date().toISOString() });
    }
    log(id, 'me', 'paid');
    const r = patch(b, { status: 'paying' });
    const f = friendFor(b);
    if (f) later(() => {
      if (b.status !== 'paying') return;
      log(id, f.id, 'received');
      patch(b, { status: 'paid', paid_at: new Date().toISOString() });
      localPush(`${first(f)} confirmed your payment`, `You’re square on “${b.terms}”.`, id);
    });
    return r;
  },
  async logNudge(id) {
    log(id, 'me', 'nudged');
    emit();
  },
  async setVisibility(id, v) {
    const b = find(id);
    if (v === 'public' && !(b.maker_id === 'me' && b.status === 'offered')) throw new Error('Only the person who made the bet can make it public, before it’s answered');
    return patch(b, { visibility: v });
  },

  async feed() {
    const mine = (id: string | null) => !!id && (id === 'me' || follows.has(`me>${id}`));
    return bets
      .filter((b) => b.visibility === 'public' && ACCEPTED.includes(b.status) && (mine(b.maker_id) || mine(b.taker_id)))
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
      .map(card);
  },
  async betView(id): Promise<BetDetail | null> {
    const b = bets.find((x) => x.id === id);
    if (!b || !canView(b)) return null;
    const thread = (comments[id] ?? []).filter((c) => !blocked.has(c.author.id) && !hidden.has(c.id));
    return { ...card(b), thread, watcher_people: [...(watchers[id] ?? [])].map((w) => lite(w)!).filter(Boolean) };
  },
  async userProfile(id): Promise<UserProfile | null> {
    const p = lite(id);
    if (!p) return null;
    if (blocked.has(id)) {
      return { person: p, i_blocked: true, followers: 0, following: 0, i_follow: false, follows_me: false, wins: 0, losses: 0, bets: [] };
    }
    const involved = bets.filter((b) => b.maker_id === id || b.taker_id === id);
    const won = (b: Bet) => (b.outcome === 'maker') === (b.maker_id === id);
    const decided = involved.filter((b) => ['owed', 'paying', 'paid'].includes(b.status));
    return {
      person: p,
      followers: [...follows].filter((f) => f.endsWith(`>${id}`)).length,
      following: [...follows].filter((f) => f.startsWith(`${id}>`)).length,
      i_follow: follows.has(`me>${id}`),
      follows_me: follows.has(`${id}>me`),
      grip: gripOf(id),
      wins: decided.filter(won).length,
      losses: decided.filter((b) => !won(b)).length,
      bets: involved.filter((b) => canView(b) && ACCEPTED.includes(b.status)).sort((a, b) => b.updated_at.localeCompare(a.updated_at)).map(card),
    };
  },
  async grips(ids) {
    return Object.fromEntries(ids.filter((id) => !blocked.has(id)).map((id) => [id, gripOf(id)]));
  },
  async searchPeople(q) {
    const s = q.trim().toLowerCase();
    if (s.length < 2) return [];
    return EVERYONE.filter((p) => p.name.toLowerCase().includes(s) && !blocked.has(p.id)).map((p) => ({ ...lite(p.id)!, i_follow: follows.has(`me>${p.id}`) }));
  },
  async myReferrals() {
    return 2;
  },
  // Mirrors the server's leaderboard(): you + people you follow, aggregates only, 5-wins-per-opponent cap (biggest first).
  async setGlobalBoard(on) {
    onGlobal = on;
  },
  async leaderboard(window, groupId, scope): Promise<LeaderRow[]> {
    const since = window === 'all' ? 0 : Date.now() - 30 * 864e5;
    const g = groupOf(groupId);
    const settledCount = (id: string) => bets.filter((b) => ['owed', 'paying', 'paid'].includes(b.status) && (b.outcome === 'maker' || b.outcome === 'taker') && b.taker_id && (b.maker_id === id || b.taker_id === id)).length;
    const pool = g ? [...g.members]
      : scope === 'global' ? ['me', ...EVERYONE.map((p) => p.id)].filter((id) => (id !== 'me' || onGlobal) && !blocked.has(id) && settledCount(id) >= 3)
      : ['me', ...[...follows].filter((f) => f.startsWith('me>')).map((f) => f.slice(3))];
    const decided = bets
      .filter((b) => ['owed', 'paying', 'paid'].includes(b.status) && (b.outcome === 'maker' || b.outcome === 'taker') && b.taker_id)
      .filter((b) => !g || (g.members.has(b.maker_id) && g.members.has(b.taker_id!)))
      .map((b) => ({
        b,
        winner: (b.outcome === 'maker' ? b.maker_id : b.taker_id)!,
        loser: (b.outcome === 'maker' ? b.taker_id : b.maker_id)!,
        cash: cashAmount(owedOf(b)),
        at: new Date(b.settled_at ?? b.updated_at).getTime(),
      }));
    const recent = decided.filter((d) => d.at >= since);
    const counted = new Set<string>();
    const byPair = new Map<string, typeof recent>();
    recent.forEach((d) => byPair.set(`${d.winner}>${d.loser}`, [...(byPair.get(`${d.winner}>${d.loser}`) ?? []), d]));
    byPair.forEach((list) => list.sort((x, y) => (y.cash ?? 0) - (x.cash ?? 0) || y.at - x.at).slice(0, 5).forEach((d) => counted.add(d.b.id)));
    return pool.map((id) => {
      const p = lite(id)!;
      const won = recent.filter((d) => d.winner === id && counted.has(d.b.id));
      const lost = recent.filter((d) => d.loser === id);
      const paid = lost.filter((d) => d.b.status === 'paid');
      const mine = decided.filter((d) => d.winner === id || d.loser === id).sort((x, y) => y.at - x.at);
      const firstLoss = mine.findIndex((d) => d.winner !== id);
      return {
        id, name: id === 'me' ? me?.name ?? 'You' : p.name, avatar_url: p.avatar_url, me: id === 'me',
        wins: won.length, losses: lost.length,
        cash_won: won.reduce((s, d) => s + (d.cash ?? 0), 0), cash_lost: lost.reduce((s, d) => s + (d.cash ?? 0), 0),
        cash_bets: [...won, ...lost].filter((d) => d.cash !== null).length,
        debts: lost.length, paid: paid.length,
        avg_days: paid.length ? Math.round((paid.reduce((s, d) => s + (new Date(d.b.paid_at!).getTime() - d.at), 0) / paid.length / 864e5) * 10) / 10 : null,
        still_owes: decided.filter((d) => d.loser === id && (d.b.status === 'owed' || d.b.status === 'paying')).length,
        made: bets.filter((b) => b.maker_id === id && new Date(b.created_at).getTime() >= since).length,
        accepted: bets.filter((b) => b.taker_id === id && b.accepted_at && new Date(b.accepted_at).getTime() >= since).length,
        streak: firstLoss === -1 ? mine.length : firstLoss,
      };
    });
  },
  async myFollows() {
    return [...follows].filter((f) => f.startsWith('me>')).map((f) => f.slice(3));
  },
  async setFollow(id, on) {
    if (on) follows.add(`me>${id}`);
    else follows.delete(`me>${id}`);
    emit();
  },
  async followMany(ids) {
    let n = 0;
    ids.forEach((id) => { if (!follows.has(`me>${id}`)) { follows.add(`me>${id}`); n++; } });
    emit();
    return n;
  },
  async setWatch(id, on) {
    const s = (watchers[id] ??= new Set());
    if (on) s.add('me');
    else s.delete('me');
    emit();
  },
  async addComment(id, body) {
    say(id, 'me', body.trim(), new Date().toISOString());
    emit();
    const b = bets.find((x) => x.id === id);
    const f = b && friendFor(b);
    if (b && f && isParty(b)) later(() => {
      const comebacks = ['We’ll see about that', 'Screenshot this', 'Bold words', 'Start saving up'];
      say(id, f.id, comebacks[Math.floor(Math.random() * comebacks.length)], new Date().toISOString());
      emit();
      localPush(`${first(f)} on “${b.terms}”`, 'Replied to your trash talk', id);
    }, 3500);
  },

  async myGroups(): Promise<GroupSummary[]> {
    return groups.filter((g) => g.members.has('me')).map((g) => {
      const inIt = bets.filter((b) => b.group_id === g.id);
      const summary: GroupSummary = {
        id: g.id, name: g.name, role: g.owner === 'me' ? 'owner' : 'member', muted: g.muted, member_count: g.members.size,
        members: [...g.members].slice(0, 6).map((id) => lite(id)!).filter(Boolean),
        open_count: inIt.filter((b) => isUpForGrabs(b) && b.maker_id !== 'me' && !iTook(b) && !blocked.has(b.maker_id)).length
          + (FEATURES.pools ? pools.filter((p) => p.group_id === g.id && poolOpen(p) && !p.picks.has('me')).length : 0),
        last_at: [g.created_at, ...inIt.map((b) => b.updated_at)].sort().slice(-1)[0],
      };
      return summary;
    }).sort((a, b) => Number(b.open_count > 0) - Number(a.open_count > 0) || b.last_at.localeCompare(a.last_at));
  },
  async groupView(id): Promise<GroupDetail | null> {
    const g = groupOf(id);
    if (!g || !g.members.has('me')) return null;
    const inIt = bets.filter((b) => b.group_id === g.id && !blocked.has(b.maker_id));
    const role = (m: string): 'owner' | 'member' => (m === g.owner ? 'owner' : 'member');
    return {
      id: g.id, name: g.name, role: role('me'), muted: g.muted, created_at: g.created_at,
      members: [...g.members].filter((m) => !blocked.has(m)).map((m) => ({ ...lite(m)!, role: role(m), grip: gripOf(m) }))
        .sort((a, b) => Number(b.role === 'owner') - Number(a.role === 'owner')),
      invited: [...g.invited],
      season_no: g.season_no, season_length: g.season_length, join_code: g.join_code,
      champion: g.past.length ? lite(g.past[g.past.length - 1].champion) : null,
      open: inIt.filter(isUpForGrabs).sort((a, b) => (a.open_until ?? '').localeCompare(b.open_until ?? '')).map(card),
      bets: inIt.filter((b) => ACCEPTED.includes(b.status) && canView(b)).sort((a, b) => b.updated_at.localeCompare(a.updated_at)).map(card),
    };
  },
  async createGroup(name, people: GroupInvite[]) {
    const g: Group = { id: 'g_' + uid(), name: name.trim(), owner: 'me', members: new Set(['me']), muted: false, invited: [], created_at: new Date().toISOString(), ...newGroupBits() };
    groups.push(g);
    await demoApi.addToGroup(g.id, people);
    return g.id;
  },
  async addToGroup(id, people: GroupInvite[]) {
    const g = groupOf(id);
    if (!g) throw new Error('Group not found');
    for (const p of people) {
      const onApp = p.id ?? EVERYONE.find((e) => e.phone === p.phone)?.id;
      if (onApp) { if (!blocked.has(onApp)) g.members.add(onApp); }
      else if (!g.invited.includes(p.name)) g.invited.push(p.name);
    }
    emit();
  },
  async leaveGroup(id) {
    const g = groupOf(id);
    if (!g) return;
    bets.forEach((b) => { if (b.group_id === id && b.maker_id === 'me' && isUpForGrabs(b)) b.status = 'withdrawn'; });
    g.members.delete('me');
    if (g.owner === 'me') g.owner = [...g.members][0] ?? '';
    if (!g.members.size) groups = groups.filter((x) => x !== g);
    emit();
  },
  async removeFromGroup(id, userId) {
    const g = groupOf(id);
    if (!g || g.owner !== 'me') throw new Error('Only the group’s owner can remove people');
    g.members.delete(userId);
    emit();
  },
  async renameGroup(id, name) {
    const g = groupOf(id);
    if (!g || g.owner !== 'me') throw new Error('Only the group’s owner can rename it');
    g.name = name.trim();
    emit();
  },
  async deleteGroup(id) {
    const g = groupOf(id);
    if (!g || g.owner !== 'me') throw new Error('Only the group’s owner can delete it');
    bets.forEach((b) => {
      if (b.group_id !== id) return;
      if (isUpForGrabs(b)) b.status = 'withdrawn';
      else if (b.visibility === 'group') b.visibility = 'private';
    });
    groups = groups.filter((x) => x !== g);
    emit();
  },
  async muteGroup(id, muted) {
    const g = groupOf(id);
    if (g) g.muted = muted;
    emit();
  },
  async openBets() {
    return bets.filter((b) => isUpForGrabs(b) && b.maker_id !== 'me' && !iTook(b) && inGroup(b.group_id) && !blocked.has(b.maker_id))
      .sort((a, b) => (a.open_until ?? '').localeCompare(b.open_until ?? '')).map(card);
  },
  async createOpenBet(n: NewOpenBet) {
    const g = groupOf(n.groupId);
    if (!g || !g.members.has('me')) throw new Error('Group not found');
    const b = base({
      maker_id: 'me', maker_phone: ME.phone, taker_phone: '', taker_name: 'Open bet', taker_phone_entered: false,
      terms: n.terms.trim(), maker_call: n.makerCall.trim(), taker_call: n.takerCall.trim(), stakes: n.stakes.trim(),
      taker_stakes: n.takerStakes?.trim() || null, stakes_kind: n.stakesKind, settle_by: n.settleBy, settle_label: n.settleLabel,
      odds_line: n.oddsLine ?? null, spread: n.spread ?? null, settle_at: n.settleAt ?? null, visibility: 'group', group_id: g.id, open: true, open_until: new Date(Date.now() + 864e5).toISOString(),
      max_takers: n.maxTakers ?? 1,
    });
    bets.push(b);
    log(b.id, 'me', 'offered');
    emit();
    // Someone in the group jumps on it a few seconds later.
    const taker = EVERYONE.find((p) => g.members.has(p.id) && !blocked.has(p.id));
    if (taker) later(() => {
      if (!isUpForGrabs(b)) return;
      Object.assign(b, { taker_id: taker.id, taker_phone: taker.phone, taker_name: taker.name, status: 'live', accepted_at: new Date().toISOString(), updated_at: new Date().toISOString() });
      log(b.id, taker.id, 'shook');
      emit();
      localPush(`${first(taker)} took your bet`, `“${b.terms}”. It’s on.`, b.id);
    }, 6000);
    return safe(b);
  },
  async takeOpenBet(id) {
    const b = bets.find((x) => x.id === id);
    if (!b || !b.open || !inGroup(b.group_id)) throw new Error('Bet not found');
    if (b.maker_id === 'me') throw new Error('You can’t take your own bet');
    if (iTook(b)) throw new Error('You already took this one');
    if (b.taker_id && (b.max_takers ?? 1) === 1) throw new Error(`${first(profileOf(b.taker_id)!)} got there first`);
    if (!isUpForGrabs(b)) throw new Error('This one isn’t open anymore');
    const now = new Date().toISOString();
    if (takenCount(b) + 1 < (b.max_takers ?? 1)) {
      // A spot among several: your own copy, live right away.
      const copy = { ...b, id: uid(), taker_id: 'me', taker_phone: ME.phone, taker_name: me?.name || 'You', status: 'live' as const,
        accepted_at: now, created_at: now, updated_at: now, open: false, open_until: null, parent_id: b.id, max_takers: 1, invite_code: uid() };
      bets.push(copy);
      log(copy.id, 'me', 'shook');
      b.updated_at = now;
      emit();
      return safe(copy);
    }
    Object.assign(b, { taker_id: 'me', taker_phone: ME.phone, taker_name: me?.name || 'You', status: 'live', accepted_at: now });
    log(b.id, 'me', 'shook');
    return patch(b, {});
  },

  async createPool(n: NewPool) {
    const g = groupOf(n.groupId);
    if (!g || !g.members.has('me')) throw new Error('Group not found');
    const labels = n.kind === 'overunder' ? [`Over ${n.line}`, `Under ${n.line}`] : n.options.map((o) => o.trim()).filter(Boolean);
    if (labels.length < 2 || labels.length > 6) throw new Error('Give it 2 to 6 choices');
    const p: DemoPool = {
      id: 'p_' + uid(), group_id: g.id, creator: 'me', kind: n.kind, question: n.question.trim(), line: n.kind === 'overunder' ? n.line : null,
      stake: n.stake.trim(), stakes_kind: n.stakesKind, lock_at: n.lockAt, status: 'open', winning_idx: null, called_at: null, settled_at: null,
      created_at: new Date().toISOString(), labels, picks: new Map(), debts: [],
    };
    pools.push(p);
    emit();
    // The group starts picking.
    later(() => {
      [...g.members].filter((m) => m !== 'me').forEach((m, i) => p.picks.set(m, i % labels.length));
      emit();
    }, 3000);
    return p.id;
  },
  async pick(id, idx) {
    const p = poolOf(id);
    if (!p || !inGroup(p.group_id)) throw new Error('Pool not found');
    if (!poolOpen(p)) throw new Error('Picks are closed');
    p.picks.set('me', idx);
    emit();
  },
  async lockPool(id) {
    const p = poolOf(id);
    if (!p || p.creator !== 'me' || p.status !== 'open') throw new Error('Only the person who started it can lock picks');
    p.status = 'locked';
    emit();
  },
  async callPool(id, idx) {
    const p = poolOf(id);
    if (!p || p.creator !== 'me') throw new Error('Only the person who started it can call it');
    if (poolOpen(p)) throw new Error('Lock picks before you call it');
    Object.assign(p, { status: 'called', winning_idx: idx, called_at: new Date().toISOString() });
    emit();
    // Demo: nobody disputes, so it settles shortly instead of after 24 hours.
    later(() => { settlePool(p); emit(); }, 8000);
  },
  async disputePool(id) {
    const p = poolOf(id);
    if (!p || p.status !== 'called' || !p.picks.has('me')) throw new Error('It’s too late to dispute this one');
    p.status = 'disputed';
    emit();
  },
  async poolView(id): Promise<PoolDetail | null> {
    const p = poolOf(id);
    if (!p || !inGroup(p.group_id)) return null;
    return {
      ...poolCard(p),
      pickers: [...p.picks].filter(([u]) => !blocked.has(u)).map(([u, idx]) => ({ ...lite(u)!, idx })),
      debts: p.debts.map((d) => ({ ...d, from: lite(d.from), to: lite(d.to), to_venmo: d.from === 'me' ? profileOf(d.to)?.venmo ?? null : null })),
      i_created: p.creator === 'me',
      can_dispute: p.status === 'called' && p.picks.has('me') && p.creator !== 'me',
      dispute_until: p.status === 'called' && p.called_at ? new Date(new Date(p.called_at).getTime() + 864e5).toISOString() : null,
    };
  },
  async groupPools(id) {
    return pools.filter((p) => p.group_id === id && inGroup(id))
      .sort((a, b) => Number(['settled', 'void'].includes(a.status)) - Number(['settled', 'void'].includes(b.status)) || b.created_at.localeCompare(a.created_at))
      .map(poolCard);
  },
  async myOpenPools() {
    return pools.filter((p) => inGroup(p.group_id) && poolOpen(p) && !p.picks.has('me') && !blocked.has(p.creator)).map(poolCard);
  },
  async markPoolPaid(id) {
    const d = pools.flatMap((p) => p.debts).find((x) => x.id === id && x.from === 'me');
    if (!d) throw new Error('Nothing to pay here');
    d.paid_at = new Date().toISOString();
    emit();
    later(() => { d.confirmed_at = new Date().toISOString(); emit(); }, 4000);
  },
  async confirmPoolPaid(id) {
    const d = pools.flatMap((p) => p.debts).find((x) => x.id === id && x.paid_at && (x.to === 'me' || x.to === null));
    if (!d) throw new Error('Nothing to confirm');
    d.confirmed_at = new Date().toISOString();
    emit();
  },
  async groupBalances(id): Promise<Balance[]> {
    const net = new Map<string, { cash: number; things: number }>();
    const add = (who: string | null, cash: number | null) => {
      if (!who) return;
      const cur = net.get(who) ?? { cash: 0, things: 0 };
      if (cash === null) cur.things += 1; else cur.cash += cash;
      net.set(who, cur);
    };
    bets.filter((b) => b.group_id === id && ['owed', 'paying'].includes(b.status) && (b.maker_id === 'me' || b.taker_id === 'me') && (b.outcome === 'maker' || b.outcome === 'taker'))
      .forEach((b) => {
        const iWon = (b.outcome === 'maker') === (b.maker_id === 'me');
        const amt = cashAmount(owedOf(b));
        add(b.maker_id === 'me' ? b.taker_id : b.maker_id, amt === null ? null : iWon ? amt : -amt);
      });
    pools.filter((p) => p.group_id === id).flatMap((p) => p.debts)
      .filter((d) => !d.confirmed_at && d.to && (d.from === 'me' || d.to === 'me'))
      .forEach((d) => add(d.from === 'me' ? d.to : d.from, d.amount === null ? null : d.to === 'me' ? d.amount : -d.amount));
    return [...net].filter(([, v]) => v.cash !== 0 || v.things > 0).map(([who, v]) => ({
      person: lite(who)!, net: Math.round(v.cash * 100) / 100, things: v.things, venmo: v.cash < 0 ? profileOf(who)?.venmo ?? null : null,
    })).sort((a, b) => Math.abs(b.net) - Math.abs(a.net));
  },

  async groupChat(id) {
    if (!inGroup(id)) return [];
    return (chats[id] ?? []).filter((m) => !blocked.has(m.author) && !hiddenMessages.has(m.id))
      .map((m) => ({ id: m.id, body: m.body, created_at: m.created_at, author: lite(m.author) }));
  },
  async postGroupMessage(id, body) {
    if (!inGroup(id)) throw new Error('Group not found');
    (chats[id] ??= []).push({ id: messageId++, author: 'me', body: body.trim(), created_at: new Date().toISOString() });
    emit();
    const g = groupOf(id);
    const replier = EVERYONE.find((p) => g?.members.has(p.id) && !blocked.has(p.id));
    if (replier) later(() => {
      const lines = ['Big talk', 'Put money on it then', 'Screenshot this', 'We’ll see Saturday'];
      (chats[id] ??= []).push({ id: messageId++, author: replier.id, body: lines[Math.floor(Math.random() * lines.length)], created_at: new Date().toISOString() });
      emit();
    }, 3500);
  },
  async deleteGroupMessage(mid) {
    for (const [gid, list] of Object.entries(chats)) {
      const m = list.find((x) => x.id === mid);
      if (m && (m.author === 'me' || groupOf(gid)?.owner === 'me')) { chats[gid] = list.filter((x) => x !== m); emit(); return; }
    }
    throw new Error('You can’t delete that');
  },
  async groupSeason(id): Promise<Season | null> {
    const g = groupOf(id);
    if (!g || !g.members.has('me')) return null;
    const since = new Date(g.season_start).getTime();
    const wins = new Map<string, { wins: number; cash: number }>();
    bets.filter((b) => ['owed', 'paying', 'paid'].includes(b.status) && (b.outcome === 'maker' || b.outcome === 'taker') && b.taker_id
      && g.members.has(b.maker_id) && g.members.has(b.taker_id) && new Date(b.settled_at ?? 0).getTime() >= since)
      .forEach((b) => {
        const w = (b.outcome === 'maker' ? b.maker_id : b.taker_id)!;
        const cur = wins.get(w) ?? { wins: 0, cash: 0 };
        cur.wins += 1; cur.cash += cashAmount(owedOf(b)) ?? 0;
        wins.set(w, cur);
      });
    const ends = g.season_length === 'manual' ? null
      : new Date(since + (g.season_length === 'quarter' ? 91 : 30) * 864e5).toISOString();
    return {
      season_no: g.season_no, length: g.season_length, started_at: g.season_start, ends_at: ends,
      standings: [...wins].filter(([u]) => !blocked.has(u)).map(([u, v]) => ({ ...lite(u)!, ...v })).sort((a, b) => b.wins - a.wins || b.cash - a.cash),
      past: [...g.past].reverse().map((s) => ({ ...s, champion: lite(s.champion) })),
    };
  },
  async endSeason(id) {
    const g = groupOf(id);
    if (!g || g.owner !== 'me') throw new Error('Only the group’s owner can end the season');
    const s = await demoApi.groupSeason(id);
    const top = s?.standings[0];
    g.past.push({ season_no: g.season_no, started_at: g.season_start, ended_at: new Date().toISOString(), champion: top?.id ?? null, wins: top?.wins ?? 0, cash_won: top?.cash ?? 0 });
    g.season_no += 1;
    g.season_start = new Date().toISOString();
    emit();
  },
  async setSeasonLength(id, length) {
    const g = groupOf(id);
    if (!g || g.owner !== 'me') throw new Error('Only the group’s owner can change seasons');
    g.season_length = length;
    emit();
  },
  async crowns(userId) {
    return groups.filter((g) => g.members.has('me') || userId === 'me')
      .flatMap((g) => g.past.filter((s) => s.champion === userId).map((s) => ({ group_name: g.name, season_no: s.season_no, ended_at: s.ended_at })));
  },
  async resetJoinCode(id) {
    const g = groupOf(id);
    if (!g || g.owner !== 'me') throw new Error('Only the group’s owner can reset the link');
    g.join_code = uid().slice(0, 6).toUpperCase();
    emit();
    return g.join_code;
  },
  async joinGroup(code) {
    const g = groups.find((x) => x.join_code === code.trim().toUpperCase());
    if (!g) throw new Error('That code doesn’t match a group');
    g.members.add('me');
    emit();
    return g.id;
  },

  async report(kind, target) {
    if (kind === 'comment') hidden.add(Number(target));
    if (kind === 'message') hiddenMessages.add(Number(target));
    const msg = kind === 'message' ? Object.values(chats).flat().find((m) => m.id === Number(target)) : null;
    const cmt = kind === 'comment' ? Object.values(comments).flat().find((c) => c.id === Number(target)) : null;
    const bet = kind === 'bet' ? bets.find((b) => b.id === target) : null;
    reports.push({
      id: reportId++, kind, target, reason: null, created_at: new Date().toISOString(),
      snapshot: msg ? { body: msg.body } : cmt ? { body: cmt.body } : bet ? { terms: bet.terms } : { name: profileOf(target)?.name },
      reporter: lite('me'), subject: msg ? lite(msg.author) : cmt ? cmt.author : bet ? lite(bet.maker_id) : lite(target), still_there: true,
    });
    emit();
  },
  async myGroupInvites(): Promise<GroupInviteIn[]> {
    return pendingInvites.filter((i) => !blocked.has(i.invited_by)).map((i) => {
      const g = groupOf(i.group_id)!;
      return { group_id: g.id, name: g.name, invited_by: lite(i.invited_by), members: g.members.size };
    });
  },
  async respondGroupInvite(id, join) {
    const inv = pendingInvites.find((i) => i.group_id === id);
    if (!inv) throw new Error('That invite isn’t open anymore');
    pendingInvites = pendingInvites.filter((i) => i !== inv);
    if (join) groupOf(id)?.members.add('me');
    emit();
  },
  async adminReports() {
    return reports.filter((r) => r.still_there);
  },
  async adminAct(id, action) {
    const r = reports.find((x) => x.id === id);
    if (!r) throw new Error('Report not found');
    if (action !== 'dismiss') {
      if (r.kind === 'message') for (const k of Object.keys(chats)) chats[k] = chats[k].filter((m) => m.id !== Number(r.target));
      if (r.kind === 'comment') for (const k of Object.keys(comments)) comments[k] = comments[k].filter((c) => c.id !== Number(r.target));
    }
    if (action === 'ban' && r.subject) blocked.add(r.subject.id);
    reports.filter((x) => x.kind === r.kind && x.target === r.target).forEach((x) => (x.still_there = false));
    emit();
  },
  async block(id) {
    blocked.add(id);
    follows.delete(`me>${id}`);
    follows.delete(`${id}>me`);
    bets.forEach((b) => { if (b.status === 'offered' && b.maker_id === id && b.taker_id === 'me') b.status = 'declined'; });
    emit();
  },
  async unblock(id) {
    blocked.delete(id);
    emit();
  },
  async myBlocks() {
    return [...blocked].map((id) => lite(id)!).filter(Boolean);
  },
  async deleteAccount() {
    blocked.clear();
    hidden.clear();
    await this.signOut();
  },

  async registerPushToken() {},
  async unregisterPushToken() {},
};
