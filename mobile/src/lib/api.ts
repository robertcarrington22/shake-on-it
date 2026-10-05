import { supabase } from './supabase';
import { demoApi } from './demo';
import type { Balance, Crown, GroupInviteIn, GroupMessage, ModReport, Season, SeasonLength, Bet, BetDetail, BetEvent, BoardScope, BoardWindow, Card, GroupDetail, GroupInvite, Grip, GroupSummary, LeaderRow, Match, NewBet, NewOpenBet, NewPool, Outcome, PersonLite, Pool, PoolDetail, Profile, UserProfile, Visibility } from './types';

export type Session = { userId: string; phone: string } | null;

export interface Api {
  demo: boolean;
  getSession(): Promise<Session>;
  onSession(cb: (s: Session) => void): () => void;
  sendCode(phoneKey: string): Promise<void>;
  verifyCode(phoneKey: string, code: string): Promise<Session>;
  signOut(): Promise<void>;

  myProfile(): Promise<Profile | null>;
  saveProfile(name: string, avatarUrl: string | null): Promise<Profile>;
  uploadAvatar(uri: string, mimeType?: string): Promise<string>;
  setVenmo(handle: string | null): Promise<void>;

  listBets(): Promise<Bet[]>;
  listEvents(betId: string): Promise<BetEvent[]>;
  profiles(ids: string[]): Promise<Profile[]>;
  matchContacts(phoneKeys: string[]): Promise<Match[]>;
  subscribe(onChange: () => void): () => void;

  createBet(b: NewBet): Promise<Bet>;
  respond(betId: string, accept: boolean): Promise<Bet>;
  withdraw(betId: string): Promise<Bet>;
  callResult(betId: string, outcome: Outcome): Promise<Bet>;
  /** Spread bets: call it from the final score; the server works out who covered. */
  callScore(betId: string, scoreA: number, scoreB: number): Promise<Bet>;
  confirmResult(betId: string, agree: boolean): Promise<Bet>;
  markPaid(betId: string): Promise<Bet>;
  logNudge(betId: string): Promise<void>;
  setVisibility(betId: string, v: Visibility): Promise<Bet>;

  // social
  feed(before?: string): Promise<Card[]>;
  betView(betId: string): Promise<BetDetail | null>;
  userProfile(userId: string): Promise<UserProfile | null>;
  grips(userIds: string[]): Promise<Record<string, Grip>>;
  searchPeople(q: string): Promise<PersonLite[]>;
  myFollows(): Promise<string[]>;
  myReferrals(): Promise<number>;
  leaderboard(window: BoardWindow, groupId?: string, scope?: BoardScope): Promise<LeaderRow[]>;
  /** Show or hide yourself on the global board. */
  setGlobalBoard(on: boolean): Promise<void>;
  setFollow(userId: string, on: boolean): Promise<void>;
  followMany(userIds: string[]): Promise<number>;
  setWatch(betId: string, on: boolean): Promise<void>;
  addComment(betId: string, body: string): Promise<void>;

  /* Groups */
  myGroups(): Promise<GroupSummary[]>;
  groupView(id: string): Promise<GroupDetail | null>;
  createGroup(name: string, people: GroupInvite[]): Promise<string>;
  addToGroup(id: string, people: GroupInvite[]): Promise<void>;
  leaveGroup(id: string): Promise<void>;
  removeFromGroup(id: string, userId: string): Promise<void>;
  renameGroup(id: string, name: string): Promise<void>;
  deleteGroup(id: string): Promise<void>;
  muteGroup(id: string, muted: boolean): Promise<void>;
  /** Open bets in your groups you could take right now. */
  openBets(): Promise<Card[]>;
  createOpenBet(b: NewOpenBet): Promise<Bet>;
  /** First to shake takes it; throws "X got there first" if someone beat you. */
  takeOpenBet(betId: string): Promise<Bet>;
  /** Pools: everyone in a group picks; the creator calls it; 24h to dispute; then losers pay winners. */
  createPool(p: NewPool): Promise<string>;
  pick(poolId: string, idx: number): Promise<void>;
  lockPool(poolId: string): Promise<void>;
  callPool(poolId: string, idx: number | null): Promise<void>;
  disputePool(poolId: string): Promise<void>;
  poolView(poolId: string): Promise<PoolDetail | null>;
  groupPools(groupId: string): Promise<Pool[]>;
  /** Pools in your groups still waiting on your pick. */
  myOpenPools(): Promise<Pool[]>;
  markPoolPaid(debtId: number): Promise<void>;
  confirmPoolPaid(debtId: number): Promise<void>;
  /** What's still owed between you and each person in a group. */
  groupBalances(groupId: string): Promise<Balance[]>;
  /* Group chat, seasons, invite codes */
  groupChat(groupId: string): Promise<GroupMessage[]>;
  postGroupMessage(groupId: string, body: string): Promise<void>;
  deleteGroupMessage(messageId: number): Promise<void>;
  groupSeason(groupId: string): Promise<Season | null>;
  endSeason(groupId: string): Promise<void>;
  setSeasonLength(groupId: string, length: SeasonLength): Promise<void>;
  /** Seasons this person won, in groups you share. */
  crowns(userId: string): Promise<Crown[]>;
  resetJoinCode(groupId: string): Promise<string>;
  /** Join a group with its code; returns the group id. */
  joinGroup(code: string): Promise<string>;
  /** Groups you've been invited to (you join or pass; nobody's added without saying yes). */
  myGroupInvites(): Promise<GroupInviteIn[]>;
  respondGroupInvite(groupId: string, join: boolean): Promise<void>;
  /** Moderation (admins only): open reports, and remove / ban / dismiss. */
  adminReports(): Promise<ModReport[]>;
  adminAct(reportId: number, action: 'remove' | 'ban' | 'dismiss'): Promise<void>;

  /** Safety: report a comment/person/bet (hides a reported comment for you), block/unblock someone. */
  report(kind: 'comment' | 'user' | 'bet' | 'message', target: string, reason?: string): Promise<void>;
  block(userId: string): Promise<void>;
  unblock(userId: string): Promise<void>;
  myBlocks(): Promise<PersonLite[]>;
  /** Permanently deletes your account: profile, photo, follows, comments, and the bets you made. */
  deleteAccount(): Promise<void>;

  registerPushToken(token: string, platform: 'ios' | 'android'): Promise<void>;
  unregisterPushToken(token: string): Promise<void>;
}

function fail(error: { message: string } | null) {
  if (error) throw new Error(friendly(error.message));
}

function friendly(msg: string) {
  if (/rate limit|only request this after/i.test(msg)) return 'Too many tries. Wait a minute and try again.';
  if (/expired|invalid/i.test(msg) && /otp|token/i.test(msg)) return 'That code didn’t work. Check it or send a new one.';
  if (/phone.*provider|sms.*provider|unsupported phone provider/i.test(msg)) return 'Texting isn’t set up yet on the server.';
  return msg;
}

const toSession = (u: { id: string; phone?: string } | null | undefined): Session =>
  u ? { userId: u.id, phone: (u.phone ?? '').replace(/\D/g, '') } : null;

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  fail(error);
  return data as T;
}

const liveApi: Api = {
  demo: false,
  async getSession() {
    const { data } = await supabase.auth.getSession();
    return toSession(data.session?.user);
  },
  onSession(cb) {
    const { data } = supabase.auth.onAuthStateChange((_e, s) => cb(toSession(s?.user)));
    return () => data.subscription.unsubscribe();
  },
  async sendCode(phoneKey) {
    const { error } = await supabase.auth.signInWithOtp({ phone: '+' + phoneKey, options: { channel: 'sms' } });
    fail(error);
  },
  async verifyCode(phoneKey, code) {
    const { data, error } = await supabase.auth.verifyOtp({ phone: '+' + phoneKey, token: code, type: 'sms' });
    fail(error);
    return toSession(data.user);
  },
  async signOut() {
    await supabase.auth.signOut();
  },
  async myProfile() {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return null;
    const data = await rpc<Profile | null>('my_profile');
    if (data) await supabase.rpc('claim_waiting_bets');
    return data;
  },
  async saveProfile(name, avatarUrl) {
    const p = await rpc<Profile>('save_profile', { p_name: name, p_avatar_url: avatarUrl });
    await supabase.rpc('claim_waiting_bets');
    return p;
  },
  async uploadAvatar(uri, mimeType = 'image/jpeg') {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) throw new Error('Sign in first');
    const ext = mimeType.includes('png') ? 'png' : mimeType.includes('webp') ? 'webp' : 'jpg';
    const path = `${u.user.id}/${Date.now()}.${ext}`;
    const body = await (await fetch(uri)).arrayBuffer();
    const { error } = await supabase.storage.from('avatars').upload(path, body, { contentType: mimeType, upsert: true });
    fail(error);
    return supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl;
  },
  setVenmo: (handle) => rpc<void>('set_venmo', { p_handle: handle }),
  // Bets and profiles are only reachable through functions that strip phone numbers.
  listBets: () => rpc<Bet[]>('my_bets'),
  async listEvents(betId) {
    const { data, error } = await supabase.from('bet_events').select('*').eq('bet_id', betId).order('created_at');
    fail(error);
    return (data ?? []) as BetEvent[];
  },
  async profiles(ids) {
    if (!ids.length) return [];
    return rpc<Profile[]>('people', { p_ids: ids });
  },
  async matchContacts(keys) {
    if (!keys.length) return [];
    return rpc<Match[]>('match_contacts', { p_phones: keys.slice(0, 3000) });
  },
  subscribe(onChange) {
    const ch = supabase
      .channel('bets-' + Math.random().toString(36).slice(2))
      // Every change to a bet writes an event; the event log carries no phone numbers.
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'bet_events' }, onChange)
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  },
  async createBet(b) {
    const bet = b.takerId && !b.takerPhone
      ? await rpc<Bet>('create_bet_for_user', {
          p_taker: b.takerId, p_terms: b.terms, p_maker_call: b.makerCall, p_taker_call: b.takerCall, p_stakes: b.stakes,
          p_stakes_kind: b.stakesKind, p_settle_by: b.settleBy, p_visibility: b.visibility === 'group' ? 'private' : b.visibility, p_taker_stakes: b.takerStakes,
        })
      : await rpc<Bet>('create_bet', {
          p_taker_phone: b.takerPhone, p_taker_name: b.takerName, p_terms: b.terms, p_maker_call: b.makerCall,
          p_taker_call: b.takerCall, p_stakes: b.stakes, p_stakes_kind: b.stakesKind, p_settle_by: b.settleBy, p_visibility: b.visibility === 'group' ? 'private' : b.visibility,
          p_taker_stakes: b.takerStakes,
        });
    let made = bet;
    // Rough timing ("this fall", "after the Super Bowl") rides along as a label.
    if (b.settleLabel) {
      await rpc<void>('set_settle_label', { p_bet: bet.id, p_label: b.settleLabel });
      made = { ...made, settle_label: b.settleLabel };
    }
    // Odds only exist when the maker built them with Create odds.
    if (b.oddsLine) {
      await rpc<void>('set_odds_line', { p_bet: bet.id, p_line: b.oddsLine });
      made = { ...made, odds_line: b.oddsLine };
    }
    if (b.settleAt) {
      await rpc<void>('set_settle_at', { p_bet: bet.id, p_at: b.settleAt });
      made = { ...made, settle_at: b.settleAt };
    }
    if (b.spread) {
      await rpc<void>('set_spread', { p_bet: bet.id, p_a: b.spread.a, p_b: b.spread.b, p_line: b.spread.line, p_side: b.spread.side });
      made = { ...made, spread: b.spread };
    }
    // A 1v1 only one group can watch.
    if (b.visibility === 'group' && b.groupId) {
      await rpc<void>('set_bet_group', { p_bet: bet.id, p_group: b.groupId });
      made = { ...made, visibility: 'group', group_id: b.groupId };
    }
    return made;
  },
  respond: (id, accept) => rpc<Bet>('respond_bet', { p_bet: id, p_accept: accept }),
  withdraw: (id) => rpc<Bet>('withdraw_bet', { p_bet: id }),
  callResult: (id, outcome) => rpc<Bet>('call_result', { p_bet: id, p_outcome: outcome }),
  callScore: (id, a, b) => rpc<Bet>('call_score', { p_bet: id, p_a: a, p_b: b }),
  confirmResult: (id, agree) => rpc<Bet>('confirm_result', { p_bet: id, p_agree: agree }),
  markPaid: (id) => rpc<Bet>('mark_paid', { p_bet: id }),
  logNudge: (id) => rpc<void>('log_nudge', { p_bet: id }),
  setVisibility: (id, v) => rpc<Bet>('set_visibility', { p_bet: id, p_visibility: v }),

  feed: (before) => rpc<Card[]>('feed', { p_before: before ?? null, p_limit: 30 }),
  betView: (id) => rpc<BetDetail | null>('bet_view', { p_bet: id }),
  userProfile: (id) => rpc<UserProfile | null>('user_profile', { p_user: id }),
  grips: (ids) => (ids.length ? rpc<Record<string, Grip>>('grips', { p_ids: ids }) : Promise.resolve({})),
  searchPeople: (q) => rpc<PersonLite[]>('search_people', { p_q: q }),
  myFollows: () => rpc<string[]>('my_follows'),
  myReferrals: () => rpc<number>('my_referrals'),
  leaderboard: (window, groupId, scope) => rpc<LeaderRow[]>('leaderboard', { p_window: window, p_group: groupId ?? null, p_scope: scope ?? 'friends' }),
  setGlobalBoard: (on) => rpc<void>('set_global_board', { p_on: on }),
  setFollow: (id, on) => rpc<void>('set_follow', { p_user: id, p_on: on }),
  followMany: (ids) => rpc<number>('follow_many', { p_users: ids }),
  setWatch: (id, on) => rpc<void>('set_watch', { p_bet: id, p_on: on }),
  addComment: (id, body) => rpc<void>('add_comment', { p_bet: id, p_body: body }),

  myGroups: () => rpc<GroupSummary[]>('my_groups'),
  groupView: (id) => rpc<GroupDetail | null>('group_view', { p_group: id }),
  createGroup: (name, people) => rpc<string>('create_group', { p_name: name, ...members(people) }),
  addToGroup: (id, people) => rpc<void>('add_group_members', { p_group: id, ...members(people) }),
  leaveGroup: (id) => rpc<void>('leave_group', { p_group: id }),
  removeFromGroup: (id, userId) => rpc<void>('remove_group_member', { p_group: id, p_user: userId }),
  renameGroup: (id, name) => rpc<void>('rename_group', { p_group: id, p_name: name }),
  deleteGroup: (id) => rpc<void>('delete_group', { p_group: id }),
  muteGroup: (id, muted) => rpc<void>('set_group_mute', { p_group: id, p_muted: muted }),
  openBets: () => rpc<Card[]>('open_bets'),
  async createOpenBet(b) {
    const made = await rpc<Bet>('create_open_bet', {
      p_group: b.groupId, p_terms: b.terms, p_maker_call: b.makerCall, p_taker_call: b.takerCall, p_stakes: b.stakes,
      p_stakes_kind: b.stakesKind, p_settle_by: b.settleBy, p_taker_stakes: b.takerStakes, p_settle_label: b.settleLabel, p_odds_line: b.oddsLine ?? null,
      p_max_takers: b.maxTakers ?? 1,
    });
    if (b.settleAt) await rpc<void>('set_settle_at', { p_bet: made.id, p_at: b.settleAt });
    if (b.spread) await rpc<void>('set_spread', { p_bet: made.id, p_a: b.spread.a, p_b: b.spread.b, p_line: b.spread.line, p_side: b.spread.side });
    return { ...made, spread: b.spread ?? null, settle_at: b.settleAt ?? null };
  },
  takeOpenBet: (id) => rpc<Bet>('take_open_bet', { p_bet: id }),
  createPool: (p) => rpc<string>('create_pool', {
    p_group: p.groupId, p_kind: p.kind, p_question: p.question, p_options: p.options, p_line: p.line,
    p_stake: p.stake, p_stakes_kind: p.stakesKind, p_lock_at: p.lockAt,
  }),
  pick: (id, idx) => rpc<void>('pick', { p_pool: id, p_idx: idx }),
  lockPool: (id) => rpc<void>('lock_pool', { p_pool: id }),
  callPool: (id, idx) => rpc<void>('call_pool', { p_pool: id, p_idx: idx }),
  disputePool: (id) => rpc<void>('dispute_pool', { p_pool: id }),
  poolView: (id) => rpc<PoolDetail | null>('pool_view', { p_pool: id }),
  groupPools: (id) => rpc<Pool[]>('group_pools', { p_group: id }),
  myOpenPools: () => rpc<Pool[]>('my_open_pools'),
  markPoolPaid: (id) => rpc<void>('mark_pool_paid', { p_debt: id }),
  confirmPoolPaid: (id) => rpc<void>('confirm_pool_paid', { p_debt: id }),
  groupBalances: (id) => rpc<Balance[]>('group_balances', { p_group: id }),
  groupChat: (id) => rpc<GroupMessage[]>('group_chat', { p_group: id }),
  postGroupMessage: (id, body) => rpc<void>('post_group_message', { p_group: id, p_body: body }),
  deleteGroupMessage: (id) => rpc<void>('delete_group_message', { p_message: id }),
  groupSeason: (id) => rpc<Season | null>('group_season', { p_group: id }),
  endSeason: (id) => rpc<void>('end_season', { p_group: id }),
  setSeasonLength: (id, length) => rpc<void>('set_season_length', { p_group: id, p_length: length }),
  crowns: (id) => rpc<Crown[]>('crowns', { p_user: id }),
  resetJoinCode: (id) => rpc<string>('reset_join_code', { p_group: id }),
  async joinGroup(code) {
    // A bad code comes back empty (so the server can count tries) rather than as an error.
    const id = await rpc<string | null>('join_group', { p_code: code });
    if (!id) throw new Error('That code doesn’t match a group');
    return id;
  },
  myGroupInvites: () => rpc<GroupInviteIn[]>('my_group_invites'),
  respondGroupInvite: (id, join) => rpc<void>('respond_group_invite', { p_group: id, p_join: join }),
  adminReports: () => rpc<ModReport[]>('admin_reports'),
  adminAct: (id, action) => rpc<void>('admin_act', { p_report: id, p_action: action }),

  report: (kind, target, reason) => rpc<void>('report', { p_kind: kind, p_target: target, p_reason: reason ?? null }),
  block: (id) => rpc<void>('block_user', { p_user: id }),
  unblock: (id) => rpc<void>('unblock_user', { p_user: id }),
  myBlocks: () => rpc<PersonLite[]>('my_blocks'),
  async deleteAccount() {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) throw new Error('Sign in first');
    // Photos live in avatars/<user id>/; clear them first (the database can't reach storage files).
    const { data: files } = await supabase.storage.from('avatars').list(u.user.id);
    if (files?.length) await supabase.storage.from('avatars').remove(files.map((f) => `${u.user!.id}/${f.name}`));
    await rpc<void>('delete_my_account');
    await supabase.auth.signOut().catch(() => {});
  },

  registerPushToken: (token, platform) => rpc<void>('register_push_token', { p_token: token, p_platform: platform }),
  unregisterPushToken: (token) => rpc<void>('unregister_push_token', { p_token: token }),
};

/** Split people being added to a group into app users (by id) and contacts to invite (by number). */
function members(people: GroupInvite[]) {
  return {
    p_members: people.filter((p) => p.id).map((p) => p.id),
    p_invites: people.filter((p) => !p.id && p.phone).map((p) => ({ phone: p.phone, name: p.name })),
  };
}

export const api: Api = process.env.EXPO_PUBLIC_DEMO === '1' ? demoApi : liveApi;
