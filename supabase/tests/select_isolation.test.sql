-- Run only against a disposable database after all four baseline migrations.
-- Requires the five dedicated Supabase Auth users and a database-owner connection.
begin;

do $fixture_check$
declare
  v_profiles uuid[];
begin
  select array_agg(p.id order by u.email)
    into v_profiles
  from auth.users u
  join public.profiles p on p.id=u.id
  where u.email in (
    'travelmate-authz-1@example.com',
    'travelmate-authz-2@example.com',
    'travelmate-authz-3@example.com',
    'travelmate-authz-4@example.com',
    'travelmate-authz-5@example.com'
  );

  if coalesce(array_length(v_profiles,1),0)<>5 then
    raise exception 'Test fixture required: create the five dedicated travelmate-authz-1..5@example.com users through Supabase Auth and ensure each has its generated public.profiles row';
  end if;
end
$fixture_check$;

do $fixture_setup$
declare
  v_profiles uuid[];
  v_owner uuid;
  v_admin uuid;
  v_member uuid;
  v_removed uuid;
  v_unrelated uuid;
  v_trip uuid;
  v_day uuid;
  v_activity uuid;
  v_direct_place uuid;
  v_linked_place uuid;
  v_trip_place uuid;
  v_member_personal_place uuid;
  v_unrelated_personal_place uuid;
  v_expense uuid;
  v_settlement uuid;
  v_removed_personal_notification uuid;
  v_unrelated_personal_notification uuid;
  v_rows integer;
begin
  select array_agg(p.id order by u.email)
    into v_profiles
  from auth.users u
  join public.profiles p on p.id=u.id
  where u.email in (
    'travelmate-authz-1@example.com',
    'travelmate-authz-2@example.com',
    'travelmate-authz-3@example.com',
    'travelmate-authz-4@example.com',
    'travelmate-authz-5@example.com'
  );

  if coalesce(array_length(v_profiles,1),0)<>5 then
    raise exception 'TEST FAILED: the five Auth/profile fixtures disappeared during setup';
  end if;

  v_owner:=v_profiles[1];
  v_admin:=v_profiles[2];
  v_member:=v_profiles[3];
  v_removed:=v_profiles[4];
  v_unrelated:=v_profiles[5];

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claim.role','authenticated',true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);

  insert into public.trips(user_id,title,destination,currency)
  values(v_owner,'SELECT isolation test','Disposable','INR')
  returning id into v_trip;

  insert into public.trip_members(trip_id,user_id,role,status,added_by)
  values(v_trip,v_admin,'admin','active',v_owner);
  insert into public.trip_members(trip_id,user_id,role,status,added_by)
  values(v_trip,v_member,'member','active',v_owner);
  insert into public.trip_members(trip_id,user_id,role,status,added_by,removed_at)
  values(v_trip,v_removed,'member','removed',v_owner,now());

  insert into public.itinerary_days(trip_id,day_number,date,title)
  values(v_trip,1,current_date,'SELECT isolation day')
  returning id into v_day;

  insert into public.activities(itinerary_day_id,title)
  values(v_day,'SELECT isolation activity')
  returning id into v_activity;

  insert into public.places(user_id,trip_id,name,location)
  values(v_owner,v_trip,'Direct trip place','Disposable')
  returning id into v_direct_place;

  insert into public.places(user_id,name,location)
  values(v_owner,'Linked personal place','Disposable')
  returning id into v_linked_place;

  insert into public.trip_places(trip_id,place_id,added_by,notes)
  values(v_trip,v_linked_place,v_owner,'SELECT isolation fixture')
  returning id into v_trip_place;

  perform set_config('request.jwt.claim.sub',v_member::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_member::text,'role','authenticated')::text,true);
  insert into public.places(user_id,name,location)
  values(v_member,'Member unlinked personal place','Disposable')
  returning id into v_member_personal_place;

  perform set_config('request.jwt.claim.sub',v_unrelated::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_unrelated::text,'role','authenticated')::text,true);
  insert into public.places(user_id,name,location)
  values(v_unrelated,'Unrelated unlinked personal place','Disposable')
  returning id into v_unrelated_personal_place;

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);

  insert into public.expenses(
    trip_id,title,amount,currency_code,paid_by,created_by,category
  )
  values(v_trip,'SELECT isolation expense',100,'INR',v_owner,v_owner,'TRAVEL')
  returning id into v_expense;

  insert into public.expense_splits(expense_id,user_id,share_amount)
  values
    (v_expense,v_owner,50),
    (v_expense,v_member,50);

  insert into public.expense_settlements(
    trip_id,from_user_id,to_user_id,amount,currency_code,created_by
  )
  values(v_trip,v_member,v_owner,10,'INR',v_owner)
  returning id into v_settlement;

  insert into public.notifications(user_id,trip_id,title,message)
  values
    (v_owner,v_trip,'Owner SELECT fixture','Owner notification'),
    (v_admin,v_trip,'Admin SELECT fixture','Admin notification'),
    (v_member,v_trip,'Member SELECT fixture','Member notification'),
    (v_removed,v_trip,'Removed SELECT fixture','Removed notification'),
    (v_unrelated,v_trip,'Unrelated SELECT fixture','Unrelated notification');

  insert into public.notifications(user_id,title,message)
  values(v_removed,'Removed personal SELECT fixture','Personal notification after removal')
  returning id into v_removed_personal_notification;
  insert into public.notifications(user_id,title,message)
  values(v_unrelated,'Unrelated personal SELECT fixture','Unrelated personal notification')
  returning id into v_unrelated_personal_notification;

  if v_trip is null or v_day is null or v_activity is null
    or v_direct_place is null or v_linked_place is null or v_trip_place is null
    or v_member_personal_place is null or v_unrelated_personal_place is null
    or v_expense is null or v_settlement is null
    or v_removed_personal_notification is null or v_unrelated_personal_notification is null then
    raise exception 'TEST FAILED: one or more SELECT isolation fixture rows were not created';
  end if;

  select count(*) into v_rows from public.trip_members where trip_id=v_trip;
  if v_rows<>4 then raise exception 'TEST FAILED: expected owner, admin, member, and removed trip memberships'; end if;
  select count(*) into v_rows from public.expense_splits where expense_id=v_expense;
  if v_rows<>2 then raise exception 'TEST FAILED: expected two expense split fixture rows'; end if;
  select count(*) into v_rows from public.notifications where trip_id=v_trip;
  if v_rows<>5 then raise exception 'TEST FAILED: expected one trip notification per test user'; end if;
  select count(*) into v_rows
  from public.notifications
  where id in (v_removed_personal_notification,v_unrelated_personal_notification)
    and trip_id is null;
  if v_rows<>2 then raise exception 'TEST FAILED: expected the removed and unrelated users'' personal notifications'; end if;

  perform set_config('travelmate.select_owner',v_owner::text,true);
  perform set_config('travelmate.select_admin',v_admin::text,true);
  perform set_config('travelmate.select_member',v_member::text,true);
  perform set_config('travelmate.select_removed',v_removed::text,true);
  perform set_config('travelmate.select_unrelated',v_unrelated::text,true);
  perform set_config('travelmate.select_trip',v_trip::text,true);
  perform set_config('travelmate.select_day',v_day::text,true);
  perform set_config('travelmate.select_activity',v_activity::text,true);
  perform set_config('travelmate.select_direct_place',v_direct_place::text,true);
  perform set_config('travelmate.select_linked_place',v_linked_place::text,true);
  perform set_config('travelmate.select_trip_place',v_trip_place::text,true);
  perform set_config('travelmate.select_member_personal_place',v_member_personal_place::text,true);
  perform set_config('travelmate.select_unrelated_personal_place',v_unrelated_personal_place::text,true);
  perform set_config('travelmate.select_expense',v_expense::text,true);
  perform set_config('travelmate.select_settlement',v_settlement::text,true);
  perform set_config('travelmate.select_removed_personal_notification',v_removed_personal_notification::text,true);
  perform set_config('travelmate.select_unrelated_personal_notification',v_unrelated_personal_notification::text,true);
end
$fixture_setup$;

set local role authenticated;

do $authenticated_matrix$
declare
  v_owner uuid:=current_setting('travelmate.select_owner')::uuid;
  v_admin uuid:=current_setting('travelmate.select_admin')::uuid;
  v_member uuid:=current_setting('travelmate.select_member')::uuid;
  v_removed uuid:=current_setting('travelmate.select_removed')::uuid;
  v_unrelated uuid:=current_setting('travelmate.select_unrelated')::uuid;
  v_trip uuid:=current_setting('travelmate.select_trip')::uuid;
  v_day uuid:=current_setting('travelmate.select_day')::uuid;
  v_activity uuid:=current_setting('travelmate.select_activity')::uuid;
  v_direct_place uuid:=current_setting('travelmate.select_direct_place')::uuid;
  v_linked_place uuid:=current_setting('travelmate.select_linked_place')::uuid;
  v_member_personal_place uuid:=current_setting('travelmate.select_member_personal_place')::uuid;
  v_unrelated_personal_place uuid:=current_setting('travelmate.select_unrelated_personal_place')::uuid;
  v_expense uuid:=current_setting('travelmate.select_expense')::uuid;
  v_removed_personal_notification uuid:=current_setting('travelmate.select_removed_personal_notification')::uuid;
  v_unrelated_personal_notification uuid:=current_setting('travelmate.select_unrelated_personal_notification')::uuid;
  v_user uuid;
  v_expected integer;
  v_rows integer;
  v_label text;
begin
  for v_user,v_expected,v_label in
    select subject.user_id,subject.expected,subject.label
    from (values
      (v_owner,1,'owner'),
      (v_admin,1,'admin'),
      (v_member,1,'regular member'),
      (v_removed,0,'removed member'),
      (v_unrelated,0,'unrelated user')
    ) as subject(user_id,expected,label)
  loop
    perform set_config('request.jwt.claim.sub',v_user::text,true);
    perform set_config('request.jwt.claim.role','authenticated',true);
    perform set_config('request.jwt.claims',
      jsonb_build_object('sub',v_user::text,'role','authenticated')::text,true);

    select count(*) into v_rows from public.trips where id=v_trip;
    if v_rows<>v_expected then
      raise exception 'TEST FAILED: % SELECT trips expected %, got %',v_label,v_expected,v_rows;
    end if;

    select count(*) into v_rows from public.trip_members where trip_id=v_trip;
    if v_rows<>v_expected*4 then
      raise exception 'TEST FAILED: % SELECT trip_members expected %, got %',v_label,v_expected*4,v_rows;
    end if;

    select count(*) into v_rows from public.itinerary_days where id=v_day;
    if v_rows<>v_expected then
      raise exception 'TEST FAILED: % SELECT itinerary_days expected %, got %',v_label,v_expected,v_rows;
    end if;

    select count(*) into v_rows from public.activities where id=v_activity;
    if v_rows<>v_expected then
      raise exception 'TEST FAILED: % SELECT activities expected %, got %',v_label,v_expected,v_rows;
    end if;

    select count(*) into v_rows
    from public.places
    where id in (v_direct_place,v_linked_place);
    if v_rows<>v_expected*2 then
      raise exception 'TEST FAILED: % SELECT places expected %, got %',v_label,v_expected*2,v_rows;
    end if;

    select count(*) into v_rows from public.places where id=v_member_personal_place;
    if v_rows<>(case when v_user=v_member then 1 else 0 end) then
      raise exception 'TEST FAILED: % SELECT of the member''s unlinked personal place expected %, got %',
        v_label,case when v_user=v_member then 1 else 0 end,v_rows;
    end if;

    select count(*) into v_rows from public.places where id=v_unrelated_personal_place;
    if v_rows<>(case when v_user=v_unrelated then 1 else 0 end) then
      raise exception 'TEST FAILED: % SELECT of the unrelated user''s unlinked personal place expected %, got %',
        v_label,case when v_user=v_unrelated then 1 else 0 end,v_rows;
    end if;

    select count(*) into v_rows
    from public.trip_places
    where trip_id=v_trip and place_id=v_linked_place;
    if v_rows<>v_expected then
      raise exception 'TEST FAILED: % SELECT trip_places expected %, got %',v_label,v_expected,v_rows;
    end if;

    select count(*) into v_rows from public.expenses where id=v_expense;
    if v_rows<>v_expected then
      raise exception 'TEST FAILED: % SELECT expenses expected %, got %',v_label,v_expected,v_rows;
    end if;

    select count(*) into v_rows from public.expense_splits where expense_id=v_expense;
    if v_rows<>v_expected*2 then
      raise exception 'TEST FAILED: % SELECT expense_splits expected %, got %',v_label,v_expected*2,v_rows;
    end if;

    select count(*) into v_rows
    from public.expense_settlements
    where trip_id=v_trip and amount=10;
    if v_rows<>v_expected then
      raise exception 'TEST FAILED: % SELECT expense_settlements expected %, got %',v_label,v_expected,v_rows;
    end if;

    select count(*) into v_rows
    from public.notifications
    where trip_id=v_trip and user_id=v_user;
    if v_rows<>v_expected then
      raise exception 'TEST FAILED: % SELECT own trip notification expected %, got %',v_label,v_expected,v_rows;
    end if;

    select count(*) into v_rows
    from public.notifications
    where trip_id=v_trip and user_id<>v_user;
    if v_rows<>0 then
      raise exception 'TEST FAILED: % SELECT exposed another user''s notification; expected 0, got %',v_label,v_rows;
    end if;

    select count(*) into v_rows
    from public.notifications
    where id=v_removed_personal_notification;
    if v_rows<>(case when v_user=v_removed then 1 else 0 end) then
      raise exception 'TEST FAILED: % SELECT of the removed user''s personal notification expected %, got %',
        v_label,case when v_user=v_removed then 1 else 0 end,v_rows;
    end if;

    select count(*) into v_rows
    from public.notifications
    where id=v_unrelated_personal_notification;
    if v_rows<>(case when v_user=v_unrelated then 1 else 0 end) then
      raise exception 'TEST FAILED: % SELECT of the unrelated user''s personal notification expected %, got %',
        v_label,case when v_user=v_unrelated then 1 else 0 end,v_rows;
    end if;
  end loop;
end
$authenticated_matrix$;

reset role;
set local role anon;

do $anonymous_matrix$
declare
  v_table text;
begin
  perform set_config('request.jwt.claim.sub','',true);
  perform set_config('request.jwt.claim.role','anon',true);
  perform set_config('request.jwt.claims','{"role":"anon"}',true);

  for v_table in
    select table_name
    from (values
      ('trips'),
      ('trip_members'),
      ('itinerary_days'),
      ('activities'),
      ('places'),
      ('trip_places'),
      ('expenses'),
      ('expense_splits'),
      ('expense_settlements'),
      ('notifications')
    ) as tables(table_name)
  loop
    begin
      execute format('select count(*) from public.%I',v_table);
      raise exception 'TEST FAILED: anonymous SELECT unexpectedly succeeded on public.%',v_table;
    exception when insufficient_privilege then
      null;
    end;
  end loop;
end
$anonymous_matrix$;

reset role;
rollback;
