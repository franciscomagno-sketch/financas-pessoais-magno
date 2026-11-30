-- Isolated branch schema only. Apply only through the disposable local Supabase CI.
-- This records the exact user-approved request for a later atomic transaction RPC.
create table public.finance_transaction_authorizations (
  user_id uuid not null references auth.users(id),
  authorization_id uuid not null,
  action text not null check (action in ('create', 'edit', 'cancel')),
  transaction_id uuid,
  request_payload jsonb not null check (
    jsonb_typeof(request_payload) = 'object' and request_payload <> '{}'::jsonb
  ),
  authorized_at timestamptz not null default now(),
  consumed_at timestamptz,
  primary key (user_id, authorization_id),
  foreign key (user_id, transaction_id)
    references public.finance_transactions(user_id, id) on delete restrict,
  check (
    (action = 'create' and transaction_id is null)
    or (action in ('edit', 'cancel') and transaction_id is not null)
  )
);

alter table public.finance_transaction_authorizations enable row level security;
alter table public.finance_transaction_authorizations force row level security;

revoke all on public.finance_transaction_authorizations
  from public, anon, authenticated, service_role;

create or replace function public.authorize_finance_transaction(
  p_authorization_id uuid,
  p_action text,
  p_transaction_id uuid,
  p_request_payload jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  v_user_id uuid := auth.uid();
  v_existing public.finance_transaction_authorizations%rowtype;
begin
  if v_user_id is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;

  if p_authorization_id is null
    or p_action is null
    or p_action not in ('create', 'edit', 'cancel')
    or p_request_payload is null
    or jsonb_typeof(p_request_payload) <> 'object'
    or p_request_payload = '{}'::jsonb
    or (p_action = 'create' and p_transaction_id is not null)
    or (p_action in ('edit', 'cancel') and p_transaction_id is null)
  then
    raise exception 'invalid transaction authorization' using errcode = '22023';
  end if;

  if p_action in ('edit', 'cancel') and not exists (
    select 1
    from public.finance_transactions t
    where t.user_id = v_user_id
      and t.id = p_transaction_id
  ) then
    raise exception 'transaction not found' using errcode = 'P0002';
  end if;

  insert into public.finance_transaction_authorizations (
    user_id, authorization_id, action, transaction_id, request_payload
  ) values (
    v_user_id, p_authorization_id, p_action, p_transaction_id, p_request_payload
  ) on conflict (user_id, authorization_id) do nothing;

  select * into strict v_existing
  from public.finance_transaction_authorizations a
  where a.user_id = v_user_id
    and a.authorization_id = p_authorization_id
  for update;

  if v_existing.action <> p_action
    or v_existing.transaction_id is distinct from p_transaction_id
    or v_existing.request_payload <> p_request_payload
  then
    raise exception 'authorization idempotency conflict' using errcode = '23505';
  end if;

  return jsonb_build_object(
    'status', 'authorized',
    'authorization_id', p_authorization_id,
    'authorized_at', v_existing.authorized_at
  );
end;
$function$;

revoke all on function public.authorize_finance_transaction(uuid, text, uuid, jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.authorize_finance_transaction(uuid, text, uuid, jsonb)
  to authenticated;

comment on table public.finance_transaction_authorizations is
  'Immutable request details for user-approved transaction changes; consumed only by a later atomic mutation RPC.';
comment on function public.authorize_finance_transaction(uuid, text, uuid, jsonb) is
  'Records an authenticated user approval for one exact create, edit, or cancel request. Replays are idempotent; altered payloads conflict.';
