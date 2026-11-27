\set ON_ERROR_STOP on
begin;

insert into auth.users (id, aud, role, email)
values
  ('11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated', 'category-create-one@example.test'),
  ('22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated', 'category-create-two@example.test')
on conflict (id) do nothing;

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);

do $$
declare
  first_result jsonb;
  retry_result jsonb;
  second_user_result jsonb;
  category_id uuid;
  operation_count integer;
begin
  first_result := public.create_finance_category(
    '  RPC Test Category  ', 'expense', '33333333-3333-4333-8333-333333333333'
  );
  if first_result->>'status' <> 'created' then
    raise exception 'category creation did not return created';
  end if;
  category_id := (first_result->'category'->>'id')::uuid;
  if category_id is null
    or first_result->'category'->>'name' <> 'RPC Test Category'
    or first_result->'category'->>'category_type' <> 'expense'
  then
    raise exception 'created category payload is invalid';
  end if;

  retry_result := public.create_finance_category(
    'RPC Test Category', 'expense', '33333333-3333-4333-8333-333333333333'
  );
  if retry_result->>'status' <> 'already_created'
    or (retry_result->'category'->>'id')::uuid <> category_id
  then
    raise exception 'idempotent retry did not return the original category';
  end if;

  begin
    perform public.create_finance_category(
      'Different Category', 'expense', '33333333-3333-4333-8333-333333333333'
    );
    raise exception 'idempotency key reuse with different category details'
      using errcode = '23505';
  exception when unique_violation then
    null;
  end;

  begin
    perform public.create_finance_category(
      '   ', 'expense', '55555555-5555-4555-8555-555555555555'
    );
    raise exception 'blank category name was accepted';
  exception when invalid_parameter_value then
    null;
  end;

  begin
    perform public.create_finance_category(
      'Unsupported Type', 'transfer', '66666666-6666-4666-8666-666666666666'
    );
    raise exception 'unsupported category type was accepted';
  exception when invalid_parameter_value then
    null;
  end;

  if has_table_privilege('authenticated', 'public.finance_categories', 'INSERT')
    or has_table_privilege('authenticated', 'public.finance_categories', 'UPDATE')
    or has_table_privilege('authenticated', 'public.finance_categories', 'DELETE')
  then
    raise exception 'authenticated role unexpectedly has direct category write privileges';
  end if;

  perform set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
  second_user_result := public.create_finance_category(
    'RPC Test Category', 'income', '33333333-3333-4333-8333-333333333333'
  );
  if second_user_result->>'status' <> 'created'
    or (second_user_result->'category'->>'id')::uuid = category_id
  then
    raise exception 'category creation was not isolated by user';
  end if;
end;
$$;

reset role;
do $$
declare
  operation_count integer;
begin
  if not exists (
    select 1
    from public.finance_category_operations
    where user_id = '11111111-1111-4111-8111-111111111111'
      and idempotency_key = '33333333-3333-4333-8333-8333-3333333333333'
      and action = 'category_created'
      and category_id is not null
      and request_payload->>'name' = 'RPC Test Category'
      and after_data->>'name' = 'RPC Test Category'
  ) then
    raise exception 'category creation authorization/audit record is missing';
  end if;
  select count(*) into operation_count
  from public.finance_category_operations
  where user_id = '11111111-1111-4111-8111-111111111111'
    and idempotency_key = '33333333-3333-4333-8333-333333333333';
  if operation_count <> 1 then
    raise exception 'idempotent retry created duplicate audit records';
  end if;
end;
$$;

rollback;
