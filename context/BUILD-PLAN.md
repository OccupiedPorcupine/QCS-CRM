---
tags:
  - qcs-crm
  - plan
  - build
title: QCS Team CRM — Build Plan
type: plan
---
> [!note] Scope
> Build plan for the **team CRM only** — the public, multi-user tool. The private president-only tool is out of scope here. Companion docs: [[SPEC]] (full internal spec), [[TEAM-SPEC]] (team-facing), [[CONTEXT]] (glossary), and ADRs [[0001-shared-and-personal-layers]], [[0002-two-databases]], [[0003-availability-model]].

This plan turns the spec into an ordered build. Each phase ends with something that runs and is worth committing. The ordering honours the original priority: ship something usable fast, on a solid data model, before adding AI.

## Stack & repo

- **Next.js (App Router) + Supabase + Vercel.** TypeScript, Tailwind.
- **One repo, public** (`github.com/OccupiedPorcupine/QCS-CRM`). Code + schema committed; secrets never committed. Because the repo is public, the no-secrets discipline is not optional — anything pushed is world-readable the instant it lands.
- Secrets live in `.env.local` (gitignored) and Vercel's env settings — two places, neither is git.
- The Supabase `anon` key is browser-safe *because RLS guards the tables*; the `service_role` key and the DB password are server-only and never committed.
- The schema lives in `supabase/migrations/` as committed SQL — showable (no data, no keys), and a portfolio signal in itself.

> [!warning] The rule that prevents disaster — enforced, not just remembered
> `.env*` is gitignored (except `.env.example`), **and** a committed pre-commit hook (`.githooks/pre-commit`) blocks any staged `.env` file or secret-shaped string before it can land. Enable it once per clone with `git config core.hooksPath .githooks`. On a public repo a leaked key is exposed the moment you push and must be rotated — the hook is the safety net; `git status` before committing is still the habit.

---

## Phase 0 — Foundation
*Goal: the rails. Logins work, the schema exists, nothing visible yet.*

- [ ] Scaffold Next.js (App Router, TypeScript, Tailwind).
- [ ] Create the Supabase project; wire up the two clients (browser + SSR server client reading auth from cookies).
- [ ] `.gitignore`, `.env.example` (names only), `README.md`. First commit — check `git status` first.
- [ ] Auth: login page, Supabase auth callback route, session-refresh middleware.
- [ ] Route groups: `(auth)` outside the guard, `(dashboard)` behind it with the sidebar shell.
- [ ] Migration `0001_init.sql`: `organizations`, `partnerships`, `contacts`, `events` tables.
- [ ] Migration `0003_rls_policies.sql`: RLS on every table — the real access boundary.
- [ ] Roles: `admin` (exec) and `member`. Admin governs team-level settings.
- [ ] Deploy to Vercel, env vars in Vercel settings. Confirm a logged-in blank dashboard loads.

**Done when:** a team member can register, log in, and see an empty protected dashboard on the live URL.

---

## Phase 1 — Context database *(the "usable fast" milestone)*
*Goal: a real CRM with no AI. This alone is worth showing.*

- [ ] CRUD for organizations, partnerships, contacts, events.
- [ ] **Pipeline board**: partnerships grouped by temperature (`hot` / `warm` / `in_talks` / `cold` / `dormant`). `TemperatureBadge`, `PartnershipCard`, `PipelineBoard`.
- [ ] Partnership detail page: its events (each at its own lifecycle stage — `idea` / `planning` / `confirmed` / `done` / `cancelled`) and its contacts.
- [ ] **Merge** (`lib/merge.ts`): manual select two rows → union multi-valued fields (emails, phones, notes — keep everything), user picks survivor for single-valued fields, **re-parent all children** onto the survivor. Re-parenting is the core; orphaning children is a bug.
- [ ] No duplicate-blocking on entry, no fuzzy detection — entry is never gated.

**Done when:** the team can record every club, contact, and collaboration, and see relationship health on one board. Tag this a release — it's the resume-ready core.

---

## Phase 2 — Calendar & availability *(the highest-value team feature)*
*Goal: find meeting times without back-and-forth messaging.*

- [ ] Migration `0002_tasks_calendar.sql`: `calendar_events`, `patterns`, semester-skeleton tables.
- [ ] **Semester skeleton**: weeks 1–13 + reading/midterm breaks, defined once by admin, inherited by all.
- [ ] **Pattern editor** (`PatternEditor.tsx`): drag-on-grid weekly busy pattern, per-week deselect, class-schedule preset. Produces faceless busy-blocks.
- [ ] **Calendar events**: one-off dated things, placed by dragging (`CalendarGrid.tsx`).
- [ ] **Availability solver** (`lib/availability.ts`): skeleton + patterns + events → free slots. Two-pass — "free in a normal week", then check the specific date for one-offs.
- [ ] Calendar is a *visibility* tool: no invites, RSVPs, or time-zone handling.

**Done when:** anyone can answer "when is everyone free for a meeting?" without sending a single message.

---

## Phase 3 — Tasks + optional AI
*Goal: lightweight coordination + a convenience layer.*

- [ ] Tasks: assignee + due date minimum, optionally tied to a partnership/event. **Opt-in** — not forced.
- [ ] **Workload view** (`WorkloadView.tsx`) as the primary "who's doing what" screen: per-member open count, due-this-week, overdue. Calendar grid stays the secondary tab.
- [ ] Task due-dates render on the calendar as **markers**, not time-blocks.
- [ ] **Optional AI** (`api/ai/route.ts`): bring-your-own-key natural-language task entry ("meeting photography club Thursday to plan the exhibition" → fills fields). No key → manual entry. The CRM is fully functional with no AI. Key is never stored.

**Done when:** members who want task-tracking have it, and the tool works completely for those who don't.

---

## What goes on the resume

The portfolio strength isn't the UI — it's `lib/`: the union-merge that re-parents children, the skeleton-plus-patterns availability solver, and the temperature model. Keep these pure, commented, and testable. A reviewer reading `0003_rls_policies.sql` and `lib/availability.ts` sees real domain modelling and access-control competence, which is the part that signals you can build a real system rather than follow a tutorial.

## Open questions (carry forward from spec §6)
- Exact role/permission matrix (who edits what) — decide during Phase 0.
- Contact-edit policy on shared records: append-only notes vs. overwrite. Leaning append-only for context, overwrite for cheap structured fields.

## Suggested commit milestones
1. End of Phase 0 — `chore: foundation, auth, schema`
2. End of Phase 1 — tag `v0.1` — the usable core CRM
3. End of Phase 2 — tag `v0.2` — availability & calendar
4. End of Phase 3 — tag `v0.3` — tasks & optional AI
