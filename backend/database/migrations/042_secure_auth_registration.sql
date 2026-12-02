begin;

-- The baseline owns this trigger. Stop if the existing project differs.
do $$
begin
  if to_regclass('public.driver_profiles') is null then
    raise exception 'Install the driver schema before applying migration 042';
  end if;
  if not exists (
    select 1 from pg_catalog.pg_trigger
    where tgrelid = 'auth.users'::regclass
      and tgfoid = to_regprocedure('public.handle_new_user()')
      and tgtype = 5
      and tgenabled in ('O', 'A')
      and not tgisinternal
  ) or (
    select count(*) from pg_catalog.pg_trigger
    where tgrelid = 'auth.users'::regclass
      and tgfoid = to_regprocedure('public.handle_new_user()')
      and not tgisinternal
  ) <> 1 then
    raise exception 'Review auth.users profile trigger before applying migration 042';
  end if;
  if not exists (
    select 1 from pg_catalog.pg_trigger
    where tgrelid = 'public.profiles'::regclass
      and tgname = 'create_default_notification_preferences_trigger'
      and tgfoid = to_regprocedure('public.create_default_notification_preferences()')
      and tgtype = 5
      and tgenabled in ('O', 'A')
      and not tgisinternal
  ) then
    raise exception 'Review profile notification preferences trigger before applying migration 042';
  end if;
end $$;

create table public.registration_intents (
    nonce uuid primary key,
    email text not null,
    full_name text not null,
    phone text,
    role text not null check (role in ('traveler', 'accommodation_owner', 'restaurant_owner', 'driver')),
    expires_at timestamptz not null default (now() + interval '5 minutes')
);

alter table public.registration_intents enable row level security;
revoke all on public.registration_intents from public, anon, authenticated, service_role;
create index registration_intents_expires_at_idx on public.registration_intents (expires_at);

create function public.prepare_registration(
  p_nonce uuid, p_email text, p_full_name text, p_phone text, p_role text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.registration_intents where expires_at <= now();
  insert into public.registration_intents (nonce, email, full_name, phone, role)
  values (p_nonce, lower(p_email), p_full_name, p_phone, p_role);
end;
$$;

revoke all on function public.prepare_registration(uuid, text, text, text, text)
from public, anon, authenticated;
grant execute on function public.prepare_registration(uuid, text, text, text, text)
to service_role;

-- CREATE OR REPLACE retains the existing function owner. Verify that owner
-- can consume the intent under the new table ACL and RLS settings.
do $$
begin
  if not exists (
    select 1
    from pg_catalog.pg_proc p
    join pg_catalog.pg_roles r on r.oid = p.proowner
    join pg_catalog.pg_class c on c.oid = 'public.registration_intents'::regclass
    where p.oid = 'public.handle_new_user()'::regprocedure
      and has_table_privilege(r.oid, c.oid, 'SELECT')
      and has_table_privilege(r.oid, c.oid, 'DELETE')
      and (r.rolsuper or r.rolbypassrls or pg_has_role(r.oid, c.relowner, 'USAGE'))
  ) then
    raise exception 'Review handle_new_user owner and registration intent access before applying migration 042';
  end if;
end $$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  intent public.registration_intents%rowtype;
  new_profile public.profiles%rowtype;
  registration_nonce text := new.raw_user_meta_data->>'tripmate_registration';
begin
  if registration_nonce is not null then
    if registration_nonce !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'Invalid registration intent';
    end if;
    delete from public.registration_intents
    where nonce = registration_nonce::uuid and email = lower(new.email) and expires_at > now()
    returning * into intent;
    if not found then
      raise exception 'Invalid registration intent';
    end if;
  end if;

  -- Conversion through the row type also supports a constrained role column.
  new_profile := jsonb_populate_record(null::public.profiles, jsonb_build_object(
    'id', new.id,
    'full_name', coalesce(intent.full_name, nullif(left(btrim(new.raw_user_meta_data->>'full_name'), 120), '')),
    'phone', case when registration_nonce is null
      then nullif(left(btrim(new.raw_user_meta_data->>'phone'), 26), '')
      else intent.phone
    end,
    'role', coalesce(intent.role, 'traveler')
  ));
  insert into public.profiles (id, full_name, phone, role)
  values (new_profile.id, new_profile.full_name, new_profile.phone, new_profile.role);
  if intent.role = 'driver' then
    insert into public.driver_profiles (user_id, public_name, is_accepting_requests)
    values (new_profile.id, new_profile.full_name, false);
  end if;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

-- Keep the existing profile triggers. Table-level UPDATE would override a
-- column-level revoke, so grant authenticated edits only on personal fields.
revoke insert, update, delete on public.profiles from public, anon, authenticated;
revoke insert (id, full_name, phone, role, created_at),
       update (id, full_name, phone, role, created_at)
on public.profiles from public, anon, authenticated;
grant update (full_name, phone) on public.profiles to authenticated;

do $$
begin
  if exists (
    select 1 from unnest(array['anon', 'authenticated']::name[]) as client(db_role)
    where has_any_column_privilege(db_role, 'public.profiles', 'INSERT')
       or has_table_privilege(db_role, 'public.profiles', 'DELETE')
       or has_column_privilege(db_role, 'public.profiles', 'id', 'UPDATE')
       or has_column_privilege(db_role, 'public.profiles', 'role', 'UPDATE')
       or has_column_privilege(db_role, 'public.profiles', 'created_at', 'UPDATE')
       or has_any_column_privilege(db_role, 'public.registration_intents', 'SELECT, INSERT, UPDATE')
       or has_table_privilege(db_role, 'public.registration_intents', 'DELETE, TRUNCATE')
       or has_function_privilege(
         db_role, 'public.prepare_registration(uuid,text,text,text,text)', 'EXECUTE'
       )
  ) then
    raise exception 'Review inherited client grants before applying migration 042';
  end if;
end $$;

commit;
