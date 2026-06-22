---
tags:
  - qcs-crm
  - conventions
title: QCS CRM — Project Conventions
type: reference
---

# QCS CRM — Project Conventions

How we write code in this repo, going forward. Our baseline is the
**[Oracle / Sun Java Code Conventions](https://www.oracle.com/java/technologies/javase/codeconventions-contents.html)**.
This is a TypeScript/Next.js project, not Java, so this doc carries the *spirit* of
those conventions across to TS, React, and SQL, and calls out every place we
deliberately deviate. When something here is silent, fall back to the Oracle
convention and apply the obvious translation.

> **Why Java conventions on a TS codebase?** They are strict, battle-tested, and
> opinionated about the things that actually cause friction — naming, structure,
> comments, declarations. Inheriting them gives us one consistent rulebook instead
> of per-file taste.

---

## 1. Source file structure

Oracle: *beginning comment → package/imports → declarations.* Our translation, per file:

1. `"use client"` / `"use server"` directive when needed (must be the very first line).
2. A short block comment stating the file's responsibility, when not obvious from the name.
3. Imports, grouped and ordered: external packages → `@/` aliases → relative paths.
4. The declarations (one primary export per file where practical).

- One primary concept per file (Oracle: roughly one top-level class per file).
- Keep files focused; the portfolio value lives in small, readable `lib/` modules.

## 2. Indentation, spacing, line length

| Topic | Oracle Java | This repo |
|---|---|---|
| Indent unit | 4 spaces | **2 spaces** (Prettier/Next default) — *deliberate deviation* |
| Line length | 80 chars | **80 chars** — kept |
| Tabs | avoid / 8-wide | no hard tabs |
| Blank lines | separate logical sections | same |

The indentation width is the **only** intentional break from Oracle, because the
entire JS/TS ecosystem (Prettier, ESLint, Next) assumes 2. Everything else holds.

## 3. Naming (Oracle, applied to TS)

- **Types / classes / interfaces / React components:** `UpperCamelCase`
  (`PipelineBoard`, `PartnershipCard`, `TemperatureBadge`).
- **Functions / methods / variables:** `lowerCamelCase`, verbs for functions
  (`createClient`, `updateSession`, `findFreeSlots`).
- **Constants** (module-level, truly constant): `UPPER_SNAKE_CASE` (`NAV`, `MAX_RETRIES`).
- **React hooks:** `useThing` (`useUser`).
- **Booleans:** read as predicates — `isAdmin`, `hasKey`, `canEdit`.
- **Files:** components `PascalCase.tsx`; non-component modules `kebab-case.ts`
  (`login-form.tsx` is the client sub-component of a route — lowercase is fine for
  route-private files); route files keep Next's required names (`page.tsx`,
  `layout.tsx`, `route.ts`, `proxy.ts`).
- **No abbreviations** except the well-known ones (`id`, `url`, `db`, `rls`).

### SQL / database naming

- Tables and columns: `snake_case`, tables **plural** (`organizations`, `calendar_events`).
- Enums: `snake_case` type name, `snake_case` values (`partnership_temperature`).
- Migration files: `NNNN_short_description.sql`, zero-padded, applied in order.
- Primary keys: `id uuid`; foreign keys: `<singular>_id` (`organization_id`).

## 4. Braces, statements, declarations

- **K&R / Oracle brace style:** opening brace on the same line, closing brace on its
  own line. (Prettier enforces this — don't fight it.)
- Always use braces for `if`/`for`/`while`, even single statements.
- One declaration per line. Prefer `const`; use `let` only when reassigned; never `var`.
- Declare at first use, not at the top of the scope (modern TS, not 1990s C).
- One statement per line.

## 5. Comments (Oracle's four kinds, translated)

- **Doc comments** → TSDoc (`/** ... */`) above exported functions/types whose contract
  isn't self-evident. Document *why* and *invariants*, not the obvious *what*.
- **Block comments** (`/* ... */` or a `//` paragraph) for explaining a non-trivial
  approach — e.g. the two-pass availability solver, the union-merge re-parenting.
- **Single-line / trailing** `//` for local clarifications.
- Comments earn their place: prefer self-documenting names; comment the surprising.
  The Supabase/Next files already model this (e.g. the proxy "don't run code between
  createServerClient and getUser()" note).

## 6. TypeScript specifics (beyond Oracle)

- `strict` mode stays on; no `any` without a written reason. Prefer `unknown` + narrowing.
- Type inference where it reads clearly; explicit types on exported/public signatures.
- No non-null `!` except where an invariant is already proven (env vars validated at
  the edge, post-guard `user`).
- `async`/`await` over raw `.then()` chains.
- Server vs. client boundary is sacred: secrets and the `service_role` key live only in
  server modules and route handlers — never imported into a `"use client"` file.

## 7. Project structure & layering

```
src/
  app/          # routes only — thin; delegate logic to lib/
    (auth)/     # public routes (outside the guard)
    (dashboard)/# protected routes (behind the proxy guard)
    auth/       # callback + signout route handlers
  lib/          # the real logic: pure, commented, testable
    supabase/   # client / server / proxy
supabase/
  migrations/   # committed SQL, applied in order
context/        # specs, plan, ADRs, this doc
docs/           # engineering notes (e.g. Next 16 gotchas)
```

- **Keep route files thin.** Domain logic (merge, availability solver, temperature
  rules) belongs in `lib/` as pure functions — that's the part worth reviewing and
  testing.
- Architectural decisions are recorded as ADRs in `context/` (`0001-…`, `0002-…`).
  A decision that changes structure gets a new ADR, not a silent edit.

## 8. Git & security conventions

- **Commits:** imperative subject, Conventional-Commits prefix
  (`feat:`, `fix:`, `chore:`, `docs:`, `refactor:`). Body explains *why*.
- **Branching:** never commit straight to `main` for non-trivial work; branch first.
- **Public repo = enforced no-secrets:** `.env*` is gitignored (except `.env.example`);
  the `.githooks/pre-commit` hook blocks staged env files and secret-shaped strings.
  Enable per clone: `git config core.hooksPath .githooks`. Run `git status` before
  every commit anyway.
- Schema and migrations are committed (no data, no keys). Keys live only in
  `.env.local` and Vercel env.

## 9. Formatting & linting are the source of truth

Where this doc and the tooling disagree on mechanical formatting, **the tooling wins**
— run it, don't hand-format. `npm run lint` (ESLint) and Prettier defaults encode
sections 2 and 4. This doc governs the things tools can't check: naming intent,
structure, comments, and layering.
