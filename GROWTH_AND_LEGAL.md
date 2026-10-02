# Shake On It: Growth + CAC Model and Legal / Compliance Checklist

Oct 2, 2026. Strategy only; nothing here is built. Builds on [MONETIZATION.md](MONETIZATION.md) and [APP_STORE.md](APP_STORE.md).

> **Not legal advice.** This is a founder's checklist written to make a lawyer's hour cheaper. Items marked **⚖️ LAWYER** need a licensed attorney (gaming, privacy, or IP, as noted). Ad-platform policies and CPI benchmarks change often: check the live policy page and run a small test before spending.

---

## TL;DR: the recommendation

1. **The loop is the growth strategy. Paid is a booster, later.** Revenue per user is small (about $0.50–$3 lifetime on the MONETIZATION.md numbers), so the app only works if almost every user arrives free. Target **K ≥ 0.5** in the first 60 days. **Spend $0 on paid acquisition until week-4 retention is ≥ 25%.**
2. **Wedges, in order:** fantasy-league commissioners → your own friend groups → 2 campuses (rivalry week) → 3 sports bars (bowl season / CFP). Creators get tested at rivalry week and bowl season, paid per post and capped.
3. **Never reward betting.** Referral rewards are tied to *friends joining* (cosmetic, then free Plus months), never to bets made, accepted, won, or their size.
4. **Paid ads stay off "bet" language.** Meta, TikTok, Google, Snap, and Reddit all treat "bet / wager / odds / win money" as gambling and route it to licensed-only review. Sell *"call it, shake on it, know who owes who."*
5. **Legal, this week (before the App Store goes public):** fix the privacy policy and label (invitee numbers *are* stored; group chat isn't disclosed; PostHog would contradict "no analytics"), add groups, DMCA, and prohibited-bet language to the Terms, register a DMCA agent ($6), put Cloudflare Turnstile and rate limits on the web accept-code page, and correct the stale reviewer login in APP_STORE.md.
6. **Before 1k users:** form a Virginia LLC, get an EIN and a bank account, book the gaming-attorney hour, get insurance quotes, and investigate the existing App Store app named "Shake On It" before you spend on the brand.
7. **Before charging money:** convert to an Organization developer account (needs a D-U-N-S number), enroll in the Small Business Program, write auto-renewal-compliant paywall copy, add affiliate disclosures, and draft sweepstakes rules.

---

# Part 1: Growth and CAC

## 1.1 The viral loop

```
User makes bet ─► non-user gets a text (sent from the user's own phone)
        │                     │
        │              opens link (invite page)
        │                     │
        │          Accept (verify code) ── Pass ──► "Clyde passed" ping
        │                     │
        │          installs app ─► signs up ─► lands on the bet ─► makes their own bet ─► loop
        │
        └─ group owner shares join code ─► members join ─► open bets ─► more invites
```

Two loops feed K:

- **K_bet:** 1:1 bets sent to non-users.
- **K_group:** group join codes and invites.

K is measured per **cycle** (≈ 7–10 days for sports bets, because the bet has to resolve before the next one).

### Funnel assumptions (per invite)

| Step | Weak | **Base** | Strong | What moves it |
|---|---|---|---|---|
| Bets to non-users per new user, first 30 days | 1.5 | **3** | 4 | Contacts sync done in onboarding; "Who do you want to bet?" as the first screen; suggested bets on tonight's games |
| Invite text actually sent (composer → Send) | 85% | **90%** | 95% | Short prefilled text; maker's name first |
| Link opened | 60% | **75%** | 80% | Text comes from a friend's real number, which beats any ad |
| Accepted (vs. passed or ignored) | 45% | **60%** | 70% | Low-friction accept page; bet visible after code; "would have" framing |
| Installed after accepting | 30% | **45%** | 55% | The page must give a reason to install: "Track it, get pinged when it's settled, talk trash" |
| Signed up (OTP) after install | 80% | **85%** | 90% | Same number they verified on the web; no re-entry if possible |
| **New signups per user from bets (K_bet)** | **0.08** | **0.47** | **1.05** | |
| Share of users who start a group | 5% | **15%** | 25% | Groups tab prompt after first settled bet |
| New members per group who sign up | 1.5 | **2.5** | 4 | Join code in the existing group chat |
| **K_group** | **0.08** | **0.38** | **1.0** | |
| **Total K** | **≈0.15** | **≈0.85** | **≈2.0** | |

Read it this way:

- **K = 0.85 means each seeded user becomes ~6.7 users** over time (1 / (1 − K)).
- **K = 0.15 means each seeded user becomes ~1.2.** That's a product problem; MONETIZATION.md already says don't monetize below K = 0.2.
- Base K is likely **optimistic for month 1**, because early users are your own circle and its graph overlaps. Treat **0.5** as the realistic 60-day target and **0.3** as the floor.
- **Watch the web-accept leak.** People can accept on the web and never install. That keeps the bet alive (good) but caps K_bet. Track "web-only accepters" as their own segment, and make the page's install pitch about *being pinged when it's settled*, which the web can't do.

### Targets

| Metric | Floor (fix the product) | Target | Great |
|---|---|---|---|
| Total K (30-day cohort) | 0.3 | 0.5 | ≥ 0.8 |
| Invite → accept | 50% | 60% | 70% |
| Accept → install | 30% | 45% | 55% |
| Install → first bet *made* within 7 days | 30% | 45% | 60% |
| Week-4 retention (made or accepted a bet in week 4) | 20% | 25% | 35% |

### What "a ton of downloads" takes

Users ≈ seeds / (1 − K) per generation, compounding with cycle time. Rough 90-day outcomes from **200 hand-seeded users**, assuming no paid:

| K | ~Users at day 90 | Comment |
|---|---|---|
| 0.3 | ~300 | Stalls. Fix the loop before anything else |
| 0.5 | ~400–600 | Needs more seeding (campuses, bars) to reach 1k |
| 0.8 | ~1,000–2,000 | On track for Plus before March Madness |
| ≥ 1.0 | grows unassisted | Super Bowl / March Madness spikes turn into real scale |

A "ton" (100k+) only happens with **K near 1 during an event spike**. Plan the product and seeding around those spikes, not around steady state.

## 1.2 Organic CAC: what the loop costs

When the loop does the work, the marginal cost per user is just infrastructure:

| Cost per loop-acquired user | |
|---|---|
| Twilio Verify on the web accept page | ~$0.05 |
| Twilio Verify on app sign-up | ~$0.05 |
| Re-verifications (new phone, logged out) over a year | ~$0.05 |
| Supabase, Expo, Cloudflare per user | < $0.02 |
| **Organic CAC** | **≈ $0.10–0.20** |

The one way this blows up is **SMS pumping fraud**: bots requesting codes to premium-rate numbers. Before launch, turn on Twilio Verify **Fraud Guard**, restrict Geo Permissions to the US (add Canada only if needed), and rate-limit both OTP endpoints. One unprotected weekend can cost more than your first 10k users.

## 1.3 Paid channels: realistic ranges

The CPI ranges below are rough mid-2020s benchmarks for US iOS, social and sports-adjacent apps. **Verify them with a $100–200 test per channel before scaling.**

"Effective cost per user" divides by sign-up rate and credits the loop: **CPI ÷ 0.8 × (1 − K)**, shown at K = 0.5.

| Channel | Realistic CPI | Effective cost / user (K = 0.5) | Policy friction | Verdict |
|---|---|---|---|---|
| **Fantasy-league commissioner outreach** (DMs, league message boards, your own leagues) | ~$0 (your time) | ~$0 | None | **Do first.** Commissioners already run a group chat where money changes hands |
| **Your circle + their group chats** | $0 | $0 | None | **Do now.** Seeds the first 200 |
| **Apple Search Ads**: brand + exact ("bet with friends", "friendly bet", "bet tracker", "IOU app") | $0.30–1 brand; $1.50–4 generic | $0.20–2.50 | Low: you're Social Networking, and the ad copy is your listing | **First paid channel**, at Stage 1, capped at $10/day. Don't bid on sportsbook brand names |
| **Campus ambassadors** (2 schools) | $150–400/semester stipend + $1–2 per verified sign-up → ~$1–3 | $0.60–2 | Low. FTC: they must disclose they're paid. 18+ only. **No student-athletes** | **Pilot in November** (rivalry week) |
| **Sports-bar partnerships** (table tents with a QR, a bar group for watch parties) | ~$50–150 per bar in print + time → ~$1–4 | $0.60–2.50 | Low–Med. No prizes without sweepstakes rules (see 2.2). Alcohol stakes are fine to show, but don't push drinking | **Pilot 3 bars** for bowl season / CFP |
| **TikTok / IG micro-creators** (10k–100k followers: sports debate, college humor, roommate-challenge content) | Flat $50–500 per post; effective CPI $0.50–5, highly variable | $0.30–3 | Organic posts are mostly fine. Boosting (Spark or partnership ads) goes through gambling review. `#ad` required | **Test 3–5 creators** at rivalry week and bowl season. Pay per post, not per install |
| **Reddit** (paid) | $3–8 | $2–5 | Gambling needs approval; "bet" copy gets flagged | **Skip paid.** Organic in league subs only where self-promo rules allow |
| **Meta paid** (IG/FB app installs) | $3–7 | $2–4.50 | **High**: "bet" triggers the online-gambling policy (written permission required) | Not before Stage 2, and only with non-betting creative |
| **TikTok paid** | $2–5 | $1.25–3 | **High**: gambling ads are heavily restricted in the US | Not before Stage 2 |
| **Snap** | $2–5 | $1.25–3 | **High**, and the audience skews under 18 | **Skip** |
| **Google App campaigns** | $2–5 | $1.25–3 | **High**: gambling-and-games certification | **Skip** |

**Event timing.** Sportsbooks flood paid social around the **Super Bowl (mid-Feb)**, **March Madness (mid-March)**, and the NFL opening weekend, so CPMs spike 30–50%+. Don't fight them in auctions. Win those weeks with **free mechanics** that sportsbooks can't copy:

- group brackets and pick'em with friends (free, no prize);
- "Super Bowl squares with your group chat" content;
- creators filming real friend bets.

Buy Apple Search Ads in the shoulder weeks, when intent is still high and auctions are calmer.

## 1.4 Ad-platform policies: friendly bets vs. gambling

**The core problem:** every platform's classifier sees "bet," "wager," "odds," "win," and "$" and routes the ad to gambling review. Gambling review approves *licensed operators*, and you aren't one, because you aren't a gambling operator. Getting classified as gambling usually means rejection or a request for a license you can't produce. **Write creative that is about friendship, accountability, and bragging rights.**

| Platform | Rule (verify the live policy before spending) | What this means for you |
|---|---|---|
| **Meta** (IG/FB) | Online real-money gambling ads need Meta's prior written permission and licensing. Ads *about* betting get flagged automatically. | Expect flags on any "bet" copy. If one is flagged, appeal with the App Store description: "no money in the app, a social ledger." Target 18+ (21+ is safer). |
| **TikTok** | Gambling ads are prohibited or allowlisted by market. Organic gambling content can be pulled from the For You feed or age-restricted. | Creators show *the friendship and the trash talk*, not cash. No screens with $ amounts in paid boosts. |
| **Google Ads** | Gambling & Games policy: certification for gambling and social-casino apps; "betting" keywords are restricted. | Skip. If you ever run it, use non-gambling keywords only. |
| **Apple Search Ads** | Ads come from your App Store metadata. Gambling-category apps have country and licensing limits; you're Social Networking. ASA doesn't serve ads to minors. | Lowest friction. Keep subtitle and keywords as they are ("friendly bet" is fine). Don't put "win money" in metadata. |
| **Snap** | Gambling ads need pre-approval, 18+/21+ targeting, and permitted jurisdictions only. | Skip because of the audience age. |
| **Reddit** | Gambling advertisers must be allowlisted. | Skip paid. |

**Wording rules for all paid creative and App Store screenshots:**

| Avoid | Use instead |
|---|---|
| bet, betting, wager, gamble | "call it," "put it on the record," "shake on it," "challenge," "settle the debate" |
| odds, lines, spread, parlay | "set the terms," "make it interesting" |
| win money, cash, payout, $ amounts in visuals | "know who owes who," "bragging rights," "loser buys dinner" |
| "Bet your friends, not the book" (reserved slogan) | Keep it out of paid ads entirely. It names a sportsbook comparison and will trip classifiers. Organic and PR use only, and only once you decide to use it |
| Sportsbook logos, team logos, league marks (NFL, NCAA) | Generic "the big game," and team colors without marks. League marks are trademarked, and "March Madness" is an NCAA trademark: say "the tournament" or "bracket season" |
| Anything showing someone under ~25 drinking or gambling | Adults 21+ on screen |

Also: **non-cash stakes in hero creative** ("50 push-ups," "loser buys wings"). They're the most defensible and the most shareable.

## 1.5 LTV vs. CAC

This uses MONETIZATION.md: MAU = 50% of registered users; Plus at 3% of MAU and ~$3.50/sub/mo net; event affiliates; sponsored challenges at 5k+ MAU.

**Revenue per MAU per month (ARPMAU):**

| Stage | Plus | Affiliates | Sponsored | **ARPMAU** |
|---|---|---|---|---|
| < 10k users (Plus + affiliates only) | $0.105 | ~$0.04 | $0 | **~$0.15** |
| 10k–100k users | $0.105 | $0.06–0.16 | $0.10–0.50 | **~$0.27–0.77** (mid ~$0.45) |

**LTV per registered user** = ARPMAU × expected active months over 24 months × ~85% contribution margin (after Twilio, infrastructure, and Apple's cut, which is already in the Plus net).

| | Active months per sign-up | LTV now (< 10k) | LTV at scale (mid) | LTV at scale (high) |
|---|---|---|---|---|
| Weak retention (W4 ~15%) | 2 | $0.26 | $0.77 | $1.31 |
| **Target retention (W4 ~25%)** | **4** | **$0.51** | **$1.53** | **$2.62** |
| Strong retention (W4 ~35%) | 8 | $1.02 | $3.06 | $5.24 |

**Viral-adjusted value of one paid sign-up** = LTV × 1 / (1 − K). At K = 0.5 that doubles: **~$1 now, ~$3 at scale (target), up to ~$10 (strong + high).**

### Max sensible CAC by stage

Paid CPI must stay under what one paid install is worth, with a 3:1 cushion once you're scaling (1:1 is fine for small learning tests).

| Stage | Gate to enter | Max blended CPI | Max monthly paid budget | Channels |
|---|---|---|---|---|
| **0: Prove the loop** (now → ~1k users) | — | **$0** (learning tests only) | $300 total for creative tests and a few creator posts | Organic, commissioners, your circle |
| **1: Seed spikes** (1k–10k) | W4 ≥ 25% **and** K ≥ 0.3 **and** accept ≥ 60% | **$0.75–1.00** | $500–1,500 | ASA brand + exact, campus ambassadors, bars, micro-creators |
| **2: Scale** (10k+) | Plus live **and** ≥ 1 sponsor deal **and** W4 holds ≥ 25% | **$2–3** | Up to 30% of trailing revenue | Add creators at volume, ASA generic. Meta/TikTok only if creative passes review |
| Never | — | > $4 | — | Paid social at $3–7 doesn't pencil on these numbers unless sponsored challenges land at the high end |

**Bottom line:** paid acquisition makes sense only after retention is proven (W4 ≥ 25%), and even then only as a cheap accelerant during event spikes. If you need paid to grow, the loop is broken; fix the loop.

## 1.6 Metrics to instrument (PostHog)

> **Blocker first:** the live privacy policy says *"we do not use … third-party tracking or analytics."* Adding PostHog without updating the policy **and** the App Store label (Usage Data → Product Interaction, linked to user, purpose Analytics; Tracking still "No") would make both false. Update them in the same release.

**Setup rules:**

- `distinct_id` = the Supabase profile UUID. **Never** send a phone number, contact name, bet text, comment text, or Venmo handle as a property. Use categorical properties only.
- Session replay **off**, or every input masked (phone, OTP, and contacts screens should never be recorded).
- Disable IP capture and GeoIP enrichment, or keep only the state level; state is useful for the lawyer question about which states the users live in.
- Wire **account deletion → PostHog person delete** (PostHog API) so deletion is complete.
- **Attribution without IDFA:** an invitee signs up with the *same phone number* the invite went to, so the server can join `invites.taker_phone` to the new profile deterministically. Use that as the source of truth for K. For campus, creator, and bar traffic, use App Store Connect **campaign links** (`ct=` token, reported in App Analytics) plus per-source `/get?src=` landing pages that log a web event.

**Events** (client-side unless marked [server] or [web]):

| Event | Key properties |
|---|---|
| `app_first_open` | `source_hint` (from deep link, if any) |
| `signup_started` / `otp_sent` / `signup_completed` | `via` (invite / group_code / organic / campaign), `invite_id`, `group_id` |
| `profile_completed` | `has_photo`, `has_venmo` |
| `contacts_permission` | `granted` (bool) |
| `contacts_synced` | `match_count_bucket` (0, 1–5, 6–20, 20+) |
| `bet_created` | `target` (user / non_user / group_open), `stake_type` (money / other), `uneven`, `has_odds`, `visibility`, `in_group` |
| `invite_sent` | `channel` (sms / share), `result` (sent / cancelled / unknown from expo-sms) |
| `invite_page_viewed` [web] | `invite_id` |
| `invite_accepted` / `invite_passed` [web] | `invite_id`, `seconds_to_decide` |
| `invite_install_clicked` [web] | `invite_id` |
| `bet_accepted` | `method` (shake / tap), `hours_to_accept` |
| `bet_declined` / `bet_expired` | |
| `bet_settled` [server] | `outcome_recorded_by` (both / one / dispute) |
| `paid_marked` [server] | `method` (venmo / cash_app / in_person / other), `days_to_pay` |
| `venmo_opened` | |
| `group_created` / `group_joined` | `via` (code / invite / web) |
| `open_bet_thrown` / `open_bet_taken` | `minutes_to_take` |
| `comment_posted` / `group_message_sent` | |
| `leaderboard_viewed` | `board` |
| `report_submitted` / `user_blocked` [server] | `kind` |
| `push_opened` | `type` |
| Later: `plus_fakedoor_tapped`, `plus_waitlist_joined`, `affiliate_row_viewed`, `affiliate_tapped` | |

For truth metrics (settle rate, K, retention), also sync the Supabase tables (bets, invites, profiles, groups) into the **PostHog data warehouse** via the Postgres source, and compute from the database rather than client events, which drop.

### Dashboard: "Shake On It: Loop & Retention"

| # | Insight | Definition | Bar |
|---|---|---|---|
| 1 | **K-factor, weekly cohorts** | New sign-ups attributed to a cohort's invites and group codes within 30 days ÷ cohort size | ≥ 0.3 → 0.5 |
| 2 | **Invite funnel** | invite_sent → page_viewed → accepted → install_clicked → signup_completed → first bet_created | Accept ≥ 60% |
| 3 | **Activation** | % of new sign-ups who create *or* accept a bet within 7 days | ≥ 45% |
| 4 | **Retention curve** | Weekly cohort retention on "bet_created OR bet_accepted" | W4 ≥ 25% |
| 5 | **Bets per active user / month** | | ≥ 3 |
| 6 | **Settle and pay health** | % settled within 7 days of the event; % marked paid | ≥ 70% |
| 7 | **Sign-ups by source** | invite / group_code / campaign (ct) / organic | Invite + group ≥ 70% |
| 8 | **Group engagement** | Groups created; % of bets in groups; open-bet take rate | — |
| 9 | **Safety** | Reports per 1k bets; median time to resolve; bans | Resolve < 24h |
| 10 | **Cost guard** | OTPs sent ÷ sign-ups (from Twilio); a spike means pumping fraud | < 2.5 |

Review it every Monday. One decision per week, written down.

## 1.7 Referral mechanics that don't reward betting

**Hard rule:** no reward of any kind is tied to a bet being created, accepted, won, settled, or sized. Rewarding wagers makes the operator look like a promoter of gambling, and arguably turns the reward into "consideration." Rewarding signups on the *bet invite itself* is also risky, because the invite is a bet. **Decouple: reward joins that come through the plain "Invite friends" link or a group code.**

| Mechanic | OK? | Notes |
|---|---|---|
| "Founding 1,000" badge on profiles | ✅ | Pure status, no cost. Strong for the first 90 days |
| Group crest or custom group color unlocked when a group reaches 5 members | ✅ | Rewards gathering, not wagering |
| Invite 3 friends who sign up (via invite link or group code) → 1 month of Plus free | ✅ (once Plus exists) | Fulfill with Apple offer codes. Count sign-ups, not bets |
| "Your friend joined" push to the inviter | ✅ | Free and motivating |
| Ambassador bounty per verified sign-up | ✅ | Define "verified" as signed up + profile complete + joined a group. **Not** "made a bet" |
| Cash or gift-card referral bonuses | ❌ | Fraud magnet, and money-like rewards in a betting context invite scrutiny |
| Credits or rewards for making bets, streaks of bets, or bet volume | ❌ | Rewarding wagers |
| Leaderboard for most bets or most invites | ❌ | Consistent with removing the Action board |
| Rewards for App Store reviews | ❌ | Apple bans it, and the FTC's 2024 fake-review rule covers incentivized reviews |

## 1.8 90-day launch plan (Oct 5, 2026 → Jan 3, 2027)

Sports calendar: college football and NFL weekly; MLB postseason (October); NBA tip-off (late October); **rivalry week (Thanksgiving weekend)**; conference championships (early December); **CFP and bowl season (mid-December → January)**. The Super Bowl and March Madness come after this window; prepare for them in weeks 11–13.

### Days 1–30 (Oct 5 → Nov 1): ship, instrument, seed 200

| Week | Do | Output |
|---|---|---|
| 1 | Finish the **"before App Store" legal items** (2.0) → submit. Turn on Twilio Fraud Guard. Fix review-notes login | App in review |
| 1–2 | Instrument the events + dashboard (1.6) with the policy/label update in the same release | K visible from day 1 |
| 2 | **Hand-seed 20 group captains**: you ask 20 people who already run a group chat (fantasy commissioners, UVA friends, work, family) to start a group and throw out one bet this weekend | 20 groups × 5–8 people ≈ 120–160 users |
| 2–4 | Run the IG launch plan (brand/instagram, Oct 5–18). Post real friend bets with permission | Organic social proof |
| 3–4 | Fantasy-league wedge: message 30 commissioners. Pitch: "your league's side bets, on the record, with trash talk in one place" | 5–10 leagues |
| 4 | **Read the dashboard.** If accept < 50% or K < 0.2, fix the invite page and onboarding before any more seeding | Go / fix decision |

**Goal at day 30:** 200 sign-ups, K measured, accept ≥ 60%.

### Days 31–60 (Nov 2 → Dec 1): wedges + rivalry week

| Do | Notes |
|---|---|
| **Campus ambassador pilot: 2 schools** (UVA + one more in VA). 2–3 ambassadors each, $150–400 stipend + per-verified-sign-up bounty | Written ambassador agreement: 18+, discloses paid status (#ad / "I work with Shake On It"), no student-athletes, no promises of winnings, no posting at official school or athletic accounts |
| Fraternities, club sports, intramurals through the ambassadors | Group-first pitch: "your chapter's group" |
| **Rivalry-week push** (Thanksgiving weekend): "Who's right about Saturday?" creator posts (3–5 micro-creators, ~$100–300 each), plus a campus "rivalry group" join code | No prizes, no "win" language |
| Turn on Apple Search Ads **brand + exact match only, $5–10/day**, *only if* W4 ≥ 25% for the October cohorts | Stage 1 gate |
| Press, local: Cavalier Daily, C-ville, Richmond and Lynchburg outlets | Angle: "the bet app that won't take your money," a UVA grad's response to sportsbook-everywhere culture, non-cash stakes ("loser does the dishes") |
| Product (needs your go-ahead to build): first-screen "Who do you want to bet?" + suggested bets on tonight's games; invite page pitch focused on "get pinged when it's settled" | Biggest K levers |

**Goal at day 60:** 600–1,000 sign-ups, W4 ≥ 25% on the October cohorts.

### Days 61–90 (Dec 2 → Jan 3): bowl season + the March plan

| Do | Notes |
|---|---|
| **Decide on pools for bowl season.** Pools are built and switched off. Flip them on *only if* groups are active and the gaming attorney has blessed pools (losers pay winners across a group is more pool-like than 1:1) | ⚖️ dependent |
| **Sports-bar pilot: 3 bars.** Table tent: "Start your table's group, call the game, shake on it." The bar gets a free "watch party" group | No bar-funded prizes until sweepstakes rules exist |
| **Plus fake door** at ~300+ MAU (per MONETIZATION.md) | Go if ≥ 5% tap |
| Creator round 2 for the CFP | Pay only creators whose round-1 posts converted, using campaign-link data |
| Prep the **Super Bowl and March Madness** plays: group squares and bracket content, a sponsor conversation for a free bracket challenge (sweepstakes rules drafted, ⚖️) | Paid stays off those weeks except ASA |

**Goal at day 90:** 1,000–2,000 sign-ups, K ≥ 0.5, Plus demand measured, "before charging money" legal items in progress.

### Press and creator angles that hold up

- **"The anti-sportsbook bet app."** No house, no odds against you, no money held. Friends only. Lead with non-cash stakes. This is also your best defense with Apple and ad reviewers.
- **The "Clyde passed" moment.** The decline ping is funny, so it's shareable content.
- **"Receipts."** Every argument your friend group has ever had, finally on the record.
- **Founder story.** A UVA stats grad builds the friend-bet ledger. Fits local press and the student paper.
- **Avoid:** problem-gambling angles framed as "safer gambling." It invites the comparison you don't want. Say "it's not gambling software; it's a record between friends."

---

# Part 2: App legal / compliance checklist

Status key: ☐ to do · ◐ partly done · ☑ done. **⚖️ LAWYER** = needs counsel.

## 2.0 Gate A: before the App Store goes public (this week)

| ☐ | Item | Why | Cost |
|---|---|---|---|
| ☐ | **Fix the privacy policy: invitee phone numbers ARE stored.** When you send a bet to a non-user, their number is saved on the bet (`taker_phone`) so they can verify and accept. The policy says only "we do not store your address book." Add: "When you invite someone who isn't on the app, we store that one phone number to deliver and verify the invite, and delete it after [90] days if they never join." | Accuracy, and Apple 5.1.2 | $0 |
| ☐ | **Add groups to the privacy policy:** group names, membership, group chat messages, join codes, and the public web join page (what it shows anonymously) | Not disclosed today | $0 |
| ☐ | **App Store privacy label:** add *Emails or Text Messages* (comments + group chat are in-app messages). Set "Other user contact info" to cover invitee phone numbers. Keep Contacts declared (matching counts as transmission). Add *Product Interaction* (Analytics) when PostHog ships | Label must match reality, or Apple can pull the app | $0 |
| ☐ | **Verify the contacts-sync RPC never persists uploaded numbers**, including in function logs, Supabase API or Postgres logs, and error traces | The policy and Apple 5.1.2 both promise it | $0 |
| ☐ | **Terms additions:** (a) groups, open bets, and group chat; (b) prohibited bets: on illegal acts, on harming yourself or others, involving minors, or on events you're competing in or officiating; (c) a DMCA section with the agent's address; (d) an indemnity clause; (e) a line on problem-gambling resources (1-800-GAMBLER) | Fills the gaps; (b) limits product-design exposure that Section 230 doesn't cover | $0 |
| ☐ | **Register a DMCA agent** at copyright.gov (online directory, $6, renews every 3 years). Use a P.O. box or registered-agent address, not your home | Safe harbor for user photos and content (17 U.S.C. § 512(c)) | $6 |
| ☐ | **Web accept-code page:** add Cloudflare Turnstile, plus per-number and per-IP rate limits. Anyone can type *anyone's* number there and trigger a text | Prevents OTP bombing of strangers (harassment, TCPA complaints) and pumping fraud | $0 |
| ☐ | **Twilio Verify:** Fraud Guard on, Geo Permissions limited to the US, Verify rate limits set | Pumping fraud | $0 |
| ☐ | **APP_STORE.md review notes are stale:** they say (555) 010-0001 / 739214, but the working reviewer login is **+1 202-555-0123 / 123456** (555-0100 fails libphonenumber). Fix before submitting | Rejection risk | $0 |
| ☐ | **Age gate:** keep 18+ in the ToS and the welcome screen. Choose an **18+ rating** in Apple's age questionnaire (the 2025 tiers are 4+/9+/13+/16+/18+). Consider Apple's **Declared Age Range API** to block under-18 accounts at sign-up | COPPA posture + state app-store age laws (see 2.3) | $0 |
| ☐ | **Moderation coverage:** Terms and App Review promise "reviewed within 24 hours." Make sure report pushes reach you and set a phone reminder to check the admin Reports inbox daily | Promise made to Apple (1.2) | $0 |
| ☐ | **Support email:** move off your personal Gmail to `support@` on your own domain. Buy the domain now (for example shakeonit.app) | Professionalism; keeps your personal inbox off public pages | ~$15/yr |

## 2.1 Business setup

| Gate | ☐ | Item | Notes | Cost |
|---|---|---|---|---|
| B | ☐ | **Form a Virginia single-member LLC** ("Shake On It LLC," or a holding name) | **Recommended over a sole prop.** A sole prop puts your personal assets behind every claim: a user dispute, a defamation claim from chat, a data incident. An LLC shields you *if you keep it separate* (own bank account, sign as the LLC, no commingling). Keep it **separate from Counter** (sole prop) so one venture's risk doesn't touch the other. Filing is online with the VA SCC: ~$100 to form, ~$50/yr annual registration. Write a one-page operating agreement | ~$100 + $50/yr |
| B | ☐ | Registered agent | You can serve as your own at a VA street address, but that address becomes public. A commercial agent costs ~$50–150/yr | $0–150/yr |
| B | ☐ | **EIN** | Free at IRS.gov, issued in minutes. Needed for the bank account, Apple's tax forms, and Impact/CJ | $0 |
| B | ☐ | **Business bank account** (Mercury, Relay, or a local bank) | All app costs (Twilio, Apple, Expo, Supabase) move to it | $0 |
| B | ☐ | Local business license | Check your city's or county's BPOL requirement (Lynchburg and most VA localities have one) | ~$30–50 |
| B | ☐ | Update the Terms and Privacy "operator" line from "Robert Carrington" to the LLC | After formation | $0 |
| C | ☐ | **D-U-N-S number** for the LLC | Free through Apple's D-U-N-S lookup. Allow 1–2 weeks (sometimes longer) | $0 |
| C | ☐ | **Convert the Apple developer account from Individual to Organization** | Done through Apple Developer Support with the D-U-N-S number. The seller name changes to the LLC and the app stays in place. Do it **before charging money**, so payouts and tax forms are in the LLC's name. You can launch publicly as an Individual now; don't block submission on this | $0 |
| C | ☐ | **Apple Small Business Program** | Enroll *before* the first IAP: 15% commission instead of 30% (under $1M/yr proceeds). Re-check enrollment after the account conversion | $0 |
| C | ☐ | Paid Apps Agreement, banking, and tax forms (W-9) in App Store Connect | Required for any IAP | $0 |
| C | ☐ | Bookkeeping (a spreadsheet or Wave is fine) + a quarterly-taxes reminder | Single-member LLC income passes through to your return | $0 |

## 2.2 Gaming-law review ⚖️ LAWYER (gaming attorney, before 1k users)

Book **one hour with a gaming attorney (~$300–600)**. Ask them to also review the Terms and the in-app copy (~$1–2.5k more). Bring MONETIZATION.md, this doc, and screenshots of: new bet, odds maker, invite page, groups, open bets, and pools (even though pools are off).

**Questions to ask:**

1. **Baseline:** the app never holds, moves, or profits from money, and users settle via Venmo. Does operating it "advance" or "promote" gambling under state laws that cover more than taking a cut (for example NY Penal Law § 225)? Does that change once Plus, event affiliates, or sponsors bring in revenue?
2. **Social-gambling exceptions:** which states' exceptions cover bets between friends made by phone, and which require a private residence or physical presence? Ask about Virginia's private-residence exception (Va. Code § 18.2-334) specifically, and which states have *no* exception. Is there a short list of states where we should geo-limit **cash** stakes (non-cash everywhere)?
3. **Age:** is 18+ enough for cash stakes, or should cash stakes be 21+ (matching sportsbooks)? Is self-attestation enough, or do we need an age signal (Apple's Declared Age Range API)?
4. **Groups + open bets:** a bet "thrown out" to a group, where the first member to shake takes it, plus groups that anyone can join with an 8-character code. Does that look like soliciting bets from the public or from strangers? Should groups have a member cap, or should open bets be limited to people who are mutual contacts?
5. **User-set odds** (the "Create odds" American-odds maker): any issue with the app *offering a tool* to set odds, even though users set them?
6. **Pools (built, switched off):** pick'em and over/under where losers pay winners and the app computes who pays whom. Is that materially riskier than 1:1 bets? Can we turn it on for bowl season?
7. **Sponsored challenges:** confirm the sweepstakes structure (free entry, no purchase or bet required, an alternate method of entry, official rules, void where prohibited). Confirm registration and bonding in **NY and FL** (prizes over $5k) and any other states. Can entry be "predict the game" without becoming a contest of chance needing different treatment? Can Apple appear anywhere? (No; App Store guideline 5.3.2 and the official rules must say so.)
8. **Event affiliates:** confirm that non-gambling affiliates (tickets, streaming, gear) need no gambling-affiliate licensing, and that our placement rules (never on the settle/pay step, never tied to outcomes) are enough.
9. **Marketing:** can we use "bet" in marketing at all? Is the reserved slogan "Bet your friends, not the book" a problem (comparative, references sportsbooks)?
10. **Responsible-gambling features:** should we add voluntary limits, a "take a break" setting, or resources? Do they help our position, or do they imply we're a gambling product?
11. **Terms:** arbitration plus class-action waiver (and mass-arbitration risk), Virginia governing law and venue, the $50 liability cap, and whether "a bet is not a contract we enforce" language is strong enough.
12. **Venmo:** is using Venmo's name, and a button that deep-links to Venmo with the amount filled in, OK under their brand rules and Acceptable Use Policy? Should we add Cash App and "settled in person" so we don't depend on one provider?
13. **Student-athletes:** NCAA sports-betting rules for athletes keep changing. Do we need a Terms line barring athletes, coaches, and officials from betting on their own sport?

## 2.3 Privacy

| Gate | ☐ | Item | Notes |
|---|---|---|---|
| A | ◐ | **Privacy policy accuracy** | See Gate A: invitee numbers, groups, chat, PostHog. Also add retention periods (below) and "how to request your data" |
| A | ◐ | **Contacts-upload disclosure** | In-app, *before* the iOS permission prompt, show one line: "We check your contacts' numbers against Shake On It users to find your friends. We don't store your address book, and names never leave your phone." Apple 5.1.2 forbids building a contact database from Contacts or using it for marketing. Never text contacts automatically and never pre-select "invite all" |
| A | ◐ | **App Store privacy label** | See Gate A. Re-check it with every feature that adds data (PostHog, Plus purchases, affiliates) |
| A | ☑ | **COPPA posture** | The app is 18+, not child-directed, so COPPA applies only on *actual knowledge* of an under-13 user. Keep the 18+ gate neutral (don't nudge people toward "yes"), keep marketing adult (no cartoons or kid-appealing creative), and delete accounts reported as minors. The privacy policy already says this. (The amended COPPA rule took effect in 2025; it matters only if you ever target under-13s, which you won't.) |
| A | ☐ | **State app-store age-verification laws** ⚖️ | Texas, Utah, and Louisiana passed "App Store Accountability" laws (2025–26) that require apps to use app-store age signals and parental consent for minors. Parts have been challenged in court. Ask counsel what applies to an 18+ app; Apple's Declared Age Range API is the practical tool |
| B | ☐ | **Data retention schedule** (publish it in the policy) | Account data: until deletion. Deleted accounts: purged at once, then out of Supabase backups within 7 days. Non-user invitee numbers: deleted 90 days after the invite if they never join. Passed or expired invites: 90 days. Reports and moderation log: 1 year (longer if law enforcement asks). Banned numbers: kept as a hash to enforce the ban. PostHog events: 12 months. Twilio logs: turn on redaction of message bodies and numbers where available |
| B | ☐ | **Deletion and access request process** | Intake: in-app Delete (exists) + email to support@. Verify identity with an OTP to the account number. Respond within **45 days** (the CCPA and most state-law standard; do it within a week anyway). Deletion must reach: Supabase rows, storage photos, Expo push tokens, PostHog person, and Twilio logs where possible. Access request: export profile, bets, comments, and groups as JSON. Keep a log (date, request type, done-by). Honor everyone, not just Californians; at this size it costs nothing |
| B | ☐ | **Processor DPAs** | Accept the click-through data processing agreements for Supabase, Twilio, Expo, Cloudflare, and PostHog (all offer one). Keep PDFs in `/legal` |
| C | ☐ | **CCPA/CPRA thresholds** | It applies only if you (a) have over ~$26.6M annual revenue (2025 inflation-adjusted figure), **or** (b) buy, sell, or *share* (for cross-context ads) the personal information of 100k+ California consumers or households a year, **or** (c) earn 50%+ of revenue from selling or sharing it. You don't sell or share, so you're **likely out of scope even at 100k+ users**. Keep it that way: no ad pixels, and no affiliate pixels that send user data (click-out links only) |
| C | ☐ | **Other state privacy laws** (VA VCDPA, CO, CT, TX, OR, and ~15 more) | Most apply at 100k state residents processed a year (several smaller states use 35k–50k). Texas and Nebraska have no number threshold but exempt SBA-defined small businesses. Practically: once you pass ~35k users in any state, have counsel check (⚖️ privacy). Your no-sell, no-ads, delete-anything design already meets most obligations; the gaps would be formal "opt-out" language and a data-protection assessment |
| C | ☐ | **Plus purchases + affiliates in the label** | Purchases (if you store the subscription state per user) and the affiliate click-outs (no data shared beyond the click). Update the policy |

## 2.4 Messaging (TCPA / CTIA / Twilio)

| Gate | ☐ | Item | Notes |
|---|---|---|---|
| A | ☑ | **Bet-invite texts are sent by the user** | Confirmed in code: `expo-sms` opens the iPhone's Messages composer with the text prefilled, and the user taps Send from their own number. Under the FCC's 2015 TCPA ruling on app invites, the user who picks the recipient and sends the message is the "maker," not the app. **Keep it that way.** Never auto-send, never "invite all contacts," never pre-check recipients, never send a reminder text to a non-user from Twilio |
| A | ☐ | **Invite text content** | Lead with the sender's name ("Rob has a bet for you…"). It already doesn't reveal the bet. No promotional language ("download now and win") |
| A | ☑ | **Sign-in codes via Twilio Verify** | User-requested one-time codes are transactional, and asking for the code is consent. Twilio Verify sends from Twilio's own registered senders, so **you don't need A2P 10DLC registration for Verify traffic**. Keep the Verify template as is (no marketing in OTP messages) |
| A | ☐ | **Accept-page codes to invitees** | The invitee requests the code themselves. Protect the page from abuse (Turnstile + rate limits, Gate A), since a stranger could otherwise trigger texts to any number |
| — | — | **If you ever send app-originated texts** (reminders, re-engagement, marketing) | You'd need A2P 10DLC brand and campaign registration or toll-free verification through Twilio; prior express written consent for anything promotional; STOP/HELP handling; no public URL shorteners (CTIA). State mini-TCPAs (Virginia's telephone privacy law, Florida's FTSA) also apply. **Recommendation: don't. Use push notifications for every reminder.** |

## 2.5 User content (DMCA, Section 230, moderation)

| Gate | ☐ | Item | Notes |
|---|---|---|---|
| A | ☐ | **DMCA agent** | See Gate A ($6). Add a Terms section: how to send a notice, counter-notice, and a repeat-infringer policy (required for safe harbor) |
| A | ◐ | **Section 230 posture** | Section 230 protects you from liability for what *users* post (bet text, comments, chat, photos) and protects good-faith moderation. **It does not cover:** (1) content you write, such as invite text templates, notifications, and auto-generated "X owes Y" lines, so keep them factual; (2) intellectual property (that's the DMCA); (3) federal criminal law; (4) increasingly, **product-design claims** (courts have let "the feature itself caused harm" suits proceed). That last one is why the Terms should ban dangerous dares and why you shouldn't build features that push volume (consistent with removing the Action board) |
| A | ☑ | **Existing tools** | Report/block on comments, profiles, bets, and chat; slur filter; admin Reports inbox; bans (auth `banned_until`); owner deletes in groups; rate limits |
| A | ☐ | **Moderation SLAs** (write them down; you've promised 24h) | **P0:** threats of violence, minors, sexual images, doxxing (someone's phone number or address posted): act within **4 hours** when awake, **24h maximum**. **P1:** harassment, hate, impersonation: **24h**. **P2:** spam, scams, low-grade insults: **72h**. Log every action (report ID, action, time) |
| A | ☐ | **Illegal-content duties** | (1) **CSAM:** if you ever see apparent child sexual abuse material (profile photos are the vector), federal law (18 U.S.C. § 2258A) requires reporting to the NCMEC CyberTipline. Preserve, don't just delete (the 2024 REPORT Act extended preservation to 1 year). (2) **TAKE IT DOWN Act (2025):** platforms hosting user content must remove non-consensual intimate images within **48 hours** of a valid request; the compliance deadline was May 2026. Add a removal-request path (an email address + Terms line) ⚖️ confirm whether you're a "covered platform" |
| B | ☐ | **Backup moderator** | Before 1k users, name one trusted person with admin access for when you're unavailable. One person can't promise 24h coverage alone |
| B | ☐ | **Law-enforcement requests** | A one-paragraph policy: requests go to support@, require legal process, and you preserve data on a valid preservation request. ⚖️ if one ever arrives |

## 2.6 Paperwork: trademark, insurance, Plus and affiliate terms

| Gate | ☐ | Item | Notes | Cost |
|---|---|---|---|---|
| **A/B** | ☐ | **Investigate the existing "Shake On It" app** | App Store Connect renamed your app "Shake On It (891f3e)" because of a **name collision**: another app already uses that name. Look it up: who owns it, what it does, whether it's active, and whether they hold a trademark. If it's an active app in a related space, that's a **trademark conflict risk** you should know about *before* spending on the brand | $0 |
| B | ☐ | **Trademark clearance search** | Search the USPTO Trademark Search system ("SHAKE ON IT" and variants like SHAKEONIT, SHAKE-ON-IT), state registrations, the App Store and Google Play, domains, and social handles. ⚖️ **IP attorney** for a knock-out opinion (~$300–800) if anything close shows up in software or social | $0–800 |
| B/C | ☐ | **File the wordmark** (standard characters) in the **LLC's name** after formation | Classes: **9** (downloadable app), **45** (online social networking services), and optionally **42** (non-downloadable software). Basis: use in commerce (1(a)) once the app is public. USPTO base fee is ~$350 per class (2025 fee schedule, plus surcharges for free-form descriptions). **Don't try to register the handshake logo:** it's the Phosphor icon (MIT license), so you can't own it exclusively. Register the wordmark, and consider a custom mark later | ~$700–1,050 |
| B | ☐ | **Insurance** (get quotes before 1k users; bind before charging money) | **General liability** (~$300–600/yr), plus **tech E&O + cyber** as a bundle (~$1–3k/yr for a tiny startup; Vouch, Embroker, Coalition, Hiscox). Ask about **media liability** for defamation in user content. **Disclose the betting theme accurately**: many policies exclude gambling-related claims, and you need the broker to confirm in writing that a "social ledger, no money handled" business is covered. D&O can wait until you have investors | ~$1.5–4k/yr |
| C | ☐ | **Plus: auto-renewal compliance** | Apple's IAP handles billing, cancellation, and receipts. Your paywall must still show *clearly, before purchase*: price, billing period, that it auto-renews, how to cancel (Settings → Apple ID → Subscriptions), free-trial terms, and links to the Terms and Privacy (also required by Apple 3.1.2). Add **Restore Purchases**. State auto-renewal laws (California's, amended July 2025, plus Virginia and about a dozen others) require that clear disclosure and affirmative consent. The FTC's federal "click-to-cancel" rule was vacated in July 2025, but state laws still apply. Add a "Subscriptions" section to the Terms. ⚖️ quick review of the paywall copy | $0 |
| C | ☐ | **Plus never gates betting** | Write it into the Terms and the product: creating, accepting, settling, and inviting stay free forever (MONETIZATION.md guardrail #3) | $0 |
| C | ☐ | **Affiliate disclosures** (FTC Endorsement Guides) | "Affiliate links: we may earn a commission," next to the row, not hidden in the Terms. Add a matching section to the Terms and Privacy. No user data goes to partners beyond the click | $0 |
| C | ☐ | **Creator and ambassador disclosures** | Every paid creator and ambassador post must clearly say it's paid (#ad, "Paid partnership" label). Put this in writing in their agreements. **Under the FTC guides, you're responsible if they don't disclose.** No incentivized reviews | $0 |
| C | ☐ | **Sweepstakes official rules** (before any sponsored challenge) | ⚖️ gaming or promotions attorney. Free entry, alternate method of entry, eligibility (18+ or 21+, US, void where prohibited), odds, prize value, sponsor named (Apple is not a sponsor), NY/FL registration and bonding if prizes exceed $5k | ~$500–1,500 per template |
| C | ☐ | **Use of league and team marks** | No NFL, NCAA ("March Madness," "Final Four"), or team logos in the app, ads, or affiliate rows. Use generic descriptions | $0 |

## 2.7 Cost: the lean path (use this one)

None of the paid items are legally required to launch. They reduce risk. The things that matter most (an accurate privacy policy, rate limits, moderation, never touching money) are free.

| When | Item | Lean cost | Instead of |
|---|---|---|---|
| Now | All Gate A fixes (privacy, Terms, label, Turnstile, Twilio Fraud Guard) | **$0** | — |
| Now | DMCA agent | **$6** | — |
| Before 1k users | Virginia LLC (be your own registered agent; you pay the $50 annual fee next year) | **$100** | $150–300 with an agent service |
| Before 1k users | Lawyer: a 30-minute consult through the Virginia State Bar Lawyer Referral Service (~$35), or a law-school startup/IP clinic (often free). Bring the 13 questions in 2.2 and ask only the top 3–4 | **$0–35** | $300–3,000 |
| Before 1k users | Trademark: do the free USPTO search and the existing-app check yourself, use ™ (free) | **$0** | $700–1,850 |
| Before charging | File the wordmark in one class (9) once there's revenue to pay for it | **$350** | 2–3 classes + opinion |
| Before charging | Insurance: skip until revenue covers it; the LLC is the cheap shield until then | **$0** | $1.5–4k/yr |
| Only if you do sponsored challenges | Sweepstakes rules: make the sponsor's lawyer write them, or skip that revenue line | **$0** | $500–1,500 |
| Optional | Own domain + support@ email | ~$15 | — |
| **Total, year 1** | | **~$140 now, ~$500 by the time you charge** | ~$3–10k |

What you give up on the lean path: less personal protection before there's revenue (no insurance), and a shorter lawyer answer. Revisit the full version once Plus or a sponsor is bringing in money.

### Full version (for reference, once revenue covers it)

| Item | Cost |
|---|---|
| LLC + registered agent + annual fee | $150–300 |
| EIN, D-U-N-S, Small Business Program | $0 |
| DMCA agent | $6 |
| Domain | ~$15 |
| Gaming attorney (1 hr call + Terms review) | $300–3,000 |
| Trademark (2–3 classes) + optional clearance opinion | $700–1,850 |
| Insurance (GL + E&O/cyber) | $1,500–4,000 |
| Sweepstakes rules template (when needed) | $500–1,500 |
| **Total** | **~$3k–10k** (full version, not needed to launch) |

---

## Decisions needed from you

1. **OK to update the privacy policy, Terms, and App Store label** as listed in Gate A, before submission? (Claude can draft the edits.)
2. **PostHog:** go ahead and instrument with the policy and label update in the same release?
3. **LLC now or after launch?** Recommendation: file it this month and launch as an Individual meanwhile.
4. **Who's the backup moderator?**
5. **Pools for bowl season:** hold until the attorney call (recommended), or launch without them?
