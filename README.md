# QCS Team CRM

A team CRM for the Quantum Computing Society — a public, multi-user tool to track
partner organizations, contacts, collaborations, and (later) team availability and
tasks. Built to ship a usable product fast on a solid data model before adding AI.

## Stack

- **Next.js 16** (App Router) · TypeScript · Tailwind CSS
- **Supabase** (Postgres + Auth + Row Level Security)
- **Vercel** for deployment

> Next.js 16 renames Middleware to **Proxy** (`src/proxy.ts`). This and other
> Next 16 gotchas are written up in [`docs/NEXTJS-16-NOTES.md`](docs/NEXTJS-16-NOTES.md).

## Getting started

```bash
npm install
git config core.hooksPath .githooks   # enable the secret-blocking pre-commit hook
cp .env.example .env.local            # fill in your Supabase keys
npm run dev
```

Open http://localhost:3000 — you'll be redirected to `/login`.

### Supabase setup

1. Create a project at [supabase.com](https://supabase.com).
2. Run the SQL in `supabase/migrations/` in order (SQL Editor, or the Supabase CLI).
3. Put the project URL and `anon` key into `.env.local` (see `.env.example`).

## Security

This is a **public** repo, so the no-secrets discipline is enforced, not just trusted:

- `.env*` is gitignored (except `.env.example`).
- A committed pre-commit hook (`.githooks/pre-commit`) blocks any staged `.env` file or
  secret-shaped string (JWTs, `service_role` keys, Postgres URLs with inline passwords).
  Enable it once per clone: `git config core.hooksPath .githooks`.
- The `anon` key is browser-safe **only because RLS guards every table**
  (`supabase/migrations/0003_rls_policies.sql`).
- The `service_role` key and the database password are server-only and must never be
  committed or exposed.
- Habit still matters: run `git status` before each commit. A key pushed to a public repo
  is exposed instantly and must be rotated.

## Project layout

```
src/
  app/
    (auth)/login/        # login / sign-up (outside the auth guard)
    (dashboard)/         # protected app shell + pages
    auth/callback/       # email/OAuth code exchange
    auth/signout/        # POST sign-out
  lib/supabase/          # browser + server clients, proxy session refresh
  proxy.ts               # session refresh + route guard (Next 16 Proxy)
supabase/migrations/     # committed SQL schema (no data, no keys)
```

## Roadmap

- **Phase 0 — Foundation** ✅ auth, schema, RLS, protected dashboard shell.
- **Phase 1 — Context DB** — CRUD + temperature pipeline board + union-merge.
- **Phase 2 — Calendar & availability** — semester skeleton, patterns, solver.
- **Phase 3 — Tasks + optional AI** — workload view, opt-in tasks, BYO-key NL entry.
