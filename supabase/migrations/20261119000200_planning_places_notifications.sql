-- TravelMate baseline v3.2: itinerary, places and notifications with shared-trip support.
create table public.itinerary_days (
 id uuid primary key default gen_random_uuid(),
 trip_id uuid not null references public.trips(id) on delete restrict,
 day_number integer not null check(day_number > 0),
 date date not null,
 title text not null,
 notes text not null default '',
 sort_order integer not null default 0,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(trip_id,day_number), unique(trip_id,date), unique(id,trip_id)
);
create trigger itinerary_days_set_updated_at before update on public.itinerary_days
for each row execute function public.set_updated_at();

create table public.activities (
 id uuid primary key default gen_random_uuid(),
 trip_id uuid not null,
 itinerary_day_id uuid not null,
 title text not null check(length(trim(title)) between 1 and 180),
 description text not null default '',
 location text,
 latitude double precision,
 longitude double precision,
 start_time time,
 end_time time,
 estimated_cost numeric,
 currency_code text not null check(currency_code ~ '^[A-Z]{3}$'),
 sort_order integer not null default 0,
 created_by uuid references public.profiles(id) on delete set null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 foreign key(itinerary_day_id,trip_id) references public.itinerary_days(id,trip_id) on delete cascade,
 constraint activities_trip_currency_fkey foreign key(trip_id,currency_code)
  references public.trips(id,currency) on delete restrict,
 check(latitude is null or latitude between -90 and 90),
 check(longitude is null or longitude between -180 and 180),
 check(start_time is null or end_time is null or end_time>=start_time),
 constraint activities_estimated_cost_valid check(
  estimated_cost is null or (
   lower(estimated_cost::text) not in ('nan','infinity','-infinity')
   and estimated_cost >= 0
   and estimated_cost <= 9999999999.99
   and estimated_cost = round(estimated_cost,2)
  )
 )
);
create index activities_day_order_idx on public.activities(itinerary_day_id,sort_order);
-- Derive the trip and currency from the selected itinerary day; reject conflicting caller values.
create or replace function public.prepare_activity_insert()
returns trigger language plpgsql security definer set search_path='' as $$
declare v_trip_id uuid; v_currency text;
begin
 select d.trip_id,t.currency into v_trip_id,v_currency
 from public.itinerary_days d join public.trips t on t.id=d.trip_id
 where d.id=new.itinerary_day_id;
 if not found then raise exception 'Itinerary day not found'; end if;
 if new.trip_id is not null and new.trip_id is distinct from v_trip_id then
  raise exception 'Activity trip must match its itinerary day';
 end if;
 if new.currency_code is not null and new.currency_code is distinct from v_currency then
  raise exception 'Activity currency must match its parent trip';
 end if;
 new.trip_id:=v_trip_id;
 new.currency_code:=v_currency;
 new.created_by:=auth.uid();
 return new;
end; $$;
create trigger activities_prepare_insert before insert on public.activities
for each row execute function public.prepare_activity_insert();
create trigger activities_set_updated_at before update on public.activities
for each row execute function public.set_updated_at();

-- A place can be personal, linked to one trip, or shared with multiple trips via trip_places.
create table public.places (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(id) on delete cascade,
 trip_id uuid references public.trips(id) on delete restrict,
 name text not null,
 description text not null default '',
 location text not null,
 address text,
 latitude double precision,
 longitude double precision,
 category text not null default 'OTHER',
 external_place_id text,
 image_url text,
 is_saved boolean not null default true,
 is_visited boolean not null default false,
 is_favorite boolean not null default false,
 metadata jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check(latitude is null or latitude between -90 and 90),
 check(longitude is null or longitude between -180 and 180)
);
create index places_user_created_idx on public.places(user_id,created_at desc);
create index places_trip_idx on public.places(trip_id);
create trigger places_set_updated_at before update on public.places
for each row execute function public.set_updated_at();
create table public.trip_places (
 id uuid primary key default gen_random_uuid(),
 trip_id uuid not null references public.trips(id) on delete restrict,
 place_id uuid not null references public.places(id) on delete restrict,
 added_by uuid not null references public.profiles(id) on delete restrict,
 notes text,
 created_at timestamptz not null default now(),
 unique(trip_id,place_id)
);
create index trip_places_place_idx on public.trip_places(place_id);

create table public.notifications (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(id) on delete cascade,
 trip_id uuid references public.trips(id) on delete restrict,
 title text not null,
 message text not null,
 notification_type text not null default 'GENERAL',
 is_read boolean not null default false,
 body text generated always as (message) stored,
 type text generated always as (notification_type) stored,
 data jsonb not null default '{}'::jsonb,
 read_at timestamptz,
 created_at timestamptz not null default now()
);
create index notifications_user_created_idx on public.notifications(user_id,created_at desc);

create or replace function public.sync_notification_read_state()
returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='INSERT' then
  if new.is_read then
   new.read_at:=coalesce(new.read_at,now());
  else
   new.read_at:=null;
  end if;
 elsif new.is_read is distinct from old.is_read then
  new.read_at:=case when new.is_read then coalesce(new.read_at,now()) else null end;
 elsif new.read_at is distinct from old.read_at then
  new.is_read:=new.read_at is not null;
 end if;
 return new;
end; $$;
create trigger notifications_sync_read_state
before insert or update of is_read,read_at on public.notifications
for each row execute function public.sync_notification_read_state();

alter table public.itinerary_days enable row level security;
alter table public.activities enable row level security;
alter table public.places enable row level security;
alter table public.trip_places enable row level security;
alter table public.notifications enable row level security;
revoke all on public.itinerary_days,public.activities,public.places,public.trip_places,public.notifications from public,anon,authenticated;
