-- Local disposable Supabase schema only; never apply remotely here.
create table public.finance_transaction_payment_parts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  transaction_id uuid not null,
  part_number smallint not null check (part_number between 1 and 5),
  payment_method text not null check (payment_method in ('account', 'card')),
  amount_cents bigint not null check (amount_cents > 0),
  account_id uuid,
  card_id uuid,
  created_at timestamptz not null default now(),
  unique (user_id, id),
  unique (user_id, transaction_id, part_number),
  foreign key (user_id, transaction_id)
    references public.finance_transactions(user_id, id) on delete restrict,
  foreign key (user_id, account_id)
    references public.finance_accounts(user_id, id) on delete restrict,
  foreign key (user_id, card_id)
    references public.finance_cards(user_id, id) on delete restrict,
  check (
    (payment_method = 'account' and account_id is not null and card_id is null)
    or (payment_method = 'card' and card_id is not null and account_id is null)
  )
);

alter table public.finance_transaction_payment_parts enable row level security;
alter table public.finance_transaction_payment_parts force row level security;
create policy transaction_payment_parts_select_own
  on public.finance_transaction_payment_parts for select
  to authenticated using (user_id = (select auth.uid()));
revoke all on public.finance_transaction_payment_parts from public, anon, authenticated, service_role;
grant select on public.finance_transaction_payment_parts to authenticated;

create or replace function public.validate_finance_transaction_payment_parts()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_user_id uuid;
  v_transaction_id uuid;
  v_type text;
  v_total bigint;
  v_count bigint;
  v_sum bigint;
begin
  if tg_table_name = 'finance_transactions' then
    v_user_id := coalesce(new.user_id, old.user_id);
    v_transaction_id := coalesce(new.id, old.id);
  else
    v_user_id := coalesce(new.user_id, old.user_id);
    v_transaction_id := coalesce(new.transaction_id, old.transaction_id);
  end if;

  select transaction_type, amount_cents into v_type, v_total
    from public.finance_transactions
    where user_id = v_user_id and id = v_transaction_id;
  if not found then return null; end if;

  select count(*), coalesce(sum(amount_cents), 0) into v_count, v_sum
    from public.finance_transaction_payment_parts
    where user_id = v_user_id and transaction_id = v_transaction_id;

  if v_type = 'expense' then
    if v_count < 1 or v_count > 5 or v_sum <> v_total then
      raise exception 'Expense payment parts must contain 1 to 5 parts summing exactly to the transaction total';
    end if;
  elsif v_count <> 0 then
    raise exception 'Only expense transactions may have payment parts';
  end if;
  return null;
end;
$$;

create constraint trigger finance_transaction_payment_parts_validate_transaction
  after insert or update on public.finance_transactions
  deferrable initially deferred for each row
  execute function public.validate_finance_transaction_payment_parts();
create constraint trigger finance_transaction_payment_parts_validate_parts
  after insert or update or delete on public.finance_transaction_payment_parts
  deferrable initially deferred for each row
  execute function public.validate_finance_transaction_payment_parts();

create or replace function public.prevent_finance_transaction_operation_changes()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'Finance transaction operation audit records are immutable';
end;
$$;
create trigger finance_transaction_operations_immutable
  before update or delete on public.finance_transaction_operations
  for each row execute function public.prevent_finance_transaction_operation_changes();
