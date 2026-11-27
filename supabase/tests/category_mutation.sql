\set ON_ERROR_STOP on
begin;

insert into auth.users (id, aud, role, email)
values
  ('11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated', 'category-mutation-one@example.test'),
  ('22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated', 'category-mutation-two@example.test')
on conflict (id) do nothing;

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);

do $$
declare
  created jsonb;
  changed jsonb;
  replayed jsonb;
  category_id uuid;
  conflict_seen boolean := false;
  invalid_seen boolean := false;
  unsupported_seen boolean := false;
  unauthenticated_seen boolean := false;
  other_owner_seen boolean := false;
begin
  created := public.create_finance_category(
    'Mutation Test Category', 'expense', '33333333-3333-4333-8333-333333333333'
  );
  if created->>'status' <> 'created' then
    raise exception 'category setup did not return created';
  end if;
  category_id := (created->'category'->>'id')::uuid;

  changed := public.mutate_finance_category(
    category_id, ' Updated Mutation Category ', 'income', false,
    '44444444-4444-4444-8444-444444444444'
  );
  if changed->>'status' <> 'updated'
     or changed->'category'->>'name' <> 'Updated Mutation Category'
     or changed->'category'->>'category_type' <> 'income'
     or changed->'category'->>'is_active' <> 'false' then
    raise exception 'category mutation returned unexpected data: %', changed;
  end if;

  replayed := public.mutate_finance_category(
    category_id, ' Updated Mutation Category ', 'income', false,
    '44444444-4444-4444-8444-444444444444'
  );
  if replayed->>'status' <> 'already_applied'
     or replayed->'category'->>'id' <> category_id::text then
    raise exception 'idempotent retry did not return the original result';
  end if;

  begin
    perform public.mutate_finance_category(
      category_id, 'Different Name', 'income', false,
      '44444444-4444-4444-8444-444444444444'
    );
  exception when unique_violation then
    conflict_seen := true;
  end;
  if not conflict_seen then
    raise exception 'idempotency key reuse with different payload was accepted';
  end if;

  begin
    perform public.mutate_finance_category(
      category_id, '   ', 'income', false,
      '55555555-5555-4555-8555-555555555555'
    );
  exception when invalid_parameter_value then
    invalid_seen := true;
  end;
  if not invalid_seen then
    raise exception 'blank category name was accepted';
  end if;

  begin
    perform public.mutate_finance_category(
      category_id, 'Unsupported Type', 'transfer', false,
      '66666666-6666-4666-8666-666666666666'
    );
  exception when invalid_parameter_value then
    unsupported_seen := true;
  end;
  if not unsupported_seen then
    raise exception 'unsupported category type was accepted';
  end if;

  perform set_config('request.jwt.claim.sub', '', true);
  begin
    perform public.mutate_finance_category(
      category_id, 'No Session', 'income', false,
      '77777777-7777-4777-8777-777777777777'
    );
  exception when sqlstate '28000' then
    unauthenticated_seen := true;
  end;
  if not unauthenticated_seen then
    raise exception 'category mutation without a session was accepted';
  end if;

  perform set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
  begin
    perform public.mutate_finance_category(
      category_id, 'Other Owner Change', 'income', false,
      '88888888-8888-4888-8888-888888888888'
    );
  exception when no_data_found then
    other_owner_seen := true;
  end;
  if not other_owner_seen then
    raise exception 'another user could mutate this category';
  end if;
end;
$$;

reset role;
do $$
declare
  audited_count integer;
  before_name text;
  after_name text;
  after_active boolean;
begin
  select count(*), max(before_data->>'name'), max(after_data->>'name'), bool_and(after_data->>'is_active' = 'false')
    into audited_count, before_name, after_name, after_active
  from public.finance_category_operations
  where user_id = '11111111-1111-4111-8111-111111111111'
    and idempotency_key = '44444444-4444-4444-8444-444444444444'
    and action = 'category_updated';
  if audited_count <> 1 or before_name <> 'Mutation Test Category'
     or after_name <> 'Updated Mutation Category' or not after_active then
    raise exception 'category mutation audit record is missing or incorrect';
  end if;
end;
$$;

rollback;
