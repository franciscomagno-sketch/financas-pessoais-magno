begin;

do $$
begin
  if to_regclass('public.finance_transaction_account_movements') is null then
    raise exception 'Finance transaction account movements table is missing';
  end if;

  if not exists (
    select 1
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'finance_transaction_account_movements'
      and c.relrowsecurity
      and c.relforcerowsecurity
  ) then
    raise exception 'Row-level security must be enabled and forced';
  end if;

  if not has_table_privilege('authenticated', 'public.finance_transaction_account_movements', 'SELECT') then
    raise exception 'Authenticated role must be able to read movements';
  end if;

  if has_table_privilege('authenticated', 'public.finance_transaction_account_movements', 'INSERT') then
    raise exception 'Authenticated role must not be able to insert movements directly';
  end if;

  if not exists (
    select 1 from pg_trigger
    where tgname = 'finance_transaction_account_movements_validate_transaction'
      and not tgisinternal
  ) or not exists (
    select 1 from pg_trigger
    where tgname = 'finance_transaction_account_movements_validate_movements'
      and not tgisinternal
  ) then
    raise exception 'Deferred movement validation triggers are missing';
  end if;
end;
$$;

rollback;
