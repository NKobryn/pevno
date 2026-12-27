# Певно (Pevno)

A live quiz that scores how well you know what you know.

In most quiz games the fastest finger wins. Here speed gives nothing: after every answer a player stakes on their own confidence, and after the game sees what they know, what they guessed, and what they only thought they knew.

| Stake              | Right | Wrong |
| ------------------ | ----: | ----: |
| Guessing           |   +50 |     0 |
| I think so         |   +80 |   −30 |
| I know it for sure |  +100 |  −100 |

The numbers make honesty the best strategy: "I think so" pays off from a 50% chance of being right, "for sure" from about 78%.

> **Status:** the foundation is ready. The quiz editor, the lobby and the live game come next.

## Run it

You need Node.js 22+ and Docker.

```bash
npm install
npm run dev
```

The first run creates `.env` and starts PostgreSQL and Redis. Then open <http://localhost:3200>.

## How it is built

```
browser ──HTTP──────▶ Next.js   apps/web   :3200
   └─────WebSocket──▶ NestJS    apps/api   :4200 ──▶ Redis       games being played
                                                └──▶ PostgreSQL  quizzes and results
```

- `packages/contract` holds the types of the WebSocket events. Both sides import them, so changing an event breaks the build until both follow.
- Countdowns will use the server's clock (`clock:read`): clocks on phones differ.
- `/api/health` is 200 only when both PostgreSQL and Redis answer.

## Checks

| Command                | What it checks                                                           |
| ---------------------- | ------------------------------------------------------------------------ |
| `npm run lint`         | Lint and types                                                           |
| `npm test`             | Unit tests                                                               |
| `npm run test:e2e`     | The API with real stores, then the site in a desktop and a phone browser |
| `npm run format:check` | Formatting                                                               |
