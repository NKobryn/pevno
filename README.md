# Певно (Pevno)

A live quiz that scores how well you know what you know.

In most quiz games the fastest finger wins. Here speed gives nothing: after every answer a player stakes on their own confidence, and after the game sees what they know, what they guessed, and what they only thought they knew.

| Stake              | Right | Wrong |
| ------------------ | ----: | ----: |
| Guessing           |   +50 |     0 |
| I think so         |   +80 |   −30 |
| I know it for sure |  +100 |  −100 |

The numbers make honesty the best strategy: "I think so" pays off from a 50% chance of being right, "for sure" from about 78%.

![A game with bots: the host's screen and a player's phone side by side](docs/images/demo.gif)

**Play it: <https://pevno.vercel.app>.** "Спробувати з ботами" starts a game with six bots, no account needed. The first visit after a break may take up to a minute while the free server wakes up.

| After a question                                       | After the game                                             |
| ------------------------------------------------------ | ---------------------------------------------------------- |
| ![Answers, stakes and leaders](docs/images/answer.png) | ![The podium and the knowledge map](docs/images/final.png) |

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
- The timer, the last answer and the host's click may all end a question at once. A Lua script in Redis checks and changes the turn in one step, so only the first one does.
- After the game every answer lands in one of four squares: knowledge, luck, a gap, or false certainty. A player gets their own map and what to repeat; the host sees the group's, starting with the question that deceived the most people.
- A finished game is saved to PostgreSQL as one report, apart from the quiz, so changing or deleting the quiz does not rewrite history.
- Points are never stored, only counted from the answers (`scoring.ts`), so nothing can be added twice.
- The right answer does not reach a phone before the question is over.
- Every message carries the whole screen: whoever missed one is right again after the next.
- Joining is one Lua script too: of two equal names only the first gets in, and exactly 100 people fit even if more come at once.
- An answer can be repeated safely: the server returns the one it already has, so a lost reply does not leave a phone stuck.
- Whoever has just disappeared counts as present for five seconds, so a blink of the network costs nobody a question. After that the game stops waiting for them.
- After a restart of the API the phones return by themselves, and the first one starts the timer again: its end is kept in Redis.
- Each connection has a budget of events (a token bucket), and each host a number of new games per hour.
- The demo is an ordinary game: bots answer through the same code as people, and the phone beside the host's screen is the real page for players.
- Free hosting sleeps when nobody comes. The site says so, waits for the API to wake up and goes on by itself.
- Pictures are shrunk in the browser and checked by their first bytes on the server.
- Countdowns use the server's clock (`clock:read`): clocks on phones differ.
- `/api/health` is 200 only when both PostgreSQL and Redis answer.

## Launch

Vercel, Render and Neon, all on free plans: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Checks

| Command                | What it checks                                                           |
| ---------------------- | ------------------------------------------------------------------------ |
| `npm run lint`         | Lint and types                                                           |
| `npm test`             | Unit tests                                                               |
| `npm run test:e2e`     | The API with real stores, then the site in a desktop and a phone browser |
| `npm run load -- 100`  | A whole game with 100 virtual players against a running API              |
| `npm run format:check` | Formatting                                                               |
