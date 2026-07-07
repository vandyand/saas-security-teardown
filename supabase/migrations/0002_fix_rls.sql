-- 0002_fix_rls.sql — REMEDIATION (fixed branch)
--
-- Closes findings #1, #2, #3 and adds the update policy needed for the #6 fix.
-- The diff between this file's end-state and 0001 is the security audit.

-- ---------------------------------------------------------------------------
-- Helper: the caller's org_id, resolved WITHOUT triggering RLS.
--
-- A policy on `profiles` that itself selects from `profiles` recurses
-- infinitely (Postgres error 42P17). The standard fix is a SECURITY DEFINER
-- function that reads the row as its owner, bypassing RLS for this one lookup.
-- ---------------------------------------------------------------------------
create or replace function public.current_org_id()
  returns uuid
  language sql
  stable
  security definer
  set search_path = public
as $$
  select org_id from public.profiles where id = auth.uid();
$$;

-- --- #1: enable RLS on orgs and scope to the caller's own org --------------
alter table public.orgs enable row level security;
create policy "orgs: own org only"
  on public.orgs for select
  using (id = public.current_org_id());

-- --- #2: enable RLS on line_items and scope via the parent invoice --------
alter table public.line_items enable row level security;
create policy "line_items: own org only"
  on public.line_items for select
  using (
    invoice_id in (
      select id from public.invoices where org_id = public.current_org_id()
    )
  );

-- --- #3: replace the `using (true)` profiles policy with real ownership ----
drop policy "Profiles are viewable by authenticated users" on public.profiles;
create policy "profiles: own org only"
  on public.profiles for select
  using (org_id = public.current_org_id());

-- --- #6 (db side): allow a user to update ONLY their own profile row -------
--     (the route additionally restricts WHICH columns — see app/api/profile)
create policy "profiles: update own row"
  on public.profiles for update
  using (id = auth.uid())
  with check (id = auth.uid());

-- --- Tidy the two already-correct policies to use the same helper ---------
drop policy "Invoices are viewable within your org" on public.invoices;
create policy "invoices: own org only"
  on public.invoices for select
  using (org_id = public.current_org_id());

drop policy "Documents are viewable within your org" on public.documents;
create policy "documents: own org only"
  on public.documents for select
  using (org_id = public.current_org_id());
