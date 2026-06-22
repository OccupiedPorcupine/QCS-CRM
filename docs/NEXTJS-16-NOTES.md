# Next.js 16 — things that differ from older Next (and from most tutorials)

This project was scaffolded on **Next.js 16.2.9**. A couple of conventions changed
from the Next.js most guides (and most training data) assume. Documenting them here
so they don't trip up the next person — or the next AI agent.

## 1. Middleware is now "Proxy"

> Starting with Next.js 16, Middleware is renamed to **Proxy**. The functionality is
> the same. — Next.js docs (`node_modules/next/dist/docs/.../16-proxy.md`)

What this means concretely:

- The file is `src/proxy.ts`, **not** `src/middleware.ts`. A `middleware.ts` file is
  simply ignored — no error, it just silently never runs (which is the dangerous part,
  since our auth/session refresh and route guard live there).
- The exported function is `proxy` (named or default export), not `middleware`.
- The `config.matcher` export works exactly as before.

We use it for Supabase session refresh + redirecting unauthenticated users to `/login`
(`src/proxy.ts` → `src/lib/supabase/proxy.ts`).

## 2. Async request APIs

`cookies()` from `next/headers` is **async** and must be awaited:

```ts
const cookieStore = await cookies();
```

This is why `src/lib/supabase/server.ts` exports an `async function createClient()`.

## 3. Client components that need runtime env can't be statically prerendered

Our `/login` form is a client component whose Supabase browser client reads
`NEXT_PUBLIC_SUPABASE_*` env vars. During `next build`, Next tries to **prerender**
the page on the server; with no env present (e.g. a keyless CI build) that throws:

```
@supabase/ssr: Your project's URL and API key are required to create a Supabase client!
```

Fix used here: split the route into a server `page.tsx` that sets
`export const dynamic = "force-dynamic"` and renders the client `login-form.tsx`.
`force-dynamic` opts the route out of build-time prerendering, so a keyless build stays
green; Vercel supplies the env at request time in production.

## 4. Turbopack is the default build engine

`next build` runs on Turbopack by default in Next 16. We scaffolded with
`--no-turbopack` for create-next-app's own step, but builds still report
`▲ Next.js 16.2.9 (Turbopack)`. Nothing to do — just don't be surprised by it.

## How to check the source of truth

This Next version ships its own docs inside the package:

```
node_modules/next/dist/docs/01-app/
```

When something behaves unexpectedly, read those before assuming the old behaviour —
they match the installed version exactly, unlike anything online or in memory.
