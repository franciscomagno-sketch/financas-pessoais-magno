-- Internal helper for the isolated local-CI expense RPC.
create or replace function public.validate_and_lock_account_expense(p_user uuid,p_payload jsonb)
returns void language plpgsql security definer set search_path=pg_catalog,public as $$
declare
  v_amount bigint; v_sum bigint:=0; v_count integer:=0;
  v_date date; v_category uuid; v_part jsonb; v_account uuid;
  v_active boolean; v_balance bigint; v_required bigint;
begin
  if p_payload is null or jsonb_typeof(p_payload) is distinct from 'object'
    or not (p_payload ?& array['transaction_type','amount_cents','description','occurred_on','category_id','parts']) then
    raise exception 'invalid expense request' using errcode='22023';
  end if;
  if p_payload->>'transaction_type' is distinct from 'expense'
    or jsonb_typeof(p_payload->'amount_cents') is distinct from 'number'
    or (p_payload->>'amount_cents') !~ '^[1-9][0-9]*$'
    or jsonb_typeof(p_payload->'description') is distinct from 'string'
    or jsonb_typeof(p_payload->'occurred_on') is distinct from 'string'
    or jsonb_typeof(p_payload->'category_id') not in ('string','null')
    or jsonb_typeof(p_payload->'parts') is distinct from 'array'
    or jsonb_array_length(p_payload->'parts') not between 1 and 5 then
    raise exception 'invalid expense fields' using errcode='22023';
  end if;
  v_amount:=(p_payload->>'amount_cents')::bigint;
  v_date:=(p_payload->>'occurred_on')::date;
  v_category:=nullif(p_payload->>'category_id','null')::uuid;
  if btrim(p_payload->>'description')='' or v_date>current_date then
    raise exception 'invalid description or future date' using errcode='22023';
  end if;
  if v_category is not null and not exists(select 1 from public.finance_categories c
    where c.user_id=p_user and c.id=v_category and c.category_type='expense' and c.is_active) then
    raise exception 'invalid expense category' using errcode='23514';
  end if;
  for v_part in select value from jsonb_array_elements(p_payload->'parts') loop
    if jsonb_typeof(v_part) is distinct from 'object'
      or jsonb_typeof(v_part->'account_id') is distinct from 'string'
      or jsonb_typeof(v_part->'amount_cents') is distinct from 'number'
      or (v_part->>'amount_cents') !~ '^[1-9][0-9]*$' then
      raise exception 'invalid account-paid part' using errcode='22023';
    end if;
    v_sum:=v_sum+(v_part->>'amount_cents')::bigint; v_count:=v_count+1;
  end loop;
  if v_sum<>v_amount then raise exception 'payment parts must equal expense total' using errcode='23514'; end if;
  for v_account in select distinct (value->>'account_id')::uuid
    from jsonb_array_elements(p_payload->'parts') order by 1 loop
    select a.is_active into v_active from public.finance_accounts a
      where a.user_id=p_user and a.id=v_account for update;
    if not found or not v_active then raise exception 'account not found or inactive' using errcode='23503'; end if;
    select coalesce(sum(case m.direction when 'credit' then m.amount_cents else -m.amount_cents end),0)
      into v_balance from public.finance_transaction_account_movements m
      join public.finance_transactions t on t.user_id=m.user_id and t.id=m.transaction_id
      where m.user_id=p_user and m.account_id=v_account and t.status='posted' and t.occurred_on<=current_date;
    select sum((value->>'amount_cents')::bigint) into v_required from jsonb_array_elements(p_payload->'parts')
      where (value->>'account_id')::uuid=v_account;
    if v_balance<v_required then raise exception 'insufficient account balance' using errcode='23514'; end if;
  end loop;
end;
$$;
revoke all on function public.validate_and_lock_account_expense(uuid,jsonb) from public,anon,authenticated,service_role;
