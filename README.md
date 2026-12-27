# Певно (Pevno)

A live quiz that scores how well you know what you know.

In most quiz games the fastest finger wins. Here speed gives nothing: after every answer a player stakes on their own confidence, and after the game sees what they know, what they guessed, and what they only thought they knew.

| Stake              | Right | Wrong |
| ------------------ | ----: | ----: |
| Guessing           |   +50 |     0 |
| I think so         |   +80 |   −30 |
| I know it for sure |  +100 |  −100 |

The numbers make honesty the best strategy: "I think so" pays off from a 50% chance of being right, "for sure" from about 78%.

> **Status:** you can write quizzes and gather players in a lobby. The live game itself comes next.

## Run it

You need Node.js 22+ and Docker.

```bash
npm install
npm run dev
```

The first run creates `.env`, starts PostgreSQL and Redis and creates the tables. Then open <http://localhost:3200>.

To join from real phones in the same Wi-Fi, run `npm run dev:phone` instead and open the address it prints: on a phone `localhost` is the phone itself.

### Sign-in with Google and GitHub (optional)

Without keys there is still the guest mode. To show the buttons, create an OAuth app with the callback `http://localhost:3200/auth/github/callback` (or `/google/`) and put its id and secret into `.env`.

## How it is built

```
browser ──HTTP──────▶ Next.js   apps/web   :3200
   └─────WebSocket──▶ NestJS    apps/api   :4200 ──▶ Redis       games being played
                                                └──▶ PostgreSQL  quizzes and results
```

- `packages/contract` holds the types of the WebSocket events and the rules of a finished question. Both sides import them, so changing one breaks the build until both follow.
- The editor saves by itself. Every save names the version it started from, so a forgotten tab gets a conflict instead of overwriting newer work.
- Authors can start as guests; when they sign in, their quizzes move to the account. The session token stays in an `httpOnly` cookie, and the database keeps only its hash.
- A game takes a copy of the quiz, so editing it changes nothing for those who play. Games live in Redis and disappear by themselves after six hours.
- A player gets a secret key, kept by the phone. After sleep or a lost network the same player comes back instead of a new one. Who is online is never stored: open connections are the only truth.
- Two equal names at the same moment: `HSETNX` lets in only the first.
- Pictures are shrunk in the browser and checked by their first bytes on the server.
- Countdowns will use the server's clock (`clock:read`): clocks on phones differ.
- `/api/health` is 200 only when both PostgreSQL and Redis answer.

## Checks

| Command                | What it checks                                                           |
| ---------------------- | ------------------------------------------------------------------------ |
| `npm run lint`         | Lint and types                                                           |
| `npm test`             | Unit tests                                                               |
| `npm run test:e2e`     | The API with real stores, then the site in a desktop and a phone browser |
| `npm run format:check` | Formatting                                                               |
