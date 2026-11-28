-- Isolated branch schema only. This migration must never be applied remotely without explicit approval.
create table public.finance_transaction_account_movements (
  user_id uuid not null references auth.users(id),
  transaction_id uuid not null,
  movement_number integer not null check (movement_number > 0),
  account_id uuid not null,
  direction text not null check (direction in ('credit', 'debit')),
  amount_cents bigint not null check (amount_cents > 0),
  created_at timestamptz not null default now(),
  primary key (user_id, transaction_id, movement_number),
  foreign key (user_id, transaction_id)
    references public.finance_transactions(user_id, id) on delete restrict,
  foreign key (user_id, account_id)
    references public.finance_accounts(user_id, id) on delete restrict
);

create index finance_transaction_account_movements_account_idx
  on public.finance_transaction_account_movements (user_id, account_id, transaction_id);

alter table public.finance_transaction_account_movements enable row level security;
alter table public.finance_transaction_account_movements force row level security;
create policy finance_transaction_account_movements_select_own
  on public.finance_transaction_account_movements for select to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.finance_transaction_account_movements from public, anon, authenticated, service_role;
grant select on public.finance_transaction_account_movements to authenticated;

create or replace function public.validate_finance_transaction_account_movements()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_transaction_id uuid;
  v_transaction public.finance_transactions%rowtype;
  v_count bigint;
  v_credits numeric;
  v_debits numeric;
  v_distinct_accounts bigint;
begin
  if tg_table_name = 'finance_transactions' then
    if tg_op = 'DELETE' then
      v_user_id := old.user_id;
      v_transaction_id := old.id;
    else
      v_user_id := new.user_id;
      v_transaction_id := new.id;
    end if;
  elsif tg_op = 'DELETE' then
    v_user_id := old.user_id;
    v_transaction_id := old.transaction_id;
  else
    v_user_id := new.user_id;
    v_transaction_id := new.transaction_id;
  end if;

  select * into v_transaction
  from public.finance_transactions t
  where t.user_id = v_user_id and t.id = v_transaction_id;
  if not found then
    return null;
  end if;

  select count(*),
         coalesce(sum(m.amount_cents) filter (where m.direction = 'credit'), 0),
         coalesce(sum(m.amount_cents) filter (where m.direction = 'debit'), 0),
         count(distinct m.account_id)
    into v_count, v_credits, v_debits, v_distinct_accounts
  from public.finance_transaction_account_movements m
  where m.user_id = v_user_id and m.transaction_id = v_transaction_id;

  if v_transaction.transaction_type in ('income', 'opening_balance') then
    if v_count <> 1 or v_credits <> v_transaction.amount_cents or v_debits <> 0 then
      raise exception 'Income and opening-balance transactions require exactly one matching account credit'
        using errcode = '23514';
    end if;
  elsif v_transaction.transaction_type = 'transfer' then
    if v_count <> 2 or v_credits <> v_transaction.amount_cents
       or v_debits <> v_transaction.amount_cents or v_distinct_accounts <> 2 then
      raise exception 'Transfers require distinct source and destination accounts with matching debit and credit'
        using errcode = '23514';
    end if;
  elsif v_transaction.transaction_type = 'adjustment' then
    if v_count <> 1 or (v_credits <> v_transaction.amount_cents and v_debits <> v_transaction.amount_cents) then
      raise exception 'Adjustments require exactly one matching account movement'
        using errcode = '23514';
    end if;
  elsif v_transaction.transaction_type = 'card_payment' then
    if v_count < 1 or v_credits <> 0 or v_debits <> v_transaction.amount_cents then
      raise exception 'Card payments require account debits summing to the payment total'
        using errcode = '23514';
    end if;
  elsif v_count <> 0 then
    raise exception 'This transaction type cannot have account movements'
      using errcode = '23514';
  end if;

  return null;
end;
$$;

revoke all on function public.validate_finance_transaction_account_movements() from public, anon, authenticated, service_role;
create constraint trigger finance_transaction_account_movements_validate_transaction
  after insert or update on public.finance_transactions
  deferrable initially deferred
  for each row execute function public.validate_finance_transaction_account_movements();
create constraint trigger finance_transaction_account_movements_validate_movements
  after insert or update or delete on public.finance_transaction_account_movements
  deferrable initially deferred
  for each row execute function public.validate_finance_transaction_account_movements();
