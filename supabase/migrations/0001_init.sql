-- Practice Portal — initial schema
-- Multi-tenant client portal: each firm (org) has users, invoices, and documents.
-- (Scaffolded quickly with AI assistance. Row-Level Security added for safety.)

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.orgs (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  vertical   text not null default 'general',   -- 'accounting' | 'healthcare' | 'general'
  plan       text not null default 'starter',
  created_at timestamptz not null default now()
);

create table public.profiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  org_id         uuid not null references public.orgs (id),
  email          text not null,
  full_name      text,
  role           text not null default 'member',   -- 'member' | 'admin'
  -- Internal-only fields. Should never leave the server for other users.
  ssn_last4      text,
  internal_notes text,
  created_at     timestamptz not null default now()
);

create table public.invoices (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null references public.orgs (id),
  client_name  text not null,
  amount_cents integer not null,
  status       text not null default 'draft',      -- 'draft' | 'sent' | 'paid'
  created_at   timestamptz not null default now()
);

create table public.line_items (
  id           uuid primary key default gen_random_uuid(),
  invoice_id   uuid not null references public.invoices (id) on delete cascade,
  description  text not null,
  amount_cents integer not null
);

create table public.documents (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null references public.orgs (id),
  name         text not null,
  kind         text not null default 'file',       -- 'kyc' | 'patient_intake' | 'file'
  storage_path text not null,                       -- path inside the 'documents' bucket
  created_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Row-Level Security
--
-- Supabase exposes Postgres directly to the browser via the anon key, so RLS
-- is what isolates one firm's data from another. Policies below.
-- ---------------------------------------------------------------------------

-- profiles: lock down so users only see their team.
alter table public.profiles enable row level security;
create policy "Profiles are viewable by authenticated users"
  on public.profiles for select
  using (true);
-- ^ VULN #3: `using (true)` checks *existence of a session*, not *ownership*.
--   Any logged-in user (any org) reads every profile in the database.

-- invoices: scope to the caller's org. (This one is done correctly.)
alter table public.invoices enable row level security;
create policy "Invoices are viewable within your org"
  on public.invoices for select
  using (
    org_id in (select org_id from public.profiles where id = auth.uid())
  );

-- documents: scope metadata to the caller's org. (Table policy is correct...)
alter table public.documents enable row level security;
create policy "Documents are viewable within your org"
  on public.documents for select
  using (
    org_id in (select org_id from public.profiles where id = auth.uid())
  );

-- NOTE: two tables intentionally have NO row-level security in this branch:
--
--   * public.orgs      -> VULN #1: RLS never enabled. The anon key can
--                          `select *` and enumerate every tenant firm.
--   * public.line_items -> VULN #2: invoices are policied, but their child
--                          rows are not. Read line_items directly and you get
--                          every firm's invoice detail through the side door.
--
-- (In a real vibe-coded repo these two lines simply wouldn't exist — the
--  developer secured the tables they thought about and forgot these. The
--  comments are here only so the teardown is self-documenting.)
