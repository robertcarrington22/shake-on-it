# Shake On It — Instagram launch plan

Status (Oct 2, 2026): designed, nothing posted or scheduled. Posting or scheduling waits for Robert's explicit OK.
Renders: `out/` (re-render with `node posts.js`; set `RESVG_PATH` if resvg isn't installed). Grid preview: `out/grid-preview.png`.

## Profile

| | |
|---|---|
| Handle | **@shakeonit.app** first choice. Fallbacks: @shakeonitapp, @getshakeonit. Check by hand: open instagram.com/<handle> logged in. "Sorry, this page isn't available" usually means it's free; then try to claim it. Grab the same handle on TikTok while you're there. |
| Name field | `Shake On It · friendly bets` (the name field is searchable, so the word "bets" belongs here) |
| Bio | `Friendly bets, on the record.`<br>`Bet a friend. They shake to accept. Settle on Venmo.`<br>`We never hold the money. 18+ · iPhone beta ↓` |
| Link | https://shake-on-it.shake-on-it.workers.dev/get (switch to the TestFlight public link when it exists) |
| Profile photo | The app icon: white Phosphor handshake on orange (`mobile/assets/icon.png`). It sits well inside the round crop. |
| Category | App page |

Highlights (covers in `out/cover-*.png`): **HOW** (the 4-step walkthrough + shake clip) · **BETS** (bet-of-the-week archive) · **PAID UP** (receipts) · **BETA** (how to get in, FAQ: "Do you hold money? No.").

## Content pillars

1. **Bet of the week**: one real (or reader-sent) bet as a poster: the bet in quotes, maker, taker, stakes, status. Prefer non-money stakes.
2. **Paid up**: receipts of settled bets. Celebrates paying, never shames losing.
3. **Trash talk**: real thread lines, only with written OK from everyone named. Otherwise use placeholder names.
4. **How it works**: steps, the shake, the record. Short code-rendered clips.
5. **Sports calendar**: Friday "bets to make this weekend" slate. The stakes are the joke (jerseys, wings, posting the L).

Rule for all five: nobody is shown losing, owing, or in the red. The leaderboard posts show "pays up" percentages, never net losses.

## Launch grid

The 9 posts are colored by grid position so the profile reads as a checkerboard (orange / ground / ink). Post them in number order, or swap only posts of the same color.

| # | Post | Color |
|---|---|---|
| 01 | Intro: mark + "Friendly bets, on the record." | orange |
| 02 | How it works (4 rows) | ground |
| 03 | "No shake, no bet." timestamp rows | orange |
| 04 | "We never touch the money." | ink |
| 05 | Bet of the week 001: "Miami wins the natty." | orange |
| 06 | Bets to make this weekend | ink |
| 07 | Trash talk, on the record | orange |
| 08 | Paid up: receipt | ground |
| 09 | Who pays up (friends-only board) | orange |

Instagram's profile grid now crops posts to 3:4. The posts are 4:5 (1080×1350) with 80px side margins, so nothing important is cut off.
Reels: turn off "Show in profile grid" if the option appears, or the checkerboard shifts. If it doesn't appear, post reels after the 9 are up.

## Two-week calendar (Mon Oct 5 – Sun Oct 18, 2026)

Times are ET. Default slot is 12:30 (the Counter slot); sports posts go up 9:00 Fri and 11:00 Sun.

| Date | Slot | Post | Caption |
|---|---|---|---|
| Mon 10/5 | 12:30 / 12:35 / 12:40 | 01, 02, 03 (lands as a full row) | 01: `Friendly bets, on the record. Shake On It is a ledger for bets between friends. Pick a friend, write the bet, they shake their phone to accept. iPhone beta: link in bio.`<br>02: `Four steps. The fourth one is the hard part.`<br>03: `A bet isn't a bet until they shake on it. Literally. Your friend shakes their phone and it goes on both tabs.` |
| Tue 10/6 | 12:30 | 04 | `We never hold a dollar. No deposits, no balance, no house. You settle on Venmo, in cash, or over dinner. We just keep the record so nobody "forgets."` |
| Wed 10/7 | 12:30 | Reel 1: "the shake" (see below) | `Send it. Shake it. It's on the record.` |
| Thu 10/8 | 12:30 | 05 | `Bet of the week 001. Stakes: dinner. Send us yours by DM and we'll feature the best one next Thursday.` |
| Fri 10/9 | 09:00 | 06 + Story poll "Your stakes this weekend? Wings / Jersey / $10" | `Weekend slate. Pick a game, pick a friend, pick something worse than money.` |
| Sat 10/10 | game day | Stories only: 2–3 bet-of-the-day stories, quiz sticker | — |
| Sun 10/11 | 11:00 | 07 | `Talk is cheap. Now it's on the record. (Shared with permission. Sam still owes a steak.)` |
| Mon 10/12 | 12:30 | 08 | `Monday is settle-up day. Every bet gets a receipt. Friendship: intact.` |
| Tue 10/13 | 12:30 | Reel 2: "Who pays up" board counting up | `The only leaderboard that matters: who actually pays.` |
| Wed 10/14 | 12:30 | 09 | `Friends-only board. Ranked by who pays what they owe, on time. Nobody gets shown in the red.` |
| Thu 10/15 | 12:30 | Bet of the week 002 (template 05, a DM'd bet) | `Bet of the week 002, sent in by @___ (with permission).` |
| Fri 10/16 | 09:00 | Weekend slate 002 (template 06) + Story poll | `Weekend slate 002. Loser picks the next restaurant.` |
| Sun 10/18 | 11:00 | Paid-up recap carousel: 3 receipts from the week (template 08) | `Week two in receipts. All paid.` |

Hashtags: 3–5 max (Instagram's cap is 5): `#friendlybets #sundayfootball #collegefootball #fantasyfootball #groupchat`. Rotate; never use #gambling, #sportsbetting, #betting, #parlay. Those tags put the account in a gambling bucket.

## Video (reuse the Counter pipeline)

Counter's clips render entirely in code (headless Edge frames + bundled ffmpeg, see `counter/brand/video/`). Same approach here, no filming:
- **Reel 1, "the shake"**: 8s. Post 03's layout; the rows fill in one at a time, then the mark shakes twice (a quick horizontal wobble) and STATUS flips to "Live." Add a phone-buzz sound.
- **Reel 2, "who pays up"**: 8s. Post 09's rows count up to their percentages, then a "Nobody in the red." end card.
Both render at 1080×1920 with the same fonts and colors. This needs Robert's go-ahead before I build it.

## Scheduling

Metricool, as with Counter: posts go in as drafts first and nothing auto-publishes until Robert says go. The PNGs need a public URL for Metricool to fetch (Counter used its Netlify site; here, the Cloudflare invite site can host `/ig/*.png`, which is a deploy, so it needs an OK too).

## Policy watch-outs

**Instagram**
- Organic posts about friendly bets are fine. Any **paid** promotion (boosting included) that's about gambling, including peer-to-peer bets with money, needs Meta's prior written permission. So **don't boost** anything until that's sorted, and never boost a post that shows dollar stakes. If a post ever gets boosted, use the non-money ones (dinner, jerseys).
- Never use: odds as a sales pitch, "win money", "cash out", "free bet", "bonus", "sportsbook", "parlay", "lock". Never imply money is made.
- Add an 18+ line to the bio. Don't target or feature anyone who might be under 18 (no high-school sports content).
- Trash-talk and bet posts need **written OK** from every real person named or shown. Keep the OK in a DM thread.
- Don't use league or team logos or game footage: placeholder matchups only ("Rivalry game", "Top-10 matchup"). Team names in a bet quote are fine.

**App Store** (matters for the listing and the review)
- Apple's guideline 5.3 covers real-money gaming. Shake On It never holds or moves money (Venmo is an outbound link), so frame the listing and the review notes as a **ledger/IOU tracker between friends**. Use that framing in the subtitle, the screenshots, and the reviewer notes. Expect questions anyway: have a short reviewer note ready that explains the flow and says no funds are held or transferred.
- Age rating: answer the questionnaire honestly. Most likely result is 17+ (for gambling themes). The ToS should say 18+.
- Keep "odds" out of the App Store screenshots and keywords. Lead with the shake, the record, and dinner stakes.
- The reserved slogan isn't used anywhere in this plan. It stays parked until Robert says so.
