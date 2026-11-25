-- Isolated branch; disposable local Supabase only.
alter table public.finance_account_operations drop constraint if exists finance_account_operations_action_check;
alter table public.finance_account_operations add constraint finance_account_operations_action_check
  check (action in ('account_created','account_updated','account_deactivated'));
create or replace function public.mutate_finance_account(p_account_id uuid,p_action text,p_name text,p_account_type text,p_idempotency_key uuid)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $function$
declare
  u uuid:=auth.uid(); a public.finance_accounts%rowtype; q jsonb; prior jsonb; outrow jsonb;
begin
  if u is null then raise exception 'authentication required' using errcode='28000'; end if;
  if p_action is null or p_action not in ('update','deactivate') or p_account_id is null or p_idempotency_key is null then
    raise exception 'invalid operation' using errcode='22023'; end if;
  if p_action='update' and (p_name is null or length(pg_catalog.btrim(p_name))=0 or p_account_type is null or
    p_account_type not in ('checking','savings','cash','meal_voucher')) then
    raise exception 'invalid account details' using errcode='22023'; end if;
  q:=pg_catalog.jsonb_build_object('action',p_action,'account_id',p_account_id,
    'name',case when p_action='update' then pg_catalog.btrim(p_name) end,
    'account_type',case when p_action='update' then p_account_type end);
  select request_payload,after_data into prior,outrow from public.finance_account_operations
    where user_id=u and idempotency_key=p_idempotency_key;
  if found then
    if prior is distinct from q then raise exception 'idempotency conflict' using errcode='23505'; end if;
    if outrow is not null then return pg_catalog.jsonb_build_object('status','already_applied','account',outrow); end if;
  end if;
  select * into a from public.finance_accounts where user_id=u and id=p_account_id for update;
  if not found then raise exception 'account not found' using errcode='P0002'; end if;
  insert into public.finance_account_operations(user_id,idempotency_key,action,request_payload,account_id,before_data)
    values(u,p_idempotency_key,case p_action when 'update' then 'account_updated' else 'account_deactivated' end,q,p_account_id,pg_catalog.to_jsonb(a))
    on conflict(user_id,idempotency_key) do nothing;
  select request_payload,after_data into prior,outrow from public.finance_account_operations
    where user_id=u and idempotency_key=p_idempotency_key;
  if prior is distinct from q then raise exception 'idempotency conflict' using errcode='23505'; end if;
  if outrow is not null then return pg_catalog.jsonb_build_object('status','already_applied','account',outrow); end if;
  if not a.is_active then raise exception 'account inactive' using errcode='22023'; end if;
  if p_action='update' then
    update public.finance_accounts set name=pg_catalog.btrim(p_name),account_type=p_account_type
      where user_id=u and id=p_account_id returning * into a;
  else
    update public.finance_accounts set is_active=false where user_id=u and id=p_account_id returning * into a;
  end if;
  outrow:=pg_catalog.to_jsonb(a);
  update public.finance_account_operations set after_data=outrow where user_id=u and idempotency_key=p_idempotency_key;
  return pg_catalog.jsonb_build_object('status',p_action||'d','account',outrow);
end;
$function$;
revoke all on function public.mutate_finance_account(uuid,text,text,text,uuid) from public,anon,authenticated;
grant execute on function public.mutate_finance_account(uuid,text,text,text,uuid) to authenticated;
