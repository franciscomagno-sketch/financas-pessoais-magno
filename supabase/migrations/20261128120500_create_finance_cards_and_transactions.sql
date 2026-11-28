-- Local disposable Supabase schema only; never apply remotely here.
create table public.finance_cards (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id),
 name text not null check (length(btrim(name))>0), credit_limit_cents bigint not null check (credit_limit_cents>0),
 closing_day smallint not null check (closing_day between 1 and 31), due_day smallint not null check (due_day between 1 and 31),
 is_active boolean not null default true, created_at timestamptz not null default now(), unique(user_id,id)
);
create table public.finance_transactions (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id),
 transaction_type text not null check (transaction_type in ('income','expense','transfer','opening_balance','adjustment','card_payment')),
 amount_cents bigint not null check (amount_cents>0), description text not null check (length(btrim(description))>0),
 occurred_on date not null, status text not null default 'pending' check (status in ('pending','posted','cancelled')),
 category_id uuid, card_id uuid, created_at timestamptz not null default now(), unique(user_id,id),
 check (category_id is null or transaction_type in ('income','expense')),
 foreign key(user_id,category_id) references public.finance_categories(user_id,id) on delete restrict,
 foreign key(user_id,card_id) references public.finance_cards(user_id,id) on delete restrict
);
create table public.finance_transaction_operations (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id),
 idempotency_key uuid not null, authorization_id uuid not null, action text not null check (action in ('create','edit','cancel')),
 transaction_id uuid not null, request_payload jsonb not null, before_data jsonb, after_data jsonb not null,
 authorized_at timestamptz not null, executed_at timestamptz not null default now(),
 unique(user_id,idempotency_key), unique(user_id,authorization_id),
 foreign key(user_id,transaction_id) references public.finance_transactions(user_id,id) on delete restrict
);
alter table public.finance_cards enable row level security; alter table public.finance_cards force row level security;
alter table public.finance_transactions enable row level security; alter table public.finance_transactions force row level security;
alter table public.finance_transaction_operations enable row level security; alter table public.finance_transaction_operations force row level security;
create policy cards_select_own on public.finance_cards for select to authenticated using (user_id=(select auth.uid()));
create policy transactions_select_own on public.finance_transactions for select to authenticated using (user_id=(select auth.uid()));
revoke all on public.finance_cards,public.finance_transactions,public.finance_transaction_operations from public,anon,authenticated,service_role;
grant select on public.finance_cards,public.finance_transactions to authenticated;