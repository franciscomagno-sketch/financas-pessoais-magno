-- Isolated-branch migration only. Not applied to the remote Supabase project.
create table public.finance_account_operations (
  user_id uuid not null references auth.users(id),
  idempotency_key uuid not null,
  action text not null check (action = 'account_created'),
  request_payload jsonb not null,
  account_id uuid,
  before_data jsonb,
  after_data jsonb,
  authorization_recorded_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  primary key (user_id, idempotency_key),
  foreign key (user_id, account_id) references public.finance_accounts(user_id, id)
);
alter table public.finance_account_operations enable row level security;
alter table public.finance_account_operations force row level security;
revoke all on table public.finance_account_operations from public, anon, authenticated, service_role;

create or replace function public.create_finance_account(p_name text, p_account_type text, p_idempotency_key uuid)
returns jsonb language plpgsql security definer set search_path = pg_catalog
as $function$
declare
  v_user_id uuid := auth.uid();
  v_payload jsonb;
  v_prior_payload jsonb;
  v_account_id uuid;
  v_account public.finance_accounts%rowtype;
begin
  if v_user_id is null then raise exception 'authentication required' using errcode = '28000'; end if;
  if p_name is null or pg_catalog.length(pg_catalog.btrim(p_name)) = 0 then
    raise exception 'account name is required' using errcode = '22023';
  end if;
  if p_account_type is null or p_account_type not in ('checking', 'savings', 'cash', 'meal_voucher') then
    raise exception 'unsupported account type' using errcode = '22023';
  end if;
  if p_idempotency_key is null then raise exception 'idempotency key is required' using errcode = '22023'; end if;

  v_payload := pg_catalog.jsonb_build_object('name', pg_catalog.btrim(p_name), 'account_type', p_account_type);
  insert into public.finance_account_operations(user_id, idempotency_key, action, request_payload)
    values (v_user_id, p_idempotency_key, 'account_created', v_payload)
    on conflict (user_id, idempotency_key) do nothing;
  select request_payload, account_id into v_prior_payload, v_account_id
    from public.finance_account_operations
    where user_id = v_user_id and idempotency_key = p_idempotency_key for update;
  if v_prior_payload is distinct from v_payload then
    raise exception 'idempotency key reused for different account details' using errcode = '23505';
  end if;
  if v_account_id is not null then
    select * into strict v_account from public.finance_accounts
      where user_id = v_user_id and id = v_account_id;
    return pg_catalog.jsonb_build_object('status', 'already_created', 'account', pg_catalog.to_jsonb(v_account));
  end if;

  insert into public.finance_accounts(user_id, name, account_type)
    values (v_user_id, pg_catalog.btrim(p_name), p_account_type) returning * into v_account;
  update public.finance_account_operations
    set account_id = v_account.id, after_data = pg_catalog.to_jsonb(v_account)
    where user_id = v_user_id and idempotency_key = p_idempotency_key;
  return pg_catalog.jsonb_build_object('status', 'created', 'account', pg_catalog.to_jsonb(v_account));
end;
$function$;
revoke all on function public.create_finance_account(text, text, uuid) from public, anon, authenticated;
grant execute on function public.create_finance_account(text, text, uuid) to authenticated;
