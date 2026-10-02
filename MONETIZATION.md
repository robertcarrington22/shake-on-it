# Shake On It: Monetization Strategy

Oct 2, 2026 (affiliates added the same day). Strategy only; nothing here is built. Leagues now exist in the app as free Groups + seasons.

## The rule everything hangs on

**Revenue comes from the person using the software, never from the bet.**

The legal risk in friend betting is the operator *profiting from the wager*. That's the line between "app for friends" and "bookmaking / promoting gambling." Many state laws (NY Penal Law 225, for example) cover anyone who "advances" or "profits from" gambling, not only people who take a cut. So the test for every idea is: **does our revenue go up when a bet is made, accepted, or settled?** If yes, it's risky even without a rake.

Guardrails (never break):
1. Never charge to create, accept, or settle a bet.
2. Never take a cut, never hold money, never move money.
3. Never gate the invite or the shake. The loop stays free forever.
4. Never sell or advertise sportsbooks.

---

## 1. Ranked strategy

| # | Model | Verdict | When |
|---|---|---|---|
| 1 | **Plus subscription** (stats, history, themes, league tools) | **Do it.** Lowest legal risk, cleanest fit. | Fake-door test at ~300 MAU; charge at ~1k MAU |
| 2 | **Event affiliates** (tickets, streaming, team gear next to bets about a game) | **Do it.** Earliest revenue that passes the rule: money comes from the event, not the bet. | Pilot at ~1k MAU; scale with sports seasons |
| 3 | **Sponsored challenges** (brand puts up a prize, free to enter) | **Do it at scale.** Biggest $ upside per user. | Pilot at ~5k MAU |
| 4 | **Leagues** (built: Groups + seasons) | **Free for growth.** Paid tools go into Plus. | Live now |
| 5 | **Stake commerce** (gift card / merch for *non-cash* stakes) | **Maybe, only after a lawyer says yes.** Revenue tied to settlement. | Not before 10k MAU |
| 6 | **Sportsbook affiliate** | **Don't.** | Never |
| — | Ads | Don't. Low $, cheapens brand. | Never |

### Why this order
- **Plus** charges for software. No link to wagering, as long as Plus never gates betting.
- **Event affiliates** pay on a ticket, a streaming signup, or a jersey: things people buy because of the *game*, whether or not anyone bets. The link sits next to the event, never next to the money, so revenue doesn't rise when a bet is made, accepted, or settled. See section 1b for the rules that keep it that way.
- **Sponsored challenges** are a sweepstakes (no purchase needed, brand pays the prize). The law there is well understood. The brand pays us; users pay nothing.
- **Leagues** are the retention engine: season-long standings bring people back between bets. Paywalling leagues kills the group invite, so the core stays free.
- **Stake commerce** makes money on the settlement step, which is exactly the "profits from gambling" problem. Limit it to non-cash stakes ("loser buys dinner"), and still get counsel first.
- **Sportsbook affiliate** brings affiliate licensing in many states, under-21 users in your audience, App Store scrutiny, and a direct conflict with "Bet your friends, not the book."

### 1b. Affiliates: the version that's safe, and the smoothest way to run it

**What it is.** When a bet is about a real event (a game, a fight, an award show), the bet page shows one quiet row: *"Watching? Get tickets · Stream it · Team gear"*. Each is an affiliate link. Nothing else changes.

**Partners that fit (all non-gambling):**

| Category | Examples | Typical payout | Why it fits |
|---|---|---|---|
| Tickets | SeatGeek, StubHub, Vivid Seats, Ticketmaster (via Impact) | ~3–6% of order, or $5–15 per first purchase | Bets cluster around big games; "we should go" is a natural next step |
| Streaming | ESPN+, Peacock, YouTube TV, Fubo, DAZN | $5–40 per paid signup | "Where's the game on?" comes up every time |
| Team gear | Fanatics, Lids, team stores | ~5–10% of order | Losers buy the winner a jersey; fans buy their own |
| Food for game night | DoorDash / Uber Eats gift or promo programs | flat bounty per new user | "Loser buys wings" stakes |

**Rules (on top of the four guardrails):**
1. **Tied to the event, never the outcome.** The row appears on any bet or pool about that event, live or settled, won or lost. It never appears on the settle/pay step, and it never says anything about winning.
2. **No gambling partners, ever,** including fantasy/DFS, sweepstakes casinos, and prediction markets. Check each partner's parent company too.
3. **Label it.** "Affiliate links: we may earn a commission" (FTC). Plus subscribers can turn the row off, which is a clean Plus perk.
4. **Never on non-cash stake buttons.** "Loser buys dinner" doesn't become a DoorDash link inside the bet. Food partners only appear as a separate "game night" suggestion. Otherwise this becomes stake commerce, which is the lawyer-first item.
5. **No user data to partners** beyond the click. No phone numbers, no contacts, no bet terms.

**Smoothest way to run it:**
- **One aggregator, not ten contracts.** Impact.com or CJ cover most ticket and streaming partners under one dashboard and one tax form. Start with one ticket partner and one streaming partner.
- **Event detection, lightly.** Match bet text against a small schedule feed (teams + dates) to know when to show the row. No match, no row; never guess.
- **Measure it like everything else:** row views, taps, conversions per 1k bets. Kill any partner under ~1% tap rate after 60 days.

**What it's worth (rough):** ~20% of bets are about a scheduled event; ~3% of those viewers tap; ~10% of taps buy; ~$10 average payout.

| | 1k users | 10k users | 100k users |
|---|---|---|---|
| Event affiliates | ~$20/mo | ~$300–600/mo | ~$4–8k/mo |

Spikes hard around the Super Bowl, March Madness, the NBA Finals, and college football bowl season.

### Rough unit economics

Assumptions: MAU = 50% of registered users. Plus converts 3% of MAU at $4.99/mo or $29.99/yr, about **$3.50/sub/mo net** after Apple (15% Small Business Program) and the annual-plan mix. Twilio Verify ≈ $0.05 per sign-in; invite SMS ≈ $0.01.

| | 1k users | 10k users | 100k users |
|---|---|---|---|
| MAU | 500 | 5,000 | 50,000 |
| Plus subs (3%) | 15 → **$50/mo** | 150 → **$525/mo** | 1,500 → **$5.3k/mo** |
| Sponsored challenges | $0 | 1 local deal → **$0.5–1.5k/mo** | 2–4 deals → **$5–25k/mo** |
| Event affiliates | ~$20/mo | ~$0.3–0.6k/mo | ~$4–8k/mo |
| Stake commerce (if cleared) | $0 | ~$0.5k/mo | ~$6k/mo (10% MAU × $25 × 5%) |
| **Revenue** | **~$70/mo** | **~$1.3–3k/mo** | **~$19–43k/mo** |
| Costs (Twilio, Supabase, EAS, Apple) | ~$50/mo | ~$200/mo | ~$2–3k/mo |

Takeaway: money doesn't matter below 10k users. **Below 10k, the only job is growth and retention.** Twilio becomes the biggest cost at scale, so plan longer sessions or passkeys to cut re-verifications.

### What has to be true before charging anything

| Metric | Bar | Why |
|---|---|---|
| Invite → accept rate | ≥ 60% | The loop works |
| K-factor (new users each user brings) | ≥ 0.3 | Growth isn't all you |
| Week-4 retention (made/accepted a bet in wk 4) | ≥ 25% | People come back |
| Bets per active user per month | ≥ 3 | Enough activity for stats to be worth paying for |
| Settle rate (marked paid) | ≥ 70% | Trust in the ledger |
| Plus fake-door tap rate | ≥ 5% of MAU | Real demand |

**Test first:** a **Plus fake door**. A locked "Deeper stats" row on the profile/leaderboard leads to "Coming soon, join the list." It costs nothing to the loop and measures demand before you build anything. (Needs your go-ahead to build.)

---

## 2. Legal / risk read

*Not legal advice. Book a 1-hour call with a gaming attorney (~$300–600) before any revenue goes live.*

### Baseline: the app as it is today
- Gambling = **consideration + chance + prize**. Friend bets meet that. Many states have social-gambling exceptions that apply when no one but the players profits; some states have no exception.
- Federal: the Wire Act and UIGEA target businesses that take bets or process gambling payments. You do neither. **Your best protection is that you never touch money and never profit from bets.** Keep it that way.
- Age: put an **18+ gate in the ToS**. Ask counsel about 21+ for cash stakes.

### By option

| Option | Gambling law | App Store | Venmo | Risk |
|---|---|---|---|---|
| Plus sub | Fine if Plus never gates betting | Must use IAP for digital subs (3.1.1). US storefront external-link rules have been changing since the 2025 Epic ruling, so check current status | n/a | **Low** |
| Free leagues | Fine | Fine | n/a | **Low** |
| Sponsored challenges | Sweepstakes law: no purchase or stake required to enter, official rules, free entry method. NY + FL require registration and bonding if total prizes exceed $5k | Apple must not be named as sponsor (5.3.2) | n/a | **Low–Med** (paperwork) |
| Stake commerce | Revenue scales with settled wagers, which looks like profiting from gambling. Selling gift cards via an API (e.g., Tango) isn't money transmission, but cash-stake settlement through it is a rake in disguise | Gift cards used outside the app can use Apple Pay instead of IAP (3.1.3(e)) | Fine | **Med–High** |
| Event affiliates (tickets, streaming, gear) | Fine: revenue comes from the event purchase, not the wager, as long as links never sit on the settle/pay step or reward outcomes | Links out to buy physical goods or services used outside the app don't need IAP (3.1.3(e)); disclose affiliate links | n/a | **Low** |
| Sportsbook affiliate | State affiliate/vendor licensing, and some states restrict rev-share deals | Gambling promotion + young users get scrutiny | n/a | **High** |
| Any cut of cash bets | Bookmaking | 5.3.4 licensing required | Prohibited | **Off the table** |

### App Store review (applies now, at TestFlight → public)
- Guideline **5.3** covers gambling. Real-money gaming needs licensing (5.3.4). Your defense: **no money in the app, no wagering processed, peer accountability only.** Say that plainly in review notes, and show that non-cash stakes are first-class.
- Expect an **18+ age rating** (gambling themes). Don't fight it.
- TestFlight internal testing skips full review, so this hits at external TestFlight / App Store. Have the review notes ready.

### Venmo
- PayPal/Venmo's Acceptable Use Policy restricts gambling transactions without approval. Friend bets on Venmo are a gray area your users already live in, and **the risk sits mostly with them, not you.**
- Your exposure: (1) using Venmo's name or logo outside their brand guidelines, (2) anything that looks like a partnership or commercial use of the Venmo step. **Never monetize the pay step.** Add "Cash App" and "Settled in person" options so the app doesn't depend on one provider's tolerance.

---

## 3. Sequenced plan

### Next 30 days (to Nov 1): grow, measure, charge nothing
1. Ship TestFlight; get 50 → 200 real users through your circle and their bets.
2. Instrument the six metrics above (events: bet_created, invite_sent, invite_accepted, bet_settled, paid_marked, leaderboard_viewed).
3. Add an 18+ ToS + privacy policy (needed for App Store anyway).
4. Book a gaming-attorney call. Bring this doc.
5. Draft App Store review notes ("no money in app, peer accountability, non-cash stakes").

### Affiliates, in parallel (starting ~1k MAU)
1. Sign up for Impact.com (or CJ); apply to one ticket partner and one streaming partner.
2. Build the event row: a small schedule feed, matched against bet text, with the label and a Plus toggle to hide it. (Needs your go-ahead to build.)
3. Time the first push for bowl season and the CFP, then the Super Bowl.

### Days 31–90 (to Dec 31): prove Plus demand, plan the seasons
1. Build **free leagues** (retention), timed for bowl season and the CFP.
2. Run the **Plus fake door** at ~300+ MAU. Go if ≥ 5% tap.
3. If it passes, build Plus and launch a **founders' annual price ($19.99/yr)** before March Madness. Enroll in Apple's Small Business Program first (15% vs 30%).
4. Line up **one sponsor conversation** (a local bar/brand) for a March Madness bracket challenge. Write sweepstakes rules now; launch at 5k MAU.
5. **Park** stake commerce and the sportsbook affiliate. Revisit stake commerce only with a lawyer's written OK, at 10k+ MAU.

### What would change this plan
- K-factor < 0.2 at 90 days → product problem; don't monetize, fix the loop.
- Apple rejects under 5.3 → lead harder with non-cash stakes in screenshots and copy, then appeal.
- Lawyer flags social-gambling risk in key states → geo-limit cash stakes, keep non-cash everywhere.
