-- Audited category edits and activation changes for the isolated minimal-app branch.
-- This migration is only applied by the disposable local Supabase CI workflow.
alter table public.finance_category_operations
  add column if not exists before_data jsonb;

alter table public.finance_category_operations
  drop constraint if exists finance_category_operations_action_check;

alter table public.finance_category_operations
  add constraint finance_category_operations_action_check
  check (action in ('category_created', 'category_updated'));

create or replace function public.mutate_finance_category(
  p_category_id uuid,
  p_name text,
  p_category_type text,
  p_is_active boolean,
  p_idempotency_key uuid
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_user_id uuid := auth.uid();
  v_payload jsonb;
  v_prior_payload jsonb;
  v_prior_after_data jsonb;
  v_before_data jsonb;
  v_category public.finance_categories%rowtype;
begin
  if v_user_id is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;

  if p_category_id is null or p_idempotency_key is null or p_is_active is null
     or p_name is null or length(btrim(p_name)) = 0
     or p_category_type is null or p_category_type not in ('income', 'expense') then
    raise exception 'invalid category details' using errcode = '22023';
  end if;

  v_payload := jsonb_build_object(
    'category_id', p_category_id,
    'name', btrim(p_name),
    'category_type', p_category_type,
    'is_active', p_is_active
  );

  -- Check ownership before inserting the audit row. The composite foreign key
  -- would reject a foreign category first, obscuring the intended not-found result.
  select * into strict v_category
    from public.finance_categories
   where user_id = v_user_id and id = p_category_id
   for update;
  v_before_data := to_jsonb(v_category);

  insert into public.finance_category_operations
    (user_id, idempotency_key, action, request_payload, category_id)
  values
    (v_user_id, p_idempotency_key, 'category_updated', v_payload, p_category_id)
  on conflict (user_id, idempotency_key) do nothing;

  if not found then
    select request_payload, after_data
      into v_prior_payload, v_prior_after_data
      from public.finance_category_operations
     where user_id = v_user_id and idempotency_key = p_idempotency_key;

    if v_prior_payload is distinct from v_payload then
      raise exception 'idempotency key reused for different category details'
        using errcode = '23505';
    end if;

    return jsonb_build_object('status', 'already_applied', 'category', v_prior_after_data);
  end if;

  update public.finance_categories
     set name = btrim(p_name),
         category_type = p_category_type,
         is_active = p_is_active
   where user_id = v_user_id and id = p_category_id
   returning * into v_category;

  update public.finance_category_operations
     set before_data = v_before_data,
         after_data = to_jsonb(v_category)
   where user_id = v_user_id and idempotency_key = p_idempotency_key;

  return jsonb_build_object('status', 'updated', 'category', to_jsonb(v_category));
end;
$function$;

revoke all on function public.mutate_finance_category(uuid, text, text, boolean, uuid)
  from public, anon, authenticated;
grant execute on function public.mutate_finance_category(uuid, text, text, boolean, uuid)
  to authenticated;
