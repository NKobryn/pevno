# Deployment

| Part              | Platform | Plan  | Config in this repo                      |
| ----------------- | -------- | ----- | ---------------------------------------- |
| PostgreSQL        | Neon     | Free  | none, just a connection string           |
| API and Redis     | Render   | Free  | [`render.yaml`](../render.yaml)          |
| Web app (Next.js) | Vercel   | Hobby | [`vercel.json`](../apps/web/vercel.json) |

```
browser ──HTTP──────▶ Vercel (Next.js) ──▶ Render (NestJS) ──▶ Neon (PostgreSQL)
   └─────WebSocket──────────────────────▶ Render (NestJS) ──▶ Render Key Value (Redis)
```

## 1. Neon

Create a project `pevno`, region Frankfurt. Copy the **direct** connection string: turn "Connection pooling" off, because migrations take locks that do not work through a pooler.

## 2. Render

1. **New > Blueprint**, pick this repository.
2. `DATABASE_URL`: the string from Neon. `CORS_ORIGIN`: the address of the site, for example `https://pevno.vercel.app`; correct it after step 3 if Vercel gives another one.
3. `https://<service>.onrender.com/api/health` answers `"status":"ok"`.

## 3. Vercel

1. **Add New > Project**, pick this repository, **Root Directory** `apps/web`.
2. `NEXT_PUBLIC_API_URL`: `https://<service>.onrender.com`, without `/api`.
3. Deploy.

## 4. Sign-in with Google and GitHub (optional)

Guests can do everything, so this can wait. Create OAuth apps with the callbacks `https://<site>/auth/google/callback` and `https://<site>/auth/github/callback`, and add `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` on Render.

## Limits of the free plans

- Render sleeps after 15 minutes without requests or WebSocket messages and needs up to a minute to wake. The site says so and goes on by itself. A game never puts it to sleep: every connection answers pings.
- The free Redis keeps nothing on disk. If Render restarts it, the games being played are lost; quizzes and results are in PostgreSQL.
- Render gives 750 hours a month for all free services together.
