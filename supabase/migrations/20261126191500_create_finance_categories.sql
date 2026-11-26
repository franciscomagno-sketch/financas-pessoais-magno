-- Category storage for the isolated minimal-app branch.
-- This migration is applied only by the local disposable Supabase CI workflow.
create table public.finance_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  name text not null,
  category_type text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint finance_categories_user_id_id_key unique (user_id, id),
  constraint finance_categories_name_check check (length(btrim(name)) > 0),
  constraint finance_categories_type_check check (category_type in ('income', 'expense'))
);

create unique index finance_categories_name_per_owner_type_key
  on public.finance_categories (user_id, category_type, lower(btrim(name)));

alter table public.finance_categories enable row level security;
alter table public.finance_categories force row level security;

create policy finance_categories_select_own
  on public.finance_categories
  for select
  to authenticated
  using (user_id = (select auth.uid()));

revoke all privileges on table public.finance_categories
  from public, anon, authenticated, service_role;
grant select on table public.finance_categories to authenticated;
