-- Isolated-branch category creation RPC. Not applied to the remote Supabase project.
create table public.finance_category_operations (
  user_id uuid not null references auth.users(id),
  idempotency_key uuid not null,
  action text not null check (action = 'category_created'),
  request_payload jsonb not null,
  category_id uuid,
  after_data jsonb,
  authorization_recorded_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  primary key (user_id, idempotency_key),
  foreign key (user_id, category_id)
    references public.finance_categories(user_id, id)
);

alter table public.finance_category_operations enable row level security;
alter table public.finance_category_operations force row level security;
revoke all on table public.finance_category_operations
  from public, anon, authenticated, service_role;

create or replace function public.create_finance_category(
  p_name text,
  p_category_type text,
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
  v_category_id uuid;
  v_category public.finance_categories%rowtype;
begin
  if v_user_id is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if p_name is null or length(pg_catalog.btrim(p_name)) = 0 then
    raise exception 'category name is required' using errcode = '22023';
  end if;
  if p_category_type is null or p_category_type not in ('income', 'expense') then
    raise exception 'unsupported category type' using errcode = '22023';
  end if;
  if p_idempotency_key is null then
    raise exception 'idempotency key is required' using errcode = '22023';
  end if;

  v_payload := pg_catalog.jsonb_build_object(
    'name', pg_catalog.btrim(p_name),
    'category_type', p_category_type
  );

  insert into public.finance_category_operations
    (user_id, idempotency_key, action, request_payload)
  values
    (v_user_id, p_idempotency_key, 'category_created', v_payload)
  on conflict (user_id, idempotency_key) do nothing;

  select request_payload, category_id
    into v_prior_payload, v_category_id
    from public.finance_category_operations
   where user_id = v_user_id and idempotency_key = p_idempotency_key
   for update;

  if v_prior_payload is distinct from v_payload then
    raise exception 'idempotency key reused for different category details'
      using errcode = '23505';
  end if;

  if v_category_id is not null then
    select * into strict v_category
      from public.finance_categories
     where user_id = v_user_id and id = v_category_id;
    return pg_catalog.jsonb_build_object(
      'status', 'already_created', 'category', pg_catalog.to_jsonb(v_category)
    );
  end if;

  insert into public.finance_categories (user_id, name, category_type)
  values (v_user_id, pg_catalog.btrim(p_name), p_category_type)
  returning * into v_category;

  update public.finance_category_operations
     set category_id = v_category.id,
         after_data = pg_catalog.to_jsonb(v_category)
   where user_id = v_user_id and idempotency_key = p_idempotency_key;

  return pg_catalog.jsonb_build_object(
    'status', 'created', 'category', pg_catalog.to_jsonb(v_category)
  );
end;
$function$;

revoke all on function public.create_finance_category(text, text, uuid)
  from public, anon, authenticated;
grant execute on function public.create_finance_category(text, text, uuid)
  to authenticated;
