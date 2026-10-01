# Shake On It

Friendly bets, on the record, with your friends watching.

- **Make a bet.** In four steps: pick someone from your contacts, write the bet, set the stakes (even, or different odds: "you risk $25 to win $10"), then review and send.
  - **Timing is optional.** It's a line on the review screen that defaults to "whenever it happens", with quick picks (tonight, this weekend, this month, this season, this year) or your own words ("after the Super Bowl").
  - **Public or private** is chosen on the review screen too.
- **Accept it.** The other person shakes their phone (or holds a button) to accept. Anyone not on the app gets a text with an invite link.
- **Settle it.** Either side calls the result and the other confirms. The loser pays, by Venmo or otherwise, and the winner confirms they got it.
- **Social.** Follow friends, scroll a feed of their public bets, watch a bet to hear when it's settled, and trash-talk on any bet.

## What's where

- **App:** Expo SDK 57 + Expo Router. Screens are in `src/app/`.
- **Backend:** Supabase project `shake-on-it` (`zqbqjphxcxgomlmnahza`).
- **Invite page:** a single static file, `../invite-site/index.html`.
- **Identity:** your phone number (E.164 digits, no `+`). Bets point at the other person's number, so you can bet someone before they join.
- **Phone privacy:** social reads go through functions that never return phone numbers.

## Run it now (demo mode)

`.env` has `EXPO_PUBLIC_DEMO=1`. Start the app:

```bash
npx expo start
```

Scan the QR code with Expo Go.

- **Sign in:** any number works, and the code is `123456`.
- **What's in the demo:** sample friends, public bets between them, trash talk, and an uneven bet (your Miami vs. Clyde one).
- **Friends act on their own:** they shake, confirm, and reply a few seconds after you do something, with local notifications.
- **Incoming bet:** about 25 seconds after you sign in, Marcus sends you a new bet.

## Going live: steps that need your accounts

1. **Texting for sign-in.**
   - In Supabase, go to Authentication → Sign In / Providers → Phone and turn it on: https://supabase.com/dashboard/project/zqbqjphxcxgomlmnahza/auth/providers
   - Add your Twilio or Twilio Verify credentials.
   - Optionally add test numbers with fixed codes.
   - Then set `EXPO_PUBLIC_DEMO=0`.
2. **Push notifications.** Real push needs an Expo project and a development build, because Expo Go can't receive remote pushes.
   ```bash
   npx eas-cli@latest login
   ```
   ```bash
   npx eas-cli@latest init
   ```
   ```bash
   npx eas-cli@latest build --profile development --platform android
   ```
   iOS builds also need an Apple Developer account ($99/year). After `init`, the app picks up the project ID on its own. The server already sends:
   - a push on every bet step (new bet, shook, called, confirmed, disputed, paid, reminders)
   - a push to people who follow you
   - a push to watchers when a bet settles
   - a daily 10am ET sweep: settle-day prompts, unanswered bets, and unpaid debts every 3 days
3. **Invite links.**
   - Deploy `../invite-site/` to any static host (Netlify Drop, Cloudflare Pages, Vercel).
   - Set `EXPO_PUBLIC_INVITE_URL` to that URL.
   - Once the app is in the stores, fill in the App Store / Play Store links at the top of the page's script.
4. **Venmo.** Nothing to set up. Users add their username on their profile. Venmo has no public API for person-to-person payments, so the app opens Venmo pre-filled and the winner still confirms receipt.

## Rules the server enforces

Every write goes through a Postgres function that checks who's asking and what state the bet is in:
- Only the person challenged can shake.
- Only the other side can confirm a call.
- The loser marks it paid, and the winner confirms.
- Either side can make a bet private. Making it public needs the maker, before the bet is answered.

A public bet becomes visible only after both people have shaken.

## Phone numbers never leave the server

- **No direct reads.** The `bets` and `profiles` tables can't be read directly by signed-in or anonymous users.
- **Phone-free functions.** The app reads through functions (`my_bets`, `people`, `my_profile`, `feed`, `bet_view`, `user_profile`) that strip numbers. Every bet action returns a phone-free result too.
- **The only numbers you ever get back** are your own, plus a number you picked from your own contacts for a bet you made, which is needed to text the invite.
- **Names from your contacts** still work, because the app matches people against your address book on the phone.
- **Live updates** come from `bet_events`, which holds no numbers. Bet rows are no longer broadcast.
- **No typing numbers.** Invites and bets pick people only from your synced contacts, searchable by name. Nobody types a phone number.

## Known follow-ups

- **Comments refresh by polling.** The bet page re-checks comments every 8 seconds rather than updating live.
