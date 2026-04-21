# Splitwiser

A private Splitwise clone for two people. Next.js + Vercel Postgres + Tailwind, free to host.

## Features

- Add / edit / delete expenses with 50-50 or custom split
- Add / edit / delete settlement payments
- Running balance calculated server-side in SQL (scales to any history size)
- Merged activity feed (expenses + payments) with Splitwise-style category icons
- Import historic data from a Splitwise CSV export (transactional, de-duplicating)
- Rename both users and change currency from a Settings screen (no redeploy)
- Mobile-friendly PWA — installable to home screen on both phones
- Single shared password; HMAC-signed auth cookie verified at the edge

## Setup

### 1. Provision the database
You can share an existing Vercel Postgres (tables live in a `splitwiser` schema, so they won't collide) or create a new one on the Hobby plan.

- Vercel project → **Storage** → open your Postgres (or **Create Database** → Neon / Supabase / Vercel Postgres; all work).
- Open the **Query** tab and paste the contents of [`db/schema.sql`](db/schema.sql), then Run. This creates the schema, seeds users Matt and Becky, and initialises a `currency = USD` setting.

### 2. Link this repo to Vercel and pull env vars
```bash
npm install
npx vercel link               # pick the Vercel project that owns the Postgres DB
npx vercel env pull .env.local
```

### 3. Add the two auth secrets to `.env.local`
```bash
node -e "console.log(require('bcryptjs').hashSync('your-shared-password', 10))"
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
Paste into `.env.local`:
```
AUTH_PASSWORD_HASH=$2a$10$...
AUTH_COOKIE_SECRET=...hex...
```

### 4. Run it
```bash
npm run dev
```
Open http://localhost:3000 → pick Matt or Becky → enter the shared password.

## Deploy

1. Push this repo to GitHub.
2. In Vercel, import the repo (use the same project the Postgres DB belongs to, or a new one that shares it via integration).
3. Add `AUTH_PASSWORD_HASH` and `AUTH_COOKIE_SECRET` in Project Settings → Environment Variables. The `POSTGRES_*` vars are injected automatically by the integration.
4. Deploy.
5. On each phone: open the URL → share menu → **Add to Home Screen**.

## Importing historic Splitwise data

1. Splitwise: group → Settings → **Export as spreadsheet** (CSV).
2. App home → **Import CSV**.
3. Upload. The preview shows "X new, Y already in database" and greys out duplicates. Confirm to commit (all rows insert in a single transaction — partial failures roll back).

Re-importing the same file inserts zero duplicates because each row is fingerprinted by a `source_hash`.

## Customising

- **Rename users** and **change currency**: Home → Settings. Changes take effect immediately; no redeploy.
- **Change shared password**: regenerate `AUTH_PASSWORD_HASH` locally and update the env var on Vercel (and `.env.local`). Redeploy.

## Project layout

- `app/` — App Router pages and route handlers
  - `app/settings` — rename users + pick currency
  - `app/settlement/[id]` — edit/delete payment
  - `app/expense/[id]` — edit/delete expense
  - `app/import` — CSV import with dup detection + transactional commit
- `lib/users.ts` — edge-safe user IDs + types
- `lib/auth-core.ts` — edge-safe HMAC sign/verify (used by middleware)
- `lib/auth.ts` — server-side helpers (`getCurrentUser`, `requireUser` that redirects)
- `lib/db.ts` — Vercel Postgres client + `getUserNames()` / `getSettings()` (both cached per request)
- `lib/balance.ts` — single net-balance computed in SQL
- `lib/money.ts` — cents helpers + `fmtMoney(cents, currency)`
- `lib/categories.ts` — Splitwise-style category → emoji map
- `lib/csv.ts` — Splitwise CSV parser (cents output)
- `lib/date.ts` — `todayLocal()` so the date default isn't UTC
- `db/schema.sql` — one-time DB setup
- `middleware.ts` — verifies the cookie HMAC at the edge; unsigned/expired → redirect or 401
- `public/manifest.json` + `icon.svg` — PWA install metadata

## Money handling

All money is stored and passed across the wire as **integer cents**. Conversion to/from dollar strings happens only in the UI (`lib/money.ts`). This eliminates floating-point drift when summing hundreds of imported rows.
