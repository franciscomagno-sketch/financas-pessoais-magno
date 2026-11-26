\set ON_ERROR_STOP on
begin;

insert into auth.users (id, aud, role, email)
values
  ('11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated', 'category-test-one@example.invalid'),
  ('22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated', 'category-test-two@example.invalid')
on conflict (id) do nothing;

insert into public.finance_categories (id, user_id, name, category_type)
values
  ('33333333-3333-4333-8333-333333333333', '11111111-1111-4111-8111-111111111111', 'User One Test Expense', 'expense'),
  ('44444444-4444-4444-8444-444444444444', '22222222-2222-4222-8222-222222222222', 'User Two Test Expense', 'expense');

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);

do $$
declare
  own_count integer;
  foreign_count integer;
begin
  select count(*) into own_count
  from public.finance_categories
  where user_id = '11111111-1111-4111-8111-111111111111';
  if own_count <> 1 then
    raise exception 'authenticated user cannot read its own category';
  end if;

  select count(*) into foreign_count
  from public.finance_categories
  where user_id = '22222222-2222-4222-8222-222222222222';
  if foreign_count <> 0 then
    raise exception 'RLS exposed another user category';
  end if;

  begin
    insert into public.finance_categories (user_id, name, category_type)
    values ('11111111-1111-4111-8111-111111111111', 'Forbidden Insert', 'expense');
    raise exception 'direct category insert was accepted';
  exception when insufficient_privilege then
    null;
  end;

  begin
    update public.finance_categories
    set name = 'Forbidden Update'
    where id = '33333333-3333-4333-8333-333333333333';
    raise exception 'direct category update was accepted';
  exception when insufficient_privilege then
    null;
  end;

  begin
    delete from public.finance_categories
    where id = '33333333-3333-4333-8333-333333333333';
    raise exception 'direct category delete was accepted';
  exception when insufficient_privilege then
    null;
  end;
end;
$$;

rollback;
