export type BetStatus =
  | 'offered' // waiting on the taker to shake
  | 'live' // both shook
  | 'declined'
  | 'withdrawn'
  | 'called' // one side called the result, other side must confirm
  | 'disputed'
  | 'owed' // result confirmed, loser owes
  | 'paying' // loser says they paid, winner must confirm
  | 'paid'
  | 'push';

export type Outcome = 'maker' | 'taker' | 'push';
export type StakesKind = 'drinks' | 'meal' | 'cash' | 'dare' | 'other';
export type Visibility = 'public' | 'private' | 'group';

export type Bet = {
  id: string;
  maker_id: string;
  taker_id: string | null;
  /** The other side's number, only when you made the bet and picked them from your own contacts. */
  their_phone: string | null;
  taker_name: string;
  terms: string;
  maker_call: string;
  taker_call: string;
  stakes: string; // what the maker owes if the maker loses
  taker_stakes: string | null; // what the taker owes if the taker loses; null = even
  stakes_kind: StakesKind;
  settle_by: string | null; // YYYY-MM-DD; drives reminders, may be null
  settle_label: string | null; // how people said it: "this fall", "after the Super Bowl"
  odds_line?: string | null; // odds the maker set with Create odds, maker's side ("+250"); null = none set
  spread?: Spread | null; // a sports spread bet; the result comes from the final score
  settle_at?: string | null; // exact time picked with "choose the date"
  status: BetStatus;
  outcome: Outcome | null;
  visibility: Visibility;
  /** The group it's in: only that group can see it (visibility 'group'). */
  group_id?: string | null;
  group_name?: string | null;
  /** Thrown out to a group: first member to shake takes it. Stays true after it's taken or closes. */
  open?: boolean;
  open_until?: string | null;
  /** How many people can take an open bet; each extra taker gets their own copy (parent_id points back). */
  max_takers?: number;
  taken_count?: number;
  parent_id?: string | null;
  invite_code: string;
  called_by: string | null;
  accepted_at: string | null;
  called_at: string | null;
  settled_at: string | null;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
};

/** `phone` is only ever present on your own profile. */
export type Profile = { id: string; phone?: string; name: string; avatar_url?: string | null; venmo?: string | null; is_admin?: boolean; grip?: Grip; on_global_board?: boolean };

/** Whether someone pays what they lose. Counts only, never amounts. */
export type GripTier = 'firm' | 'solid' | 'loose' | 'dead' | 'new';
export type Grip = { tier: GripTier; paid: number; debts: number; owes: number; days: number | null };

export type BetEvent = {
  id: number;
  bet_id: string;
  actor_id: string | null;
  kind: 'offered' | 'shook' | 'declined' | 'withdrawn' | 'called' | 'confirmed' | 'disputed' | 'paid' | 'received' | 'nudged';
  outcome: Outcome | null;
  created_at: string;
};

export type NewBet = {
  takerPhone: string; // empty when betting an app user found by profile
  takerId?: string;
  takerName: string;
  terms: string;
  makerCall: string;
  takerCall: string;
  stakes: string; // what I (the maker) owe if I lose
  takerStakes: string | null; // what they owe if they lose; null = even
  stakesKind: StakesKind;
  settleBy: string | null;
  settleLabel: string | null;
  visibility: Visibility;
  oddsLine?: string | null; // set only when the maker used Create odds
  spread?: Spread | null; // set only for a spread bet
  settleAt?: string | null; // an exact time we'll know (ISO); both get pinged when it passes
  groupId?: string | null; // with visibility 'group': only this group can watch it
};

/** Someone in your address book. */
export type Person = {
  phone: string; // E.164 digits, no "+"
  name: string; // their contact name, else their profile name
  onApp: boolean;
  profileId?: string;
  image?: string | null; // their profile photo, else the contact photo
  following?: boolean;
};

/* ---------- social (phone-free) ---------- */
export type PersonLite = { id: string; name: string; avatar_url: string | null; i_follow?: boolean };

export type Card = {
  id: string;
  terms: string;
  maker_call: string;
  taker_call: string;
  stakes: string;
  taker_stakes: string | null;
  status: BetStatus;
  outcome: Outcome | null;
  visibility: Visibility;
  settle_by: string | null;
  settle_label: string | null;
  odds_line?: string | null;
  spread?: Spread | null;
  group_id?: string | null;
  group_name?: string | null;
  open?: boolean;
  open_until?: string | null;
  max_takers?: number;
  taken_count?: number;
  i_took?: boolean;
  parent_id?: string | null;
  accepted_at: string | null;
  settled_at: string | null;
  created_at: string;
  updated_at: string;
  maker: PersonLite;
  taker: PersonLite | null;
  watchers: number;
  comments: number;
  i_watch: boolean;
};

/* ---------- groups ---------- */
export type GroupSummary = {
  id: string;
  name: string;
  role: 'owner' | 'member';
  muted: boolean;
  member_count: number;
  members: PersonLite[]; // first few, for the face pile
  open_count: number; // open bets in here you could take right now
  last_at: string;
};
export type GroupDetail = {
  id: string;
  name: string;
  role: 'owner' | 'member';
  muted: boolean;
  created_at: string;
  members: (PersonLite & { role: 'owner' | 'member'; grip?: Grip })[];
  invited: string[]; // names of people invited who aren't on the app yet
  open: Card[]; // still up for grabs
  bets: Card[]; // live and settled bets in the group
  season_no?: number;
  season_length?: SeasonLength;
  join_code?: string;
  champion?: PersonLite | null; // last season's champion
};
export type SeasonLength = 'month' | 'quarter' | 'manual';
export type GroupMessage = { id: number; body: string; created_at: string; author: PersonLite | null };
export type Season = {
  season_no: number;
  length: SeasonLength;
  started_at: string;
  ends_at: string | null; // null when the owner ends it by hand
  standings: (PersonLite & { wins: number; cash: number })[];
  past: { season_no: number; started_at: string; ended_at: string; champion: PersonLite | null; wins: number; cash_won: number }[];
};
export type Crown = { group_name: string; season_no: number; ended_at: string };
/** Someone invited you to a group: join or pass. */
export type GroupInviteIn = { group_id: string; name: string; invited_by: PersonLite | null; members: number };
/** An open report in the moderation inbox (admins only). */
export type ModReport = {
  id: number; kind: 'comment' | 'message' | 'bet' | 'user'; target: string; reason: string | null; created_at: string;
  snapshot: { body?: string; terms?: string; name?: string } | null;
  reporter: PersonLite | null; subject: PersonLite | null; still_there: boolean;
};
/** Someone being added to a group: an app user by id, or a contact by number (they join when they sign up). */
export type GroupInvite = { id?: string; phone?: string; name: string };
/** An open bet thrown out to a group. */
export type NewOpenBet = Omit<NewBet, 'takerPhone' | 'takerId' | 'takerName' | 'visibility'> & { groupId: string; maxTakers?: number };

/* ---------- pools: everyone in a group picks ---------- */
export type PoolKind = 'pickem' | 'overunder';
export type PoolStatus = 'open' | 'locked' | 'called' | 'disputed' | 'settled' | 'void';
export type Pool = {
  id: string;
  group_id: string;
  group_name: string | null;
  creator: PersonLite | null;
  kind: PoolKind;
  question: string;
  line: number | null;
  stake: string; // what each loser owes
  stakes_kind: StakesKind;
  lock_at: string | null; // picks close (null = when the creator locks)
  status: PoolStatus;
  winning_idx: number | null;
  called_at: string | null;
  settled_at: string | null;
  created_at: string;
  options: { idx: number; label: string; count: number }[];
  picks: number;
  my_pick: number | null;
};
export type PoolDebt = {
  id: number;
  from: PersonLite | null;
  to: PersonLite | null; // null: "the winners" (stake isn't money)
  amount: number | null;
  paid_at: string | null;
  confirmed_at: string | null;
  to_venmo: string | null;
};
export type PoolDetail = Pool & {
  pickers: (PersonLite & { idx: number })[];
  debts: PoolDebt[];
  i_created: boolean;
  can_dispute: boolean;
  dispute_until: string | null;
};
export type NewPool = {
  groupId: string; kind: PoolKind; question: string; options: string[]; line: number | null;
  stake: string; stakesKind: StakesKind; lockAt: string | null;
};
/** Settle up: what's still owed between you and one person in a group (positive = they owe you). */
export type Balance = { person: PersonLite; net: number; things: number; venmo: string | null };

export type Comment = { id: number; body: string; created_at: string; author: PersonLite };
export type BetDetail = Card & { thread: Comment[]; watcher_people: PersonLite[] };

export type UserProfile = {
  person: PersonLite;
  followers: number;
  following: number;
  i_follow: boolean;
  follows_me: boolean;
  /** You blocked them: the profile only shows enough to unblock. */
  i_blocked?: boolean;
  grip?: Grip;
  wins: number;
  losses: number;
  bets: Card[];
};

/** One person on the friends leaderboard (you + people you follow). Aggregates only. */
export type LeaderRow = {
  id: string;
  name: string;
  avatar_url: string | null;
  me: boolean;
  wins: number;
  losses: number;
  cash_won: number;
  cash_lost: number;
  cash_bets: number;
  debts: number;
  paid: number;
  avg_days: number | null;
  still_owes: number;
  made: number;
  accepted: number;
  streak: number;
};
export type BoardWindow = 'recent' | 'all';
export type BoardScope = 'friends' | 'global';

/** A number from YOUR address book that belongs to someone on the app. */
export type Match = Profile & { phone: string; i_follow: boolean };

/** A spread bet: `line` applies to team a (negative = a is favored). The maker backs `side`. `final` is a's score, b's score. */
export type Spread = { a: string; b: string; line: number; side: 'a' | 'b'; final?: [number, number] };
