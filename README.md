# Shake On It

Friendly bets, on the record. Pick a friend from your contacts, write the bet, they shake their phone to accept, and it sits on both your tabs until it's paid.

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
