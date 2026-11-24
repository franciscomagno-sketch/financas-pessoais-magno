-- Migration reviewed against the read-only Etapa 1 schema export.
-- The export came from a different Supabase project and is a technical reference only.
-- This migration is not applied by creating this file.

create table public.finance_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  name text not null,
  account_type text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint finance_accounts_user_id_id_key unique (user_id, id),
  constraint finance_accounts_name_check
    check (length(btrim(name)) > 0),
  constraint finance_accounts_account_type_check
    check (account_type = any (array['checking'::text, 'savings'::text, 'cash'::text, 'meal_voucher'::text]))
);

alter table public.finance_accounts enable row level security;
alter table public.finance_accounts force row level security;

create policy finance_accounts_select_own
  on public.finance_accounts
  for select
  to authenticated
  using (user_id = (select auth.uid()));

revoke all privileges on table public.finance_accounts
  from public, anon, authenticated, service_role;
grant select on table public.finance_accounts to authenticated;
