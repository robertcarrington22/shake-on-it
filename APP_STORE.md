# Shake On It: App Store submission kit

> **Nov 12, 2026: 1.0 was rejected under 5.3.4 (real-money gambling).** Apple saw dollar stakes, odds ("risk $10 to win $25"), spreads, and the Venmo button.
> 1.0.1 (build 4) removes all of that behind `FEATURES.money = false` in `mobile/src/lib/features.ts`.
>
> - Name: "Shake On It: Friend Challenges". Subtitle: "Challenge friends to anything".
> - The copy, keywords, and review notes in App Store Connect are the source of truth now: no $, Venmo, odds, or wager. The sections below are the old 1.0 text.
> - Screenshots are in `store/screenshots/`, 1242x2688, uploaded to the 6.5" slot.
> - Never turn money back on over the air. It needs gambling licences, an Organization developer account, geofencing, and a new review.


Everything to paste into App Store Connect, plus the answers to Apple's questionnaires.

---

## 1. App information

| Field | Value |
|---|---|
| Name | Shake On It |
| Subtitle (30 max) | Friendly bets, on the record |
| Bundle ID | com.robertcarrington.shakeonit |
| Primary category | Social Networking |
| Secondary category | Lifestyle |
| Privacy Policy URL | https://shake-on-it.shake-on-it.workers.dev/privacy/ |
| Support URL | https://shake-on-it.shake-on-it.workers.dev/support/ |
| Marketing URL | (leave blank) |
| Copyright | 2026 Robert Carrington |

Not Sports, and never Casino or Games. The category should match what the app is: a social ledger between friends.

## 2. Description

**Promotional text (170 max)**
Bet your friends on anything, from the big game to who finishes the marathon. Shake on it, keep the record, settle up.

**Description**
Shake On It keeps your friendly bets honest.

Pick a friend from your contacts, write the bet, set the stakes, and send it. They shake their phone to accept. From then on it's on the record for both of you: who said what, what's on the line, and who owes whom.

• Bet on anything: games, races, dares, who's right about the movie.
• Even stakes or uneven ones. "You risk $10 to win $25."
• Money or something else: dinner, a round, 50 push-ups.
• Friends not on the app? They get a text and can accept or pass from the link.
• When it's settled, the app says who owes what and opens Venmo with the amount filled in.
• Public bets show up for friends to watch and talk trash. Private bets stay between the two of you.
• A friends-only leaderboard for bragging rights.

Shake On It never holds, moves, or takes a cut of anyone's money. It's the record. You settle up with each other directly.

**Keywords (100 max, comma-separated, no spaces)**
`friendly bet,bet tracker,wager,friends,bet with friends,ious,venmo,trash talk,challenge,dare,ledger`

## 3. Age rating questionnaire (expect 17+)

| Question | Answer | Why |
|---|---|---|
| Cartoon or fantasy violence | None | |
| Realistic violence | None | |
| Profanity or crude humor | Infrequent/Mild | User trash talk |
| Mature/suggestive themes | None | |
| Horror/fear themes | None | |
| Medical/treatment info | None | |
| Alcohol, tobacco, drug use or references | Infrequent/Mild | "Round of drinks" stakes |
| Simulated gambling | None | Nothing is simulated. It records real bets between friends; see note |
| Sexual content/nudity | None | |
| Contests | Infrequent/Mild | Friends leaderboard |
| **Gambling** (real-money) | **No** | The app never accepts, holds, or pays out money |
| Unrestricted web access | No | |
| User-generated content | Yes | Comments, bet text, names, photos. We have report, block, a slur filter, and 24h moderation |
| Messaging and chat | Yes | Comments on bets |

The answers calculate to 13+, so use **Override to Higher Age Rating → 18+** (the Terms require 18+).

**Never answer Simulated Gambling with anything but None.** On Oct 6, 2026 the first submission was auto-blocked because it said "Frequent": Apple won't review simulated-gambling apps from individual developer accounts (organization only). Nothing in the app is simulated; it records real bets settled outside the app.

## 4. App Privacy ("nutrition label")

Tracking: **No.** No data is used to track people across apps or websites.

| Data type | Collected | Linked to user | Used for |
|---|---|---|---|
| Phone number | Yes | Yes | App functionality (sign-in, friends finding you) |
| Name | Yes | Yes | App functionality |
| Photos (profile photo) | Yes | Yes | App functionality |
| Contacts | Yes | No (matched, not stored) | App functionality |
| User content: other (bets, comments) | Yes | Yes | App functionality |
| Other user contact info (Venmo username) | Yes | Yes | App functionality |
| Device ID (push token) | Yes | Yes | App functionality |
| Location, health, financial info, browsing, search, purchases, diagnostics | No | | |

## 5. App Review notes (paste into "Notes")

> Shake On It is a social ledger for friendly bets between people who already know each other (they pick each other from their phone contacts). **It does not facilitate real-money gambling**: the app never accepts, holds, transfers, or pays out money, takes no fee or cut, and sets no odds for users. Stakes are just text the two friends agree on (for example "$20" or "loser buys dinner"). When a bet is settled, the app shows who owes whom. If the winner has added a Venmo username, a button opens the Venmo app with the amount filled in, and the payment happens entirely inside Venmo between the two people. Users must be 18+ (stated at sign-up and in the Terms).
>
> **Groups:** friends can form private groups. A bet can be shown only to one group, or "thrown out" to the group so the first member to shake takes it (it becomes an ordinary 1v1 between those two people). Groups have a chat. Same rule throughout: the app never holds or moves money.
>
> **User-generated content safeguards (Guideline 1.2):** users agree to Terms with zero tolerance for objectionable content at sign-up. Every comment and group chat message has a "···" button (also long-press) to report it or block its author; group owners can delete any message in their group. Profiles have "···" to report or block. Spectators can tap "Report this bet". Reported comments are hidden immediately for the reporter. Blocked users can't bet, follow, or see each other's comments. A server-side filter rejects hate slurs. New reports send an immediate push notification to the moderator, and reports are reviewed within 24 hours.
>
> **Account deletion (5.1.1(v)):** Settings (tap your photo on Home) → Delete account.
>
> **Sign-in:** phone number + text code. Demo account for review:
> Phone: **(202) 555-0123**, code: **123456** (a test number; no text is sent, so enter the code directly)
> The demo account has sample bets with a second test user so every screen has content.
>
> **Permissions:** Contacts are used only to show which of your contacts are on the app (numbers are matched on the server and not stored). Motion is used for "shake your phone to accept a bet". Camera and Photos are for the profile picture. Notifications are for bet updates.

## 6. Screenshots (6.9" iPhone, 1320×2868; also accepts 6.5")

1. Home: "Jake owes you $20." with the tab (the hook)
2. New bet → stakes with **Create odds** ("you risk $10 to win $25")
3. Review poster (orange) before sending
4. Bet page with trash talk
5. Friends feed
6. Leaderboard

Caption ideas: "Bet your friends on anything" · "Set the odds" · "Shake on it" · "Talk trash" · "Know who owes who".
(The slogan "Bet your friends, not the book" stays unused until Robert says so.)

## 7. Before you press Submit

- [ ] Apple Developer approved
- [x] Reviewer test number added in Supabase (Auth → Sign In / Providers → Phone → Test phone numbers: `12025550123=123456`, valid until Apr 30, 2027)
- [ ] Reviewer account seeded with sample bets (Claude does this after the test number exists)
- [ ] Production build uploaded via `eas build -p ios --profile production --auto-submit`
- [ ] App icon final (from the logo session)
- [ ] Screenshots uploaded
- [ ] Support email confirmed (currently robertcarrington22@gmail.com on the public support/privacy/terms pages)

## 8. Version numbers

The number people see in the App Store is `version` in `mobile/app.json`. The build number (1, 2, 3…) counts up on its own on every EAS build (`appVersionSource: remote` + `autoIncrement`).

| Change | Version | How it ships |
|---|---|---|
| Launch | **1.0.0** (build 3, submitted Oct 5, 2026) | App Review |
| Bug fixes that need a new build | 1.0.1, 1.0.2… | new build + App Review |
| New features that need a new build | 1.1.0, 1.2.0… | new build + App Review |
| Big redesign / paid tier | 2.0.0 | new build + App Review |
| JS-only changes (most of our work) | **no change** | EAS Update to both channels, no review |

**Only bump `version` in the same commit as the next native build.** `runtimeVersion` follows `version` (`policy: appVersion`), so bumping it early makes every OTA update target a runtime no installed phone has, and updates silently stop reaching people on the current version. Bump → build → submit, then OTA updates for the new version go out on its runtime.

Update messages name what changed, e.g. `--message "1.0.0: Grip pay-up rating"`.
