# Kurara

Kurara is the existing Next.js App Router site for the Kurara cosplay and event
community. Its event homepage remains at `/`. The shared navigation connects the
homepage with Kurara Pazar at `/market` and the community feed at `/social`.

## Stack

- Next.js 16 App Router, React 19 and TypeScript
- Tailwind CSS 4 and the existing Kurara brand assets and styles
- Supabase Auth, Postgres and Storage for account, marketplace and social data
- Vercel Analytics and the existing Formspree partnership form

## Supabase setup

1. Create a Supabase project and copy its project URL and **publishable** key
   (the legacy anon key is also accepted) into a local `.env.local` file using
   [.env.example](./.env.example) as a template. These are public client keys;
   never add a service-role key to the browser or a `NEXT_PUBLIC_` variable.
2. Apply once
   [`supabase/migrations/20261028000000_marketplace_foundation.sql`](./supabase/migrations/20261028000000_marketplace_foundation.sql)
   using the Supabase SQL editor or the Supabase CLI. It creates the shared
   profiles, marketplace catalog and favorites, social posts, follows, likes,
   comments, badges and notifications; enables row-level security; seeds
   categories and search synonyms; and configures public image buckets and
   profile/feed queries.
3. Apply
   [`supabase/migrations/20261029000000_social_media_support.sql`](./supabase/migrations/20261029000000_social_media_support.sql)
   after the foundation migration. It extends the existing `social-images`
   bucket and `post_images` table for video attachments and adds transactional
   post publishing with server-side media type, size and five-file validation.
   Ensure the Supabase project's global Storage upload limit allows 100 MiB
   videos. Do not rerun the foundation migration on an existing database.
4. Configure Supabase Auth email verification and password recovery. Add the
   deployed site URL and the local development URL to Supabase Auth's allowed
   redirect URLs. Use the existing `/auth/callback` route for email links.
5. Add genuine seller listings and images only after seller onboarding,
   moderation and listing-management flows are available. The database does not
   seed fictional products. Without Supabase configuration, Market and Social
   show setup states rather than fabricated accounts, posts or products.

The Next.js proxy refreshes Supabase Auth cookies. Database changes are made
through Supabase with row-level security; no service-role key is used by the
application. The migration's policies restrict profile, post, follow, like,
comment, favorite and image changes to their authorized owners.

## Current features and limitations

- **Homepage and navigation:** the existing event homepage and its section
  links remain available alongside the shared, responsive Market and Social
  navigation.
- **Market:** public catalog search, category/price/condition filters,
  relevance/newest/price sorting, pagination, product details, seller profile
  links and authenticated product favorites. Public listings come from the
  configured database; there is no listing administration or seller onboarding
  UI yet.
- **Social:** Supabase email/password registration, sign-in and password
  recovery; a paginated community feed; public profile pages with posts,
  public listings and badges; post creation with up to five authorized image
  and video uploads;
  following, likes, comments, and private activity notifications. These routes
  require a configured Supabase project and real user accounts.
- **Not available:** private messaging, checkout, payments, orders, reviews,
  moderation/admin tools, and transactional email are not implemented.
  Contact and purchase actions are not represented as working features. A
  compatible payment provider, seller/payout model, moderation process and
  policy review are needed before commerce can be enabled.

Supabase and deployment fees are separate. Review each provider's current usage
limits and pricing before commercial launch; free development tiers do not
imply unlimited or free commercial operation. Privacy, consumer-protection,
tax and payment obligations require independent review.

## Development and deployment

```powershell
npm install
npm run dev
npm run typecheck
npm run build
npm start
```

Deploy as a Node.js Next.js application (Vercel is supported). Set the two
Supabase public environment variables in the deployment environment and apply
the migration to that environment's database. Do not use a static export for
the database-backed routes.
