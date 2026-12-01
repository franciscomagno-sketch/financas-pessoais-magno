-- Local disposable Supabase CI only. This RPC handles account-paid expenses.
create or replace function public.create_authorized_account_expense(
  p_authorization_id uuid,
  p_idempotency_key uuid,
  p_payload jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $function$
declare
  v_user_id uuid := auth.uid();
  v_authorization public.finance_transaction_authorizations%rowtype;
  v_operation public.finance_transaction_operations%rowtype;
  v_transaction_id uuid := gen_random_uuid();
  v_part jsonb;
  v_part_number smallint := 0;
begin
  if v_user_id is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if p_authorization_id is null or p_idempotency_key is null then
    raise exception 'authorization and idempotency keys are required' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended(v_user_id::text || ':' || p_idempotency_key::text, 0)
  );
  select * into v_operation
  from public.finance_transaction_operations
  where user_id = v_user_id and idempotency_key = p_idempotency_key
  for update;
  if found then
    if v_operation.action <> 'create'
       or v_operation.authorization_id <> p_authorization_id
       or v_operation.request_payload <> p_payload then
      raise exception 'idempotency key conflict' using errcode = '23505';
    end if;
    return jsonb_build_object('status', 'already_created', 'transaction_id', v_operation.transaction_id);
  end if;

  select * into v_authorization
  from public.finance_transaction_authorizations
  where user_id = v_user_id and authorization_id = p_authorization_id
  for update;
  if not found
     or v_authorization.action <> 'create'
     or v_authorization.transaction_id is not null
     or v_authorization.request_payload <> p_payload
     or v_authorization.consumed_at is not null then
    raise exception 'valid unused authorization required' using errcode = '42501';
  end if;

  perform public.validate_and_lock_account_expense(v_user_id, p_payload);

  insert into public.finance_transactions (
    id, user_id, transaction_type, amount_cents, description,
    occurred_on, status, category_id
  ) values (
    v_transaction_id, v_user_id, 'expense',
    (p_payload->>'amount_cents')::bigint,
    btrim(p_payload->>'description'),
    (p_payload->>'occurred_on')::date,
    'posted', nullif(p_payload->>'category_id', '')::uuid
  );

  for v_part in select value from jsonb_array_elements(p_payload->'parts') loop
    v_part_number := v_part_number + 1;
    insert into public.finance_transaction_payment_parts (
      user_id, transaction_id, part_number, payment_method,
      amount_cents, account_id, card_id
    ) values (
      v_user_id, v_transaction_id, v_part_number, 'account',
      (v_part->>'amount_cents')::bigint,
      (v_part->>'account_id')::uuid, null
    );
    insert into public.finance_transaction_account_movements (
      user_id, transaction_id, movement_number, account_id, direction, amount_cents
    ) values (
      v_user_id, v_transaction_id, v_part_number,
      (v_part->>'account_id')::uuid, 'debit',
      (v_part->>'amount_cents')::bigint
    );
  end loop;

  insert into public.finance_transaction_operations (
    user_id, idempotency_key, authorization_id, action, transaction_id,
    request_payload, before_data, after_data, authorized_at
  ) values (
    v_user_id, p_idempotency_key, p_authorization_id, 'create', v_transaction_id,
    p_payload, null,
    jsonb_build_object('id', v_transaction_id, 'transaction_type', 'expense',
                       'amount_cents', (p_payload->>'amount_cents')::bigint,
                       'occurred_on', p_payload->>'occurred_on', 'status', 'posted'),
    v_authorization.authorized_at
  );
  update public.finance_transaction_authorizations
  set consumed_at = now()
  where user_id = v_user_id and authorization_id = p_authorization_id;

  return jsonb_build_object('status', 'created', 'transaction_id', v_transaction_id);
end;
$function$;

revoke all on function public.create_authorized_account_expense(uuid, uuid, jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.create_authorized_account_expense(uuid, uuid, jsonb)
  to authenticated;
