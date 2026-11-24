\set ON_ERROR_STOP on
begin;
insert into auth.users (id, aud, role, email)
values (
  '11111111-1111-4111-8111-111111111111',
  'authenticated',
  'authenticated',
  'account-creation-test@example.invalid'
)
on conflict (id) do nothing;
set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
do $$ declare a jsonb; b jsonb; k uuid := '33333333-3333-4333-8333-333333333333'; i uuid;
begin
 a := public.create_finance_account('RPC Test Account','checking',k);
 if a->>'status' <> 'created' then raise exception 'create failed'; end if;
 i := (a->'account'->>'id')::uuid;
 if i is null then raise exception 'missing id'; end if;
 b := public.create_finance_account('RPC Test Account','checking',k);
 if b->>'status' <> 'already_created' or (b->'account'->>'id')::uuid <> i then raise exception 'retry failed'; end if;
 begin
  perform public.create_finance_account('Different Account','checking',k);
  raise exception 'conflicting key accepted';
 exception when unique_violation then null; end;
 if has_table_privilege(current_user,'public.finance_accounts','INSERT') then raise exception 'direct insert allowed'; end if;
end $$;
reset role;
do $$ begin
 if not exists (select 1 from public.finance_account_operations where user_id='11111111-1111-4111-8111-111111111111' and idempotency_key='33333333-3333-4333-8333-333333333333' and account_id is not null and after_data->>'name'='RPC Test Account') then raise exception 'audit missing'; end if;
end $$;
rollback;
