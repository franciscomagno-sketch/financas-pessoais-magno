\set ON_ERROR_STOP on
begin;

insert into auth.users (id, aud, role, email)
values
  ('11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated', 'account-mutation-one@example.invalid'),
  ('22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated', 'account-mutation-two@example.invalid')
on conflict (id) do nothing;

insert into public.finance_accounts (id, user_id, name, account_type)
values
  ('44444444-4444-4444-8444-444444444444', '11111111-1111-4111-8111-111111111111', 'Original Test Account', 'checking'),
  ('55555555-5555-4555-8555-555555555555', '22222222-2222-4222-8222-222222222222', 'Foreign Test Account', 'cash');

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
do $$
declare
  updated jsonb;
  retried jsonb;
  deactivated jsonb;
  deactivate_retry jsonb;
  update_key uuid := '66666666-6666-4666-8666-666666666666';
  deactivate_key uuid := '77777777-7777-4777-8777-777777777777';
begin
  updated := public.mutate_finance_account(
    '44444444-4444-4444-8444-444444444444', 'update', 'Renamed Test Account', 'savings', update_key
  );
  if updated->>'status' <> 'updated'
    or updated->'account'->>'name' <> 'Renamed Test Account'
    or updated->'account'->>'account_type' <> 'savings' then
    raise exception 'account update did not return the expected result';
  end if;

  retried := public.mutate_finance_account(
    '44444444-4444-4444-8444-444444444444', 'update', 'Renamed Test Account', 'savings', update_key
  );
  if retried->>'status' <> 'already_applied'
    or retried->'account'->>'name' <> 'Renamed Test Account' then
    raise exception 'update retry was not idempotent';
  end if;

  begin
    perform public.mutate_finance_account(
      '44444444-4444-4444-8444-444444444444', 'update', 'Conflicting Name', 'savings', update_key
    );
    raise exception 'conflicting idempotency key was accepted';
  exception when unique_violation then
    null;
  end;

  begin
    perform public.mutate_finance_account(
      '55555555-5555-4555-8555-555555555555', 'deactivate', null, null,
      '88888888-8888-4888-8888-888888888888'
    );
    raise exception 'cross-user account mutation was accepted';
  exception when no_data_found then
    null;
  end;

  deactivated := public.mutate_finance_account(
    '44444444-4444-4444-8444-444444444444', 'deactivate', null, null, deactivate_key
  );
  if deactivated->>'status' <> 'deactivated'
    or (deactivated->'account'->>'is_active')::boolean is distinct from false then
    raise exception 'account deactivation did not return an inactive account';
  end if;

  deactivate_retry := public.mutate_finance_account(
    '44444444-4444-4444-8444-444444444444', 'deactivate', null, null, deactivate_key
  );
  if deactivate_retry->>'status' <> 'already_applied'
    or (deactivate_retry->'account'->>'is_active')::boolean is distinct from false then
    raise exception 'deactivation retry was not idempotent';
  end if;

  if (select count(*) from public.finance_accounts) <> 1 then
    raise exception 'RLS did not isolate the authenticated user accounts';
  end if;
end;
$$;

reset role;
do $$
begin
  if not exists (
    select 1 from public.finance_account_operations
    where user_id = '11111111-1111-4111-8111-111111111111'
      and idempotency_key = '66666666-6666-4666-8666-666666666666'
      and action = 'account_updated'
      and before_data->>'name' = 'Original Test Account'
      and after_data->>'name' = 'Renamed Test Account'
  ) then
    raise exception 'update audit snapshot is missing or incorrect';
  end if;

  if not exists (
    select 1 from public.finance_account_operations
    where user_id = '11111111-1111-4111-8111-111111111111'
      and idempotency_key = '77777777-7777-4777-8777-777777777777'
      and action = 'account_deactivated'
      and before_data->>'name' = 'Renamed Test Account'
      and after_data->>'is_active' = 'false'
  ) then
    raise exception 'deactivation audit snapshot is missing or incorrect';
  end if;

  if exists (
    select 1 from public.finance_account_operations
    where user_id = '22222222-2222-4222-8222-222222222222'
  ) then
    raise exception 'cross-user mutation created an audit record';
  end if;
end;
$$;

rollback;
