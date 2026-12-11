-- Run only against a disposable database after all four baseline migrations.
-- Requires at least one public.profiles row and a database-owner connection.
begin;

do $test$
declare
  v_user_id uuid;
  v_inr_trip uuid;
  v_usd_trip uuid;
  v_eur_trip uuid;
  v_inr_day uuid;
  v_usd_day uuid;
  v_eur_day uuid;
  v_inr_activity uuid;
  v_usd_activity uuid;
  v_eur_activity uuid;
  v_derived_trip uuid;
  v_derived_currency text;
  v_currency_default text;
  v_constraint_def text;
  v_constraint_name text;
  v_day_trip_constraint text;
begin
  select p.id into v_user_id
  from public.profiles p
  order by p.id
  limit 1;
  if v_user_id is null then
    raise exception 'Test fixture required: create at least one auth user/profile';
  end if;

  perform set_config('request.jwt.claim.sub',v_user_id::text,true);

  select column_default into v_currency_default
  from information_schema.columns
  where table_schema='public' and table_name='activities' and column_name='currency_code';
  if v_currency_default is not null then
    raise exception 'TEST FAILED: activities.currency_code must not have a default';
  end if;

  select pg_get_constraintdef(c.oid) into v_constraint_def
  from pg_constraint c
  where c.conrelid='public.activities'::regclass
    and c.conname='activities_trip_currency_fkey'
    and c.contype='f'
    and c.confrelid='public.trips'::regclass;
  if v_constraint_def is null
     or lower(v_constraint_def) not like '%foreign key (trip_id, currency_code)%'
     or lower(v_constraint_def) !~ 'references[[:space:]]+(public\.)?trips[[:space:]]*\(id,[[:space:]]*currency\)' then
    raise exception 'TEST FAILED: trip/currency composite foreign key is missing or incorrect';
  end if;

  select c.conname into v_day_trip_constraint
  from pg_constraint c
  where c.conrelid='public.activities'::regclass
    and c.contype='f'
    and c.confrelid='public.itinerary_days'::regclass
    and lower(pg_get_constraintdef(c.oid)) like '%foreign key (itinerary_day_id, trip_id)%'
    and lower(pg_get_constraintdef(c.oid)) ~ 'references[[:space:]]+(public\.)?itinerary_days[[:space:]]*\(id,[[:space:]]*trip_id\)';
  if v_day_trip_constraint is null then
    raise exception 'TEST FAILED: activity/day composite foreign key is missing or incorrect';
  end if;

  if not exists (
    select 1 from pg_trigger t
    where t.tgrelid='public.activities'::regclass
      and not t.tgisinternal
      and t.tgname='activities_guard_mutation'
      and (t.tgtype & 2)<>0
      and (t.tgtype & 4)<>0
  ) or not exists (
    select 1 from pg_trigger t
    where t.tgrelid='public.activities'::regclass
      and not t.tgisinternal
      and t.tgname='activities_prepare_insert'
      and (t.tgtype & 2)<>0
      and (t.tgtype & 4)<>0
  ) or not ('activities_guard_mutation' < 'activities_prepare_insert') then
    raise exception 'TEST FAILED: activity BEFORE trigger order is not guard then prepare';
  end if;

  insert into public.trips(user_id,title,destination,currency)
  values(v_user_id,'Activity currency INR','Test destination','INR')
  returning id into v_inr_trip;
  insert into public.trips(user_id,title,destination,currency)
  values(v_user_id,'Activity currency USD','Test destination','USD')
  returning id into v_usd_trip;
  insert into public.trips(user_id,title,destination,currency)
  values(v_user_id,'Activity currency EUR','Test destination','EUR')
  returning id into v_eur_trip;

  insert into public.itinerary_days(trip_id,day_number,date,title)
  values(v_inr_trip,1,current_date,'INR day') returning id into v_inr_day;
  insert into public.itinerary_days(trip_id,day_number,date,title)
  values(v_usd_trip,1,current_date,'USD day') returning id into v_usd_day;
  insert into public.itinerary_days(trip_id,day_number,date,title)
  values(v_eur_trip,1,current_date,'EUR day') returning id into v_eur_day;

  insert into public.activities(itinerary_day_id,title)
  values(v_inr_day,'INR activity')
  returning id,trip_id,currency_code into v_inr_activity,v_derived_trip,v_derived_currency;
  if v_derived_trip<>v_inr_trip or v_derived_currency<>'INR' then
    raise exception 'TEST FAILED: INR activity did not match its parent trip';
  end if;

  insert into public.activities(itinerary_day_id,title)
  values(v_usd_day,'USD activity with derived currency')
  returning id,trip_id,currency_code into v_usd_activity,v_derived_trip,v_derived_currency;
  if v_derived_trip<>v_usd_trip or v_derived_currency<>'USD' then
    raise exception 'TEST FAILED: USD trip/currency were not derived from the itinerary day';
  end if;

  insert into public.activities(itinerary_day_id,title)
  values(v_eur_day,'EUR activity')
  returning id,trip_id,currency_code into v_eur_activity,v_derived_trip,v_derived_currency;
  if v_derived_trip<>v_eur_trip or v_derived_currency<>'EUR' then
    raise exception 'TEST FAILED: EUR activity did not match its parent trip';
  end if;
   -- Positive test: explicitly supplied matching trip and currency are accepted.
  insert into public.activities(
    itinerary_day_id, trip_id, title, currency_code
  )
  values (
    v_inr_day, v_inr_trip, 'Explicit matching trip and currency', 'INR'
  )
  returning trip_id, currency_code
  into v_derived_trip, v_derived_currency;

  if v_derived_trip<>v_inr_trip or v_derived_currency<>'INR' then
    raise exception 'TEST FAILED: explicitly matching trip and currency were not accepted';
  end if;
  begin
    insert into public.activities(itinerary_day_id,title,currency_code)
    values(v_usd_day,'Mismatched USD/INR activity','INR');
    raise exception 'TEST FAILED: USD trip accepted INR activity';
  exception when raise_exception then
    if sqlerrm<>'Activity currency must match its parent trip' then raise; end if;
  end;

  begin
    insert into public.activities(itinerary_day_id,title,currency_code)
    values(v_eur_day,'Mismatched EUR/USD activity','USD');
    raise exception 'TEST FAILED: EUR trip accepted USD activity';
  exception when raise_exception then
    if sqlerrm<>'Activity currency must match its parent trip' then raise; end if;
  end;

  begin
    insert into public.activities(itinerary_day_id,trip_id,title)
    values(v_inr_day,v_usd_trip,'Mismatched itinerary trip');
    raise exception 'TEST FAILED: activity accepted a trip_id different from its itinerary day';
  exception when raise_exception then
    if sqlerrm<>'Activity trip must match its itinerary day' then raise; end if;
  end;

  begin
    update public.activities set itinerary_day_id=v_eur_day where id=v_usd_activity;
    raise exception 'TEST FAILED: activity moved to a day belonging to another trip';
  exception when foreign_key_violation then
    get stacked diagnostics v_constraint_name=constraint_name;
    if v_constraint_name<>v_day_trip_constraint then raise; end if;
  end;

  begin
    update public.activities set currency_code='INR' where id=v_usd_activity;
    raise exception 'TEST FAILED: activity currency changed away from parent trip currency';
  exception when foreign_key_violation then
    get stacked diagnostics v_constraint_name=constraint_name;
    if v_constraint_name<>'activities_trip_currency_fkey' then raise; end if;
  end;
end
$test$;

rollback;
