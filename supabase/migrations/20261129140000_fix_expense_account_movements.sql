-- Isolated branch only. Replaces the validator used by the existing deferred triggers.
create or replace function public.validate_finance_transaction_account_movements()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_user_id uuid;
  v_transaction_id uuid;
  v_transaction public.finance_transactions%rowtype;
  v_count bigint;
  v_credits numeric;
  v_debits numeric;
  v_accounts bigint;
  v_parts bigint;
  v_part_cents bigint;
begin
  if tg_table_name = 'finance_transactions' then
    if tg_op = 'DELETE' then v_user_id := old.user_id; v_transaction_id := old.id;
    else v_user_id := new.user_id; v_transaction_id := new.id; end if;
  elsif tg_op = 'DELETE' then
    v_user_id := old.user_id; v_transaction_id := old.transaction_id;
  else v_user_id := new.user_id; v_transaction_id := new.transaction_id;
  end if;

  select * into v_transaction from public.finance_transactions t
  where t.user_id = v_user_id and t.id = v_transaction_id;
  if not found then return null; end if;

  select count(*), coalesce(sum(m.amount_cents) filter (where m.direction = 'credit'),0),
    coalesce(sum(m.amount_cents) filter (where m.direction = 'debit'),0),
    count(distinct m.account_id)
  into v_count, v_credits, v_debits, v_accounts
  from public.finance_transaction_account_movements m
  where m.user_id = v_user_id and m.transaction_id = v_transaction_id;

  if v_transaction.transaction_type in ('income','opening_balance') then
    if v_count <> 1 or v_credits <> v_transaction.amount_cents or v_debits <> 0 then
      raise exception 'Income and opening balance require one matching account credit' using errcode='23514';
    end if;
  elsif v_transaction.transaction_type = 'transfer' then
    if v_count <> 2 or v_credits <> v_transaction.amount_cents or v_debits <> v_transaction.amount_cents or v_accounts <> 2 then
      raise exception 'Transfer movements do not balance' using errcode='23514';
    end if;
  elsif v_transaction.transaction_type = 'adjustment' then
    if v_count <> 1 or (v_credits <> v_transaction.amount_cents and v_debits <> v_transaction.amount_cents) then
      raise exception 'Adjustment requires one matching account movement' using errcode='23514';
    end if;
  elsif v_transaction.transaction_type = 'card_payment' then
    if v_count < 1 or v_credits <> 0 or v_debits <> v_transaction.amount_cents then
      raise exception 'Card payment account debits do not match total' using errcode='23514';
    end if;
  elsif v_transaction.transaction_type = 'expense' then
    select count(*), coalesce(sum(p.amount_cents),0) into v_parts, v_part_cents
    from public.finance_transaction_payment_parts p
    where p.user_id = v_user_id and p.transaction_id = v_transaction_id and p.payment_method = 'account';
    if v_count <> v_parts or v_credits <> 0 or v_debits <> v_part_cents then
      raise exception 'Expense account movements must match account-paid payment parts (transaction %, account-paid parts %, account-paid cents %, movement count %, credit cents %, debit cents %)', v_transaction_id, v_parts, v_part_cents, v_count, v_credits, v_debits using errcode='23514';
    end if;
  elsif v_count <> 0 then
    raise exception 'This transaction type cannot have account movements' using errcode='23514';
  end if;
  return null;
end;
$$;
revoke all on function public.validate_finance_transaction_account_movements() from public, anon, authenticated, service_role;
