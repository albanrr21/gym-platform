# Gym Platform

A web app for gyms, where many gyms share one app. Each gym has its own name, colors, members and rankings.

**Live:** https://gym-platform-eight.vercel.app (The database is switched off, so sign-in doesn't work at the moment.)

![Gym Platform homepage with the headline "Train smarter. Track everything."](docs/home.jpg)

## What it does

- **Workout log:** weight, reps and effort (RPE) for every set, with exercise search and GIFs
- **Progress:** charts for volume, workouts per week and strength
- **Leaderboard:** members of the same gym, ranked by volume and consistency
- **AI report:** an AI model reads the training history and points out fatigue, stalled lifts and next steps
- **AI chat:** training, nutrition and gym admin modes
- **Many gyms:** on a custom domain, each gym gets its own subdomain

## What I built

I designed and built the whole app on my own: the pages, the API, the database, the login across gym subdomains and the AI features.

## Built with

Next.js, React, TypeScript, Tailwind CSS, Supabase, OpenAI, Recharts, Turborepo and Vitest.

## Run it

Needs Node.js 20.9 or newer, pnpm 9 and a Supabase project.

```bash
pnpm install
cp apps/web/.env.example apps/web/.env.local   # then fill in your keys
pnpm dev
```

Open http://localhost:3000, or http://elite.localhost:3000 for a gym called "elite".

For the database, run the files in `supabase/migrations/` in the Supabase SQL editor, in number order, then `supabase/seed.sql` for two sample gyms.

Database files 7 to 9 are missing at the moment. Without them, a new setup can't save workouts, saved exercises or workout templates.

Checks: `pnpm test`, `pnpm lint`, `pnpm type-check` and `pnpm build`.

## Who can see what

Members can only read and change their own workouts and AI reports. They share only their name and totals, on their own gym's leaderboard. These rules are in the database, in `supabase/migrations/0010_access_rules.sql`.

To check them yourself, start Docker and run `pnpm test:rules`. It attacks a local test database as a member of one of two gyms.

Sign-up is open: anyone can join any gym with a new account.

<details>
<summary>Settings and gym addresses</summary>

| Variable | What it is |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase public key |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service key, only for the server |
| `OPENAI_API_KEY` | For the AI report and chat |
| `RAPIDAPI_KEY` | For the exercise search (ExerciseDB) |
| `ROOT_DOMAIN`, `NEXT_PUBLIC_ROOT_DOMAIN` | Your own domain. Leave blank locally and on `*.vercel.app` |

- **On your own domain or localhost**, each gym has a subdomain, such as `elite.example.com`.
- **On `*.vercel.app`**, subdomains aren't possible. Members use the gym of their account, and sign up with a link such as `/register?gym=elite`.

</details>
