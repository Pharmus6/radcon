# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Commands

```powershell
npm install
npm run dev        # next dev
npm run typecheck  # tsc --noEmit
npm run build
npm start
```

There is no test suite and no lint script; `npm run typecheck` and `npm run build` are the checks. Both `package-lock.json` and `pnpm-lock.yaml` exist (the README uses npm); `pnpm-workspace.yaml` exempts `next`/`@next/*` from pnpm's minimum-release-age rule.

## Project

Kurara is a Turkish-language site for a cosplay/event community, built with Next.js 16 App Router, React 19, Tailwind CSS 4 and shadcn (`base-nova` style on `@base-ui/react`, lucide icons). Imports use the `@/` alias. UI copy and metadata are in Turkish.

- `/` — the original event homepage (static components in `components/`, partnership form via Formspree).
- `/market` — "Kurara Pazar" catalog with search, filters, sort, pagination; `/market/[slug]` product detail.
- `/social` — community feed; `/social/[username]` profiles; `/social/notifications`.
- `/auth` — email/password sign-in/registration; `/auth/callback` handles Supabase email links; `/auth/update-password` for recovery.

## Supabase architecture

All Market/Social data lives in Supabase (Auth, Postgres, Storage). Only the public URL and publishable key are used (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, with `NEXT_PUBLIC_SUPABASE_ANON_KEY` as a fallback). **No service-role key is ever used**; authorization is enforced entirely by row-level security policies in the migrations.

Client factories — pick the right one:
- `lib/supabase.ts`
  - `createPublicSupabaseClient()` — sessionless server-side reads (used by `lib/market-data.ts`).
  - `createBrowserSupabaseClient()` — client components; **all mutations** (favorites, follows, likes, comments, posts, profile edits, auth) happen in `'use client'` components under `components/market` and `components/social` via this client. There are no Server Actions; the only route handler is `app/auth/callback/route.ts`.
  - `createSupabaseDiagnosticFetch` — wraps fetch to log Supabase REST failures with aggressive redaction (URLs, emails, tokens, keys, UUIDs, JSON values). Keep that redaction intact when touching logging.
- `lib/supabase-server.ts` — `createServerSupabaseClient()` (cookie-aware, for Server Components) and `getServerUser()` (treats a missing session as `user: null`, not an error).
- `lib/supabase-server-fetch.ts` — server-side fetch using an undici `Agent` that forces IPv4 DNS lookup; use `supabaseServerFetch` for any server-side Supabase client.
- `proxy.ts` — Next 16's replacement for middleware; refreshes auth cookies on `/social`, `/market`, `/auth` routes.

Every factory returns `null` when env vars are missing. Data functions then return `{ status: 'not-configured' }` and pages render a setup state — never fabricate placeholder products, posts or accounts.

Data access goes through Postgres RPCs rather than ad-hoc table queries: `search_market_products`, `get_market_categories`, `get_social_feed`, `get_public_profile`, `publish_social_post` (transactional post + media insert with server-side validation of type, size, max five files). `lib/market-data.ts` and `lib/social-data.ts` call these and convert storage paths into public URLs (buckets: `product-images`, `social-images`, `profile-images`).

`lib/database.types.ts` is maintained by hand (not generated). When changing the schema, add a new timestamped file in `supabase/migrations/` (never edit or rerun an applied migration), and update `database.types.ts` to match, including the `Functions` section for RPC signatures.

## Scope limits

Not implemented, and not to be presented as working: messaging, checkout/payments/orders, reviews, seller onboarding/listing management, moderation/admin tools, transactional email. Listings come only from the database; no seed products exist.
