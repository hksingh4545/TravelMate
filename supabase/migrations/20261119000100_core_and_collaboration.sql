-- TravelMate clean baseline v3.2: identity, private profiles, trips and collaboration.
-- Apply only to a newly reset Supabase database. This is not an in-place upgrade.

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
do $$
declare v_schema text;
begin
  select n.nspname into v_schema
  from pg_extension e join pg_namespace n on n.oid=e.extnamespace
  where e.extname='pgcrypto';
  if v_schema is distinct from 'extensions' then
    alter extension pgcrypto set schema extensions;
  end if;
end; $$;

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end; $$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete restrict,
  full_name text not null,
  avatar_path text,
  bio text,
  home_city text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_full_name_valid check(char_length(btrim(full_name))>0),
  constraint profiles_avatar_path_owner check(
    avatar_path is null or avatar_path ~ (
      '^' || id::text || '/avatar/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](webp|jpg)$'
    )
  ),
  constraint profiles_bio_length check(bio is null or char_length(bio)<=160),
  constraint profiles_home_city_length check(home_city is null or char_length(home_city)<=100)
);
create table public.private_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.normalize_profile_fields()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.full_name := nullif(btrim(new.full_name),'');
  new.bio := nullif(btrim(new.bio),'');
  new.home_city := nullif(btrim(new.home_city),'');
  return new;
end; $$;

create or replace function public.handle_new_auth_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_full_name text;
begin
  v_full_name:=nullif(btrim(coalesce(new.raw_user_meta_data->>'full_name',new.raw_user_meta_data->>'name','')),'');
  if v_full_name is null then
    raise exception 'Full name is required';
  end if;
  insert into public.profiles(id,full_name)
  values (new.id,v_full_name)
  on conflict(id) do nothing;
  return new;
end; $$;

drop trigger if exists on_auth_user_created_travelmate on auth.users;
create trigger on_auth_user_created_travelmate after insert on auth.users
for each row execute function public.handle_new_auth_user();
create trigger profiles_normalize_fields before insert or update on public.profiles
for each row execute function public.normalize_profile_fields();
create trigger profiles_set_updated_at before update on public.profiles
for each row execute function public.set_updated_at();
create trigger private_profiles_set_updated_at before update on public.private_profiles
for each row execute function public.set_updated_at();

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  -- Legacy client compatibility: title/user_id/country/currency/travelers/budget remain available.
  user_id uuid not null references public.profiles(id) on delete restrict,
  title text not null check(length(trim(title)) between 1 and 120),
  name text generated always as (title) stored,
  destination text not null,
  country text,
  start_date date,
  end_date date,
  travelers integer not null default 1 check(travelers > 0),
  estimated_budget numeric not null default 0,
  currency text not null default 'INR' check(currency ~ '^[A-Z]{3}$'),
  description text not null default '',
  cover_image_url text,
  created_by uuid not null references public.profiles(id) on delete restrict,
  status text not null default 'planning' check(status in ('planning','active','completed','archived')),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(id,currency),
  check(start_date is null or end_date is null or end_date >= start_date),
  check((status='archived' and archived_at is not null) or (status<>'archived' and archived_at is null)),
  check(user_id=created_by),
  constraint trips_estimated_budget_valid check(
    lower(estimated_budget::text) not in ('nan','infinity','-infinity')
    and estimated_budget >= 0
    and estimated_budget <= 999999999999.99
    and estimated_budget = round(estimated_budget,2)
  )
);
create index trips_created_by_idx on public.trips(created_by);
create trigger trips_set_updated_at before update on public.trips
for each row execute function public.set_updated_at();

create table public.trip_members (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete restrict,
  user_id uuid not null references public.profiles(id) on delete restrict,
  role text not null check(role in ('owner','admin','member')),
  status text not null default 'active' check(status in ('active','removed')),
  added_by uuid references public.profiles(id) on delete set null,
  joined_at timestamptz not null default now(),
  removed_at timestamptz,
  unique(trip_id,user_id), unique(id,trip_id),
  check((status='active' and removed_at is null) or (status='removed' and removed_at is not null))
);
create unique index trip_members_one_active_owner on public.trip_members(trip_id)
where role='owner' and status='active';
create index trip_members_user_status_idx on public.trip_members(user_id,status);

create or replace function public.assert_trip_owner_invariant()
returns trigger language plpgsql security definer set search_path='' as $$
declare v_trip_ids uuid[]; v_trip_id uuid; v_owner_count integer;
begin
  if tg_table_name='trips' then
    if tg_op='DELETE' then v_trip_ids:=array[old.id]; else v_trip_ids:=array[new.id]; end if;
  elsif tg_op='DELETE' then
    v_trip_ids:=array[old.trip_id];
  elsif tg_op='UPDATE' then
    v_trip_ids:=array[old.trip_id,new.trip_id];
  else
    v_trip_ids:=array[new.trip_id];
  end if;

  for v_trip_id in select distinct unnest(v_trip_ids) loop
    if exists(select 1 from public.trips where id=v_trip_id) then
      select count(*) into v_owner_count
      from public.trip_members
      where trip_id=v_trip_id and role='owner' and status='active';
      if v_owner_count<>1 then
        raise exception 'Every trip must have exactly one active owner';
      end if;
    end if;
  end loop;

  if tg_op='DELETE' then return old; else return new; end if;
end; $$;
create constraint trigger trips_exactly_one_active_owner
after insert or update or delete on public.trips
deferrable initially deferred for each row
execute function public.assert_trip_owner_invariant();
create constraint trigger members_preserve_exactly_one_active_owner
after insert or update or delete on public.trip_members
deferrable initially deferred for each row
execute function public.assert_trip_owner_invariant();

create table public.trip_permissions (
  permission_key text primary key,
  description text not null
);
insert into public.trip_permissions values
 ('view_trip','View trip and its planning data'),
 ('edit_trip','Edit trip details'),
 ('invite_members','Invite participants'),
 ('remove_members','Remove participants'),
 ('manage_permissions','Manage per-member permission overrides'),
 ('edit_itinerary','Create and edit itinerary'),
 ('delete_itinerary','Delete itinerary items'),
 ('manage_places','Manage shared trip places'),
 ('add_expenses','Add expenses'),
 ('edit_expenses','Edit expenses'),
 ('delete_expenses','Void expenses while preserving history'),
 ('view_expenses','View expenses and splits'),
 ('manage_settlements','Create and settle reimbursements')
on conflict(permission_key) do nothing;

create table public.trip_role_permissions (
 trip_id uuid not null references public.trips(id) on delete restrict,
 role text not null check(role in ('admin','member')),
 permission_key text not null references public.trip_permissions(permission_key) on delete restrict,
 granted boolean not null default false,
 updated_by uuid references public.profiles(id) on delete set null,
 updated_at timestamptz not null default now(),
 primary key(trip_id,role,permission_key)
);
create table public.trip_member_permissions (
 trip_member_id uuid not null references public.trip_members(id) on delete restrict,
 permission_key text not null references public.trip_permissions(permission_key) on delete restrict,
 granted boolean not null,
 is_overridden boolean not null default true,
 updated_by uuid references public.profiles(id) on delete set null,
 updated_at timestamptz not null default now(),
 primary key(trip_member_id,permission_key)
);

create table public.trip_invitations (
 id uuid primary key default gen_random_uuid(),
 trip_id uuid not null references public.trips(id) on delete restrict,
 invited_by uuid not null references public.profiles(id) on delete restrict,
 email text,
 token_hash text unique,
 invitation_code_hash text unique,
 offered_role text not null default 'member' check(offered_role in ('admin','member')),
 status text not null default 'pending' check(status in ('pending','accepted','revoked','expired')),
 expires_at timestamptz not null default(now()+interval '7 days'),
 accepted_by uuid references public.profiles(id) on delete set null,
 accepted_at timestamptz,
 created_at timestamptz not null default now(),
 check(token_hash is not null or invitation_code_hash is not null),
 check((status='accepted' and accepted_by is not null and accepted_at is not null) or status<>'accepted')
);
create index trip_invitations_trip_status_idx on public.trip_invitations(trip_id,status,expires_at);
create unique index trip_invitations_pending_email_idx on public.trip_invitations(trip_id,lower(email))
where status='pending' and email is not null;
create table public.invitation_attempts (
 id bigint generated always as identity primary key,
 user_id uuid not null references public.profiles(id) on delete cascade,
 attempted_at timestamptz not null default now()
);
create index invitation_attempts_user_time_idx on public.invitation_attempts(user_id,attempted_at desc);
create index invitation_attempts_time_idx on public.invitation_attempts(attempted_at);

create table public.trip_activity_logs (
 id uuid primary key default gen_random_uuid(),
 trip_id uuid not null references public.trips(id) on delete restrict,
 actor_user_id uuid references public.profiles(id) on delete set null,
 action text not null,
 entity_type text not null,
 entity_id uuid,
 metadata jsonb not null default '{}'::jsonb,
 old_values jsonb,
 new_values jsonb,
 created_at timestamptz not null default now()
);
create index trip_activity_logs_trip_created_idx on public.trip_activity_logs(trip_id,created_at desc);
create or replace function public.prevent_activity_log_mutation()
returns trigger language plpgsql set search_path='' as $$
begin raise exception 'Trip activity logs are append-only'; end; $$;
create trigger trip_activity_logs_no_update before update or delete on public.trip_activity_logs
for each row execute function public.prevent_activity_log_mutation();

-- Preserve the legacy trip INSERT contract: old clients send user_id but not created_by.
create or replace function public.prepare_trip_insert()
returns trigger language plpgsql set search_path='' as $$
begin
 if auth.uid() is null or new.user_id <> auth.uid() then raise exception 'Trip creator must be the authenticated user'; end if;
 if new.status<>'planning' or new.archived_at is not null then raise exception 'New trips must start in planning status'; end if;
 new.created_by := auth.uid();
 return new;
end; $$;
create trigger trips_prepare_insert before insert on public.trips
for each row execute function public.prepare_trip_insert();

-- Creating a trip through the legacy INSERT path still creates its owner membership atomically.
create or replace function public.bootstrap_trip_owner()
returns trigger language plpgsql security definer set search_path='' as $$
declare p record;
begin
 if auth.uid() is null or new.created_by <> auth.uid() or new.user_id <> auth.uid() then
   raise exception 'Trip creator must be the authenticated user';
 end if;
 insert into public.trip_members(trip_id,user_id,role,status,added_by)
 values(new.id,new.created_by,'owner','active',new.created_by);
 for p in select permission_key from public.trip_permissions loop
   insert into public.trip_role_permissions(trip_id,role,permission_key,granted,updated_by)
   values(new.id,'admin',p.permission_key,
     p.permission_key in ('view_trip','edit_trip','invite_members','remove_members','manage_permissions','edit_itinerary','delete_itinerary','manage_places','add_expenses','edit_expenses','delete_expenses','view_expenses','manage_settlements'),new.created_by);
   insert into public.trip_role_permissions(trip_id,role,permission_key,granted,updated_by)
   values(new.id,'member',p.permission_key,
     p.permission_key in ('view_trip','edit_itinerary','delete_itinerary','manage_places','add_expenses','view_expenses'),new.created_by);
 end loop;
 insert into public.trip_activity_logs(trip_id,actor_user_id,action,entity_type,entity_id)
 values(new.id,new.created_by,'trip.created','trip',new.id);
 return new;
end; $$;
create trigger trips_bootstrap_owner after insert on public.trips
for each row execute function public.bootstrap_trip_owner();

alter table public.profiles enable row level security;
alter table public.private_profiles enable row level security;
alter table public.trips enable row level security;
alter table public.trip_members enable row level security;
alter table public.trip_permissions enable row level security;
alter table public.trip_role_permissions enable row level security;
alter table public.trip_member_permissions enable row level security;
alter table public.trip_invitations enable row level security;
alter table public.invitation_attempts enable row level security;
alter table public.trip_activity_logs enable row level security;
revoke all on public.profiles,public.private_profiles,public.trips,public.trip_members,public.trip_permissions,public.trip_role_permissions,
 public.trip_member_permissions,public.trip_invitations,public.invitation_attempts,public.trip_activity_logs from public,anon,authenticated;
