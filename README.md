# Shake On It

Friend challenges, on the record. Pick a friend from your contacts, write the challenge and what's on the line (dinner, a round, 50 push-ups), and they shake their phone to accept. It stays on both your records until one of you calls it and the other confirms.

Submitted to the App Store as **Shake On It: Friend Challenges** (1.0.2, TestFlight build out now).

> **No money, by design.** Version 1.0 had dollar stakes, odds, and a Venmo hand-off. App Review rejected it under guideline 5.3.4 (real-money gambling), so 1.0.1 moved all of that behind one feature flag, `FEATURES.money = false` in [`mobile/src/lib/features.ts`](mobile/src/lib/features.ts), and the shipped app is challenges only. Some docs in `mobile/` and `dev-dashboard/` still describe the 1.0 design.

| Folder | What it is |
|---|---|
| [`mobile/`](mobile/) | The phone app (Expo SDK 57, React Native, Expo Router). Setup and go-live steps are in [mobile/README.md](mobile/README.md). |
| [`invite-site/`](invite-site/) | One static page that friends who aren't on the app open from the bet text. They can accept or pass right there. |
| [`dev-dashboard/`](dev-dashboard/) | The control room: architecture, backend, database, live health, screens, runbook. |
| [`archive/`](archive/) | The first web prototype, kept for reference. |

**Backend:** Supabase project `shake-on-it` (`zqbqjphxcxgomlmnahza`). All tables are locked down, and the app talks to the database only through server functions, which keep phone numbers on the server.

## Run it

```bash
cd mobile
cp .env.example .env
npm install
npx expo start
```

Scan the QR code with Expo Go. `.env.example` starts in demo mode: any number works, and the code is `123456`.
