# Practice Portal — a Vibe-Coded SaaS Teardown

I let an AI scaffold a realistic multi-tenant B2B SaaS — a client portal for
professional firms — the way thousands of teams are shipping software today.
Then I audited it like a senior engineer. It had **eight** ways to leak one
firm's data to another. This repo is the proof: the vulnerable app, a
reproducible exploit for every finding, and the fixed branch.

> ⚠️ **Everything here is intentionally vulnerable and seeded with fake data.**
> It runs against a throwaway database. Don't reuse this code; read the
> [`fixed`](../../tree/fixed) branch for how it should look.

**The teardown writeup (start here):** the full narrative — what the AI
shipped, the exploit, why it passes a casual test, and the fix — lives at
[vandykeportfolio.com](https://vandykeportfolio.com) (project: *The Vibe-Coded
SaaS Teardown*).

- `vulnerable` branch (this one / `main`): the app as it shipped.
- `fixed` branch: every hole patched + regression tests that prove tenant
  isolation holds. **The diff is the audit:** `git diff main..fixed`.

## Why this matters (Supabase + RLS in one paragraph)

Supabase exposes your Postgres database *directly to the browser* via a public
"anon" key. Anyone can literally run `select * from invoices` from the client.
**Row-Level Security (RLS)** — policies attached to each table that filter which
rows a caller may see — is the *only* thing isolating Firm A from Firm B. A
single missing or sloppy policy is a data breach. Six of the eight findings
below are RLS or auth-boundary mistakes.

## The 8 findings

| # | Finding | Severity | Mechanism |
|---|---------|----------|-----------|
| 1 | RLS never enabled on `orgs` | Critical | anon key enumerates every tenant firm |
| 2 | Child table `line_items` has no policy | Critical | invoices are locked; their line items aren't → side-door leak |
| 3 | Policy uses `using (true)` on `profiles` | Critical | looks locked; any logged-in user reads every org's users |
| 4 | Service-role key shipped to the browser | Critical | `NEXT_PUBLIC_…` bakes an RLS-bypassing key into the JS bundle |
| 5 | Admin API has no server-side role check | High | `/admin` hides the UI; `/api/admin/*` doesn't check role |
| 6 | Server trusts client input (mass assignment) | High | `PATCH /api/profile {"role":"admin"}` self-escalates |
| 7 | Storage bucket is public | High | private KYC/patient files readable by URL, no auth, no expiry |
| 8 | PII over-exposure via `select('*')` | Medium | `/api/team` returns SSNs & internal notes the UI never shows |

## Run it locally

Requires Docker (for local Supabase), Node ≥ 18.

```bash
npm install
supabase start                       # boots local Postgres, Auth, Storage
cp .env.example .env.local           # then paste keys from `supabase status -o env`
npm run db:reset                     # applies migrations
npm run db:seed                      # two firms of fake data
npm run dev                          # http://localhost:3000
```

Seeded logins (password `Password123!`):

| Firm | Role | Email |
|------|------|-------|
| Ledgerline CPA (accounting) | admin | `dana@ledgerline.test` |
| Ledgerline CPA | member | `sam@ledgerline.test` |
| Willowbrook Care (healthcare) | admin | `nora@willowbrook.test` |
| Willowbrook Care | member | `raj@willowbrook.test` |

## Reproduce the exploits

With the app running:

```bash
npm run exploit
```

`exploits/run-all.mjs` runs all eight using only what an attacker has — the
public anon key, an ordinary login, and the app's own endpoints — and writes
`exploits/output/results.json`. Each is < 20 lines; read them, they're the
point.

## Layout

```
supabase/migrations/0001_init.sql   schema + the (deliberately broken) RLS
scripts/seed.mjs                    two tenants of fake data + public bucket
lib/supabase/                       anon client, admin client, and the leaky #4 client
app/api/{team,admin/revenue,profile} the auth-boundary findings (#5,#6,#8)
exploits/run-all.mjs                reproducible proof for all 8
tests/ (fixed branch)               regression tests: Firm B cannot read Firm A
```
