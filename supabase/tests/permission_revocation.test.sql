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
  v_owner_member uuid;
  v_member_row uuid;
  v_day uuid;
  v_activity uuid;
  v_direct_place uuid;
  v_linked_place uuid;
  v_trip_place uuid;
  v_expense uuid;
  v_settlement uuid;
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
  values(v_owner,'Permission revocation test','Disposable','INR')
  returning id into v_trip;

  select id into v_owner_member
  from public.trip_members
  where trip_id=v_trip and user_id=v_owner and role='owner' and status='active';

  insert into public.trip_members(trip_id,user_id,role,status,added_by)
  values(v_trip,v_admin,'admin','active',v_owner);
  insert into public.trip_members(trip_id,user_id,role,status,added_by)
  values(v_trip,v_member,'member','active',v_owner)
  returning id into v_member_row;
  insert into public.trip_members(trip_id,user_id,role,status,added_by,removed_at)
  values(v_trip,v_removed,'member','removed',v_owner,now());

  insert into public.itinerary_days(trip_id,day_number,date,title)
  values(v_trip,1,current_date,'Permission revocation day')
  returning id into v_day;

  insert into public.activities(itinerary_day_id,title)
  values(v_day,'Permission revocation activity')
  returning id into v_activity;

  insert into public.places(user_id,trip_id,name,location)
  values(v_owner,v_trip,'Permission test direct place','Disposable')
  returning id into v_direct_place;

  insert into public.places(user_id,name,location)
  values(v_owner,'Permission test linked place','Disposable')
  returning id into v_linked_place;
  insert into public.trip_places(trip_id,place_id,added_by,notes)
  values(v_trip,v_linked_place,v_owner,'Permission revocation fixture')
  returning id into v_trip_place;

  insert into public.expenses(
    trip_id,title,amount,currency_code,paid_by,created_by,category
  )
  values(v_trip,'Permission revocation expense',100,'INR',v_owner,v_owner,'TRAVEL')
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
  values(v_member,v_trip,'Permission test notification','Member trip notification');

  if v_trip is null or v_owner_member is null or v_member_row is null
    or v_day is null or v_activity is null or v_direct_place is null
    or v_linked_place is null or v_trip_place is null
    or v_expense is null or v_settlement is null then
    raise exception 'TEST FAILED: one or more permission test fixture rows were not created';
  end if;

  perform set_config('travelmate.permission_owner',v_owner::text,true);
  perform set_config('travelmate.permission_admin',v_admin::text,true);
  perform set_config('travelmate.permission_member',v_member::text,true);
  perform set_config('travelmate.permission_removed',v_removed::text,true);
  perform set_config('travelmate.permission_unrelated',v_unrelated::text,true);
  perform set_config('travelmate.permission_trip',v_trip::text,true);
  perform set_config('travelmate.permission_owner_member',v_owner_member::text,true);
  perform set_config('travelmate.permission_member_row',v_member_row::text,true);
  perform set_config('travelmate.permission_day',v_day::text,true);
  perform set_config('travelmate.permission_activity',v_activity::text,true);
  perform set_config('travelmate.permission_direct_place',v_direct_place::text,true);
  perform set_config('travelmate.permission_linked_place',v_linked_place::text,true);
  perform set_config('travelmate.permission_trip_place',v_trip_place::text,true);
  perform set_config('travelmate.permission_expense',v_expense::text,true);
  perform set_config('travelmate.permission_settlement',v_settlement::text,true);
end
$fixture_setup$;

set local role authenticated;

do $permission_matrix$
declare
  v_owner uuid:=current_setting('travelmate.permission_owner')::uuid;
  v_admin uuid:=current_setting('travelmate.permission_admin')::uuid;
  v_member uuid:=current_setting('travelmate.permission_member')::uuid;
  v_removed uuid:=current_setting('travelmate.permission_removed')::uuid;
  v_unrelated uuid:=current_setting('travelmate.permission_unrelated')::uuid;
  v_trip uuid:=current_setting('travelmate.permission_trip')::uuid;
  v_owner_member uuid:=current_setting('travelmate.permission_owner_member')::uuid;
  v_member_row uuid:=current_setting('travelmate.permission_member_row')::uuid;
  v_day uuid:=current_setting('travelmate.permission_day')::uuid;
  v_activity uuid:=current_setting('travelmate.permission_activity')::uuid;
  v_direct_place uuid:=current_setting('travelmate.permission_direct_place')::uuid;
  v_linked_place uuid:=current_setting('travelmate.permission_linked_place')::uuid;
  v_trip_place uuid:=current_setting('travelmate.permission_trip_place')::uuid;
  v_expense uuid:=current_setting('travelmate.permission_expense')::uuid;
  v_settlement uuid:=current_setting('travelmate.permission_settlement')::uuid;
  v_rows integer;
  v_granted boolean;
  v_is_overridden boolean;
  v_owner_count integer;
  v_sqlstate text;
  v_override_before jsonb;
  v_override_after jsonb;
begin
  perform set_config('request.jwt.claim.sub',v_member::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_member::text,'role','authenticated')::text,true);

  select count(*) into v_rows from public.trips where id=v_trip;
  if v_rows<>1 then raise exception 'TEST FAILED: active member cannot initially SELECT the trip'; end if;
  select count(*) into v_rows from public.trip_members where trip_id=v_trip;
  if v_rows<>4 then raise exception 'TEST FAILED: active member cannot initially SELECT all trip memberships'; end if;
  select count(*) into v_rows from public.itinerary_days where id=v_day;
  if v_rows<>1 then raise exception 'TEST FAILED: active member cannot initially SELECT the itinerary day'; end if;
  select count(*) into v_rows from public.activities where id=v_activity;
  if v_rows<>1 then raise exception 'TEST FAILED: active member cannot initially SELECT the activity'; end if;
  select count(*) into v_rows from public.places where id in (v_direct_place,v_linked_place);
  if v_rows<>2 then raise exception 'TEST FAILED: active member cannot initially SELECT trip places'; end if;
  select count(*) into v_rows from public.trip_places where id=v_trip_place;
  if v_rows<>1 then raise exception 'TEST FAILED: active member cannot initially SELECT the trip-place link'; end if;
  select count(*) into v_rows from public.notifications where trip_id=v_trip and user_id=v_member;
  if v_rows<>1 then raise exception 'TEST FAILED: active member cannot initially SELECT their trip notification'; end if;
  select count(*) into v_rows from public.expenses where id=v_expense;
  if v_rows<>1 then raise exception 'TEST FAILED: active member cannot initially SELECT the expense'; end if;
  select count(*) into v_rows from public.expense_splits where expense_id=v_expense;
  if v_rows<>2 then raise exception 'TEST FAILED: active member cannot initially SELECT every expense split'; end if;
  select count(*) into v_rows from public.expense_settlements where id=v_settlement;
  if v_rows<>1 then raise exception 'TEST FAILED: active member cannot initially SELECT the settlement'; end if;

  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_admin::text,'role','authenticated')::text,true);
  select count(*) into v_rows from public.trips where id=v_trip;
  if v_rows<>1 then raise exception 'TEST FAILED: admin lost trip access during member permission setup'; end if;
  select count(*) into v_rows from public.expenses where id=v_expense;
  if v_rows<>1 then raise exception 'TEST FAILED: admin lost expense access during member permission setup'; end if;

  perform set_config('request.jwt.claim.sub',v_removed::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_removed::text,'role','authenticated')::text,true);
  select count(*) into v_rows from public.trips where id=v_trip;
  if v_rows<>0 then raise exception 'TEST FAILED: pre-existing removed user can SELECT the trip'; end if;
  select count(*) into v_rows from public.expenses where id=v_expense;
  if v_rows<>0 then raise exception 'TEST FAILED: pre-existing removed user can SELECT the expense'; end if;

  perform set_config('request.jwt.claim.sub',v_unrelated::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_unrelated::text,'role','authenticated')::text,true);
  select count(*) into v_rows from public.trips where id=v_trip;
  if v_rows<>0 then raise exception 'TEST FAILED: unrelated user can initially SELECT the trip'; end if;
  select count(*) into v_rows from public.expenses where id=v_expense;
  if v_rows<>0 then raise exception 'TEST FAILED: unrelated user can initially SELECT the expense'; end if;

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);
  perform public.update_member_permission(v_member_row,'view_trip',false,true);

  select granted,is_overridden into v_granted,v_is_overridden
  from public.trip_member_permissions
  where trip_member_id=v_member_row and permission_key='view_trip';
  if not found or v_granted is distinct from false or v_is_overridden is distinct from true then
    raise exception 'TEST FAILED: view_trip revocation did not persist as an active member override';
  end if;

  perform set_config('request.jwt.claim.sub',v_member::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_member::text,'role','authenticated')::text,true);
  select count(*) into v_rows from public.trips where id=v_trip;
  if v_rows<>0 then raise exception 'TEST FAILED: member retained trip SELECT after view_trip was revoked'; end if;
  select count(*) into v_rows from public.trip_members where trip_id=v_trip;
  if v_rows<>0 then raise exception 'TEST FAILED: member retained membership SELECT after view_trip was revoked'; end if;
  select count(*) into v_rows from public.itinerary_days where id=v_day;
  if v_rows<>0 then raise exception 'TEST FAILED: member retained itinerary SELECT after view_trip was revoked'; end if;
  select count(*) into v_rows from public.activities where id=v_activity;
  if v_rows<>0 then raise exception 'TEST FAILED: member retained activity SELECT after view_trip was revoked'; end if;
  select count(*) into v_rows from public.places where id in (v_direct_place,v_linked_place);
  if v_rows<>0 then raise exception 'TEST FAILED: member retained trip-place SELECT after view_trip was revoked'; end if;
  select count(*) into v_rows from public.trip_places where id=v_trip_place;
  if v_rows<>0 then raise exception 'TEST FAILED: member retained trip-place link SELECT after view_trip was revoked'; end if;
  select count(*) into v_rows from public.notifications where trip_id=v_trip and user_id=v_member;
  if v_rows<>0 then raise exception 'TEST FAILED: member retained trip notification SELECT after view_trip was revoked'; end if;
  select count(*) into v_rows from public.expenses where id=v_expense;
  if v_rows<>0 then raise exception 'TEST FAILED: member retained expense SELECT after view_trip was revoked'; end if;
  select count(*) into v_rows from public.expense_splits where expense_id=v_expense;
  if v_rows<>0 then raise exception 'TEST FAILED: member retained split SELECT after view_trip was revoked'; end if;
  select count(*) into v_rows from public.expense_settlements where id=v_settlement;
  if v_rows<>0 then raise exception 'TEST FAILED: member retained settlement SELECT after view_trip was revoked'; end if;

  perform set_config('request.jwt.claim.sub',v_unrelated::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_unrelated::text,'role','authenticated')::text,true);
  select count(*) into v_rows from public.trips where id=v_trip;
  if v_rows<>0 then raise exception 'TEST FAILED: unrelated user gained trip SELECT after permission changes'; end if;
  select count(*) into v_rows from public.expenses where id=v_expense;
  if v_rows<>0 then raise exception 'TEST FAILED: unrelated user gained expense SELECT after permission changes'; end if;

  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_admin::text,'role','authenticated')::text,true);
  select count(*) into v_rows from public.trips where id=v_trip;
  if v_rows<>1 then raise exception 'TEST FAILED: admin lost trip access when member view_trip was revoked'; end if;
  select count(*) into v_rows from public.expenses where id=v_expense;
  if v_rows<>1 then raise exception 'TEST FAILED: admin lost expense access when member view_trip was revoked'; end if;

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);
  perform public.update_member_permission(v_member_row,'view_trip',true,false);
  select count(*) into v_rows
  from public.trip_member_permissions
  where trip_member_id=v_member_row and permission_key='view_trip';
  if v_rows<>0 then raise exception 'TEST FAILED: restoring role-default view_trip did not remove the override'; end if;

  perform set_config('request.jwt.claim.sub',v_member::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_member::text,'role','authenticated')::text,true);
  select count(*) into v_rows from public.trips where id=v_trip;
  if v_rows<>1 then raise exception 'TEST FAILED: member did not regain trip SELECT after view_trip was restored'; end if;
  select count(*) into v_rows from public.expenses where id=v_expense;
  if v_rows<>1 then raise exception 'TEST FAILED: member did not regain expense SELECT with restored view_trip'; end if;

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);
  perform public.update_member_permission(v_member_row,'view_expenses',false,true);
  select granted,is_overridden into v_granted,v_is_overridden
  from public.trip_member_permissions
  where trip_member_id=v_member_row and permission_key='view_expenses';
  if not found or v_granted is distinct from false or v_is_overridden is distinct from true then
    raise exception 'TEST FAILED: view_expenses revocation did not persist as an active member override';
  end if;

  perform set_config('request.jwt.claim.sub',v_member::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_member::text,'role','authenticated')::text,true);
  select count(*) into v_rows from public.trips where id=v_trip;
  if v_rows<>1 then raise exception 'TEST FAILED: view_expenses revocation incorrectly removed trip access'; end if;
  select count(*) into v_rows from public.itinerary_days where id=v_day;
  if v_rows<>1 then raise exception 'TEST FAILED: view_expenses revocation incorrectly removed itinerary access'; end if;
  select count(*) into v_rows from public.expenses where id=v_expense;
  if v_rows<>0 then raise exception 'TEST FAILED: member retained expense SELECT after view_expenses was revoked'; end if;
  select count(*) into v_rows from public.expense_splits where expense_id=v_expense;
  if v_rows<>0 then raise exception 'TEST FAILED: member retained split SELECT after view_expenses was revoked'; end if;
  select count(*) into v_rows from public.expense_settlements where id=v_settlement;
  if v_rows<>0 then raise exception 'TEST FAILED: member retained settlement SELECT after view_expenses was revoked'; end if;

  perform set_config('request.jwt.claim.sub',v_unrelated::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_unrelated::text,'role','authenticated')::text,true);
  select count(*) into v_rows from public.trips where id=v_trip;
  if v_rows<>0 then raise exception 'TEST FAILED: unrelated user gained trip SELECT after view_expenses changes'; end if;
  select count(*) into v_rows from public.expenses where id=v_expense;
  if v_rows<>0 then raise exception 'TEST FAILED: unrelated user gained expense SELECT after view_expenses changes'; end if;

  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_admin::text,'role','authenticated')::text,true);
  select count(*) into v_rows from public.trips where id=v_trip;
  if v_rows<>1 then raise exception 'TEST FAILED: admin lost trip access when member view_expenses was revoked'; end if;
  select count(*) into v_rows from public.expenses where id=v_expense;
  if v_rows<>1 then raise exception 'TEST FAILED: admin lost expense access when member view_expenses was revoked'; end if;

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);
  perform public.update_member_permission(v_member_row,'view_expenses',true,false);
  select count(*) into v_rows
  from public.trip_member_permissions
  where trip_member_id=v_member_row and permission_key='view_expenses';
  if v_rows<>0 then raise exception 'TEST FAILED: restoring role-default view_expenses did not remove the override'; end if;

  perform set_config('request.jwt.claim.sub',v_member::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_member::text,'role','authenticated')::text,true);
  select count(*) into v_rows from public.trips where id=v_trip;
  if v_rows<>1 then raise exception 'TEST FAILED: member lost trip SELECT after view_expenses was restored'; end if;
  select count(*) into v_rows from public.expenses where id=v_expense;
  if v_rows<>1 then raise exception 'TEST FAILED: member did not regain expense SELECT after view_expenses was restored'; end if;
  select count(*) into v_rows from public.expense_splits where expense_id=v_expense;
  if v_rows<>2 then raise exception 'TEST FAILED: member did not regain all expense splits after view_expenses was restored'; end if;
  select count(*) into v_rows from public.expense_settlements where id=v_settlement;
  if v_rows<>1 then raise exception 'TEST FAILED: member did not regain settlement SELECT after view_expenses was restored'; end if;

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);
  perform public.update_member_permission(v_owner_member,'view_trip',false,true);
  perform public.update_member_permission(v_owner_member,'view_expenses',false,true);

  select count(*) into v_rows from public.trip_member_permissions
  where trip_member_id=v_owner_member and permission_key in ('view_trip','view_expenses')
    and granted=false and is_overridden=true;
  if v_rows<>2 then raise exception 'TEST FAILED: owner permission overrides did not persist'; end if;
  select count(*) into v_rows from public.trips where id=v_trip;
  if v_rows<>1 then raise exception 'TEST FAILED: false view_trip override removed owner access'; end if;
  select count(*) into v_rows from public.expenses where id=v_expense;
  if v_rows<>1 then raise exception 'TEST FAILED: false view_expenses override removed owner access'; end if;
  select count(*) into v_owner_count from public.trip_members
  where trip_id=v_trip and role='owner' and status='active';
  if v_owner_count<>1 then raise exception 'TEST FAILED: permission changes violated the active-owner invariant'; end if;
  select count(*) into v_rows from public.trip_members
  where id=v_owner_member and user_id=v_owner and role='owner' and status='active';
  if v_rows<>1 then raise exception 'TEST FAILED: permission changes altered the owner membership'; end if;

  perform public.update_member_permission(v_owner_member,'view_trip',true,false);
  perform public.update_member_permission(v_owner_member,'view_expenses',true,false);

  begin
    perform public.remove_trip_member(v_owner_member);
    raise exception 'TEST FAILED: remove_trip_member unexpectedly removed the owner';
  exception when raise_exception then
    if sqlerrm<>'Member cannot be removed' then raise; end if;
  end;
  select count(*) into v_owner_count from public.trip_members
  where trip_id=v_trip and role='owner' and status='active';
  if v_owner_count<>1 then raise exception 'TEST FAILED: owner-removal attempt violated the active-owner invariant'; end if;

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);
  perform public.update_member_permission(v_member_row,'view_expenses',false,true);

  select mp.granted,mp.is_overridden
    into v_granted,v_is_overridden
  from public.trip_member_permissions mp
  where mp.trip_member_id=v_member_row and mp.permission_key='view_expenses';
  if not found or v_granted is distinct from false or v_is_overridden is distinct from true then
    raise exception 'TEST FAILED: stale view_expenses override was not created before member removal';
  end if;
  select coalesce(jsonb_agg(to_jsonb(mp) order by mp.permission_key),'[]'::jsonb)
    into v_override_before
  from public.trip_member_permissions mp
  where mp.trip_member_id=v_member_row;
  if jsonb_array_length(v_override_before)<>1 then
    raise exception 'TEST FAILED: unexpected member permission overrides existed before the unauthorized admin attempt';
  end if;

  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_admin::text,'role','authenticated')::text,true);
  begin
    perform public.update_member_permission(v_member_row,'view_trip',false,true);
    raise exception 'TEST FAILED: admin unexpectedly changed a member permission';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001'
      or sqlerrm<>'Only the owner can manage member permissions' then
      raise;
    end if;
  end;

  select coalesce(jsonb_agg(to_jsonb(mp) order by mp.permission_key),'[]'::jsonb)
    into v_override_after
  from public.trip_member_permissions mp
  where mp.trip_member_id=v_member_row;
  if v_override_after is distinct from v_override_before then
    raise exception 'TEST FAILED: unauthorized admin attempt created or modified the member permission override';
  end if;
  select count(*) into v_rows
  from public.trip_member_permissions
  where trip_member_id=v_member_row;
  if v_rows<>1 then
    raise exception 'TEST FAILED: unauthorized admin attempt changed the member permission override count';
  end if;

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);
  perform public.remove_trip_member(v_member_row);
  select count(*) into v_rows from public.trip_members
  where id=v_member_row and status='removed' and removed_at is not null;
  if v_rows<>1 then raise exception 'TEST FAILED: remove_trip_member did not persist the removed status'; end if;

  perform set_config('request.jwt.claim.sub',v_member::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_member::text,'role','authenticated')::text,true);
  select count(*) into v_rows from public.trips where id=v_trip;
  if v_rows<>0 then raise exception 'TEST FAILED: removed member retained trip SELECT'; end if;
  select count(*) into v_rows from public.expenses where id=v_expense;
  if v_rows<>0 then raise exception 'TEST FAILED: removed member retained expense SELECT'; end if;

  perform set_config('request.jwt.claim.sub',v_unrelated::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_unrelated::text,'role','authenticated')::text,true);
  select count(*) into v_rows from public.trips where id=v_trip;
  if v_rows<>0 then raise exception 'TEST FAILED: unrelated user gained trip SELECT after member removal'; end if;
  select count(*) into v_rows from public.expenses where id=v_expense;
  if v_rows<>0 then raise exception 'TEST FAILED: unrelated user gained expense SELECT after member removal'; end if;

  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_admin::text,'role','authenticated')::text,true);
  select count(*) into v_rows from public.trips where id=v_trip;
  if v_rows<>1 then raise exception 'TEST FAILED: removing the member affected admin trip access'; end if;
  select count(*) into v_rows from public.expenses where id=v_expense;
  if v_rows<>1 then raise exception 'TEST FAILED: removing the member affected admin expense access'; end if;
end
$permission_matrix$;

reset role;

do $reactivation_timestamp$
declare
  v_member_row uuid:=current_setting('travelmate.permission_member_row')::uuid;
  v_rows integer;
begin
  perform set_config(
    'request.jwt.claim.sub',
    current_setting('travelmate.permission_owner'),
    true
  );
  perform set_config(
    'request.jwt.claims',
    jsonb_build_object(
      'sub',current_setting('travelmate.permission_owner'),
      'role','authenticated'
    )::text,
    true
  );
  update public.trip_members
  set removed_at=transaction_timestamp()-interval '1 second'
  where id=v_member_row and status='removed';
  get diagnostics v_rows=row_count;
  if v_rows<>1 then
    raise exception 'TEST FAILED: could not prepare the removed fixture for same-transaction invitation reactivation';
  end if;
end
$reactivation_timestamp$;

set local role authenticated;

do $reactivation$
declare
  v_owner uuid:=current_setting('travelmate.permission_owner')::uuid;
  v_admin uuid:=current_setting('travelmate.permission_admin')::uuid;
  v_member uuid:=current_setting('travelmate.permission_member')::uuid;
  v_unrelated uuid:=current_setting('travelmate.permission_unrelated')::uuid;
  v_trip uuid:=current_setting('travelmate.permission_trip')::uuid;
  v_member_row uuid:=current_setting('travelmate.permission_member_row')::uuid;
  v_day uuid:=current_setting('travelmate.permission_day')::uuid;
  v_expense uuid:=current_setting('travelmate.permission_expense')::uuid;
  v_invite_token text;
  v_accepted boolean;
  v_outcome text;
  v_returned_trip uuid;
  v_rows integer;
  v_owner_count integer;
begin
  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claim.role','authenticated',true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);

  select invite_token into v_invite_token
  from public.create_trip_invitation(
    v_trip,'travelmate-authz-3@example.com','member',7
  );
  if v_invite_token is null then raise exception 'TEST FAILED: owner could not create the reactivation invitation'; end if;

  perform set_config('request.jwt.claim.sub',v_member::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_member::text,'role','authenticated')::text,true);
  select accepted,outcome,trip_id
    into v_accepted,v_outcome,v_returned_trip
  from public.accept_trip_invitation(v_invite_token);
  if v_accepted is distinct from true
    or v_outcome is distinct from 'accepted'
    or v_returned_trip is distinct from v_trip then
    raise exception 'TEST FAILED: removed member was not reactivated through a fresh invitation';
  end if;

  select count(*) into v_rows
  from public.trip_members
  where id=v_member_row and status='active' and role='member' and removed_at is null;
  if v_rows<>1 then raise exception 'TEST FAILED: accepted invitation did not restore active member status'; end if;
  select count(*) into v_rows
  from public.trip_member_permissions
  where trip_member_id=v_member_row;
  if v_rows<>0 then raise exception 'TEST FAILED: reactivation retained stale member permission overrides'; end if;
  select count(*) into v_rows from public.trips where id=v_trip;
  if v_rows<>1 then raise exception 'TEST FAILED: reactivated member did not regain trip SELECT'; end if;
  select count(*) into v_rows from public.itinerary_days where id=v_day;
  if v_rows<>1 then raise exception 'TEST FAILED: reactivated member did not regain itinerary SELECT'; end if;
  select count(*) into v_rows from public.expenses where id=v_expense;
  if v_rows<>1 then raise exception 'TEST FAILED: reactivated member did not regain expense SELECT from role defaults'; end if;

  perform set_config('request.jwt.claim.sub',v_unrelated::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_unrelated::text,'role','authenticated')::text,true);
  select count(*) into v_rows from public.trips where id=v_trip;
  if v_rows<>0 then raise exception 'TEST FAILED: unrelated user gained trip SELECT after reactivation'; end if;
  select count(*) into v_rows from public.expenses where id=v_expense;
  if v_rows<>0 then raise exception 'TEST FAILED: unrelated user gained expense SELECT after reactivation'; end if;

  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_admin::text,'role','authenticated')::text,true);
  select count(*) into v_rows from public.trips where id=v_trip;
  if v_rows<>1 then raise exception 'TEST FAILED: reactivation affected admin trip access'; end if;
  select count(*) into v_rows from public.expenses where id=v_expense;
  if v_rows<>1 then raise exception 'TEST FAILED: reactivation affected admin expense access'; end if;

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);
  select count(*) into v_owner_count from public.trip_members
  where trip_id=v_trip and role='owner' and status='active';
  if v_owner_count<>1 then raise exception 'TEST FAILED: reactivation violated the active-owner invariant'; end if;
end
$reactivation$;

reset role;
rollback;
