-- Run only against a disposable database after all five baseline migrations.
-- Requires four existing public.profiles rows and a database-owner connection.
begin;

do $setup$
declare
  v_owner uuid;
  v_requester uuid;
  v_target uuid;
  v_target_email text;
  v_unrelated uuid;
  v_planning_trip uuid;
  v_active_trip uuid;
  v_completed_trip uuid;
  v_archived_trip uuid;
  v_pending_trip uuid;
begin
  select id into v_owner from public.profiles order by id limit 1 offset 0;
  select id into v_requester from public.profiles order by id limit 1 offset 1;
  select id into v_target from public.profiles order by id limit 1 offset 2;
  select id into v_unrelated from public.profiles order by id limit 1 offset 3;
  if v_owner is null or v_requester is null or v_target is null or v_unrelated is null then
    raise exception 'Test fixture required: create at least four auth users/profiles';
  end if;
  select email into v_target_email from auth.users where id=v_target;

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  insert into public.trips(user_id,title,destination,created_by,status)
  values(v_owner,'Profile test planning','Test',v_owner,'planning')
  returning id into v_planning_trip;
  insert into public.trips(user_id,title,destination,created_by,status)
  values(v_owner,'Profile test active','Test',v_owner,'planning')
  returning id into v_active_trip;
  insert into public.trips(user_id,title,destination,created_by,status)
  values(v_owner,'Profile test completed','Test',v_owner,'planning')
  returning id into v_completed_trip;
  insert into public.trips(user_id,title,destination,created_by,status,archived_at)
  values(v_owner,'Profile test archived','Test',v_owner,'planning',null)
  returning id into v_archived_trip;
  insert into public.trips(user_id,title,destination,created_by,status)
  values(v_owner,'Profile test pending invitation','Test',v_owner,'planning')
  returning id into v_pending_trip;

  update public.trips set status='active' where id=v_active_trip;
  update public.trips set status='completed' where id=v_completed_trip;
  update public.trips set status='archived',archived_at=now() where id=v_archived_trip;

  insert into public.trip_members(trip_id,user_id,role,status,added_by)
  select trip_id,member_id,'member','active',v_owner
  from unnest(
    array[v_planning_trip,v_active_trip,v_completed_trip,v_archived_trip],
    array[v_requester,v_requester,v_requester,v_requester]
  ) as fixtures(trip_id,member_id);
  insert into public.trip_members(trip_id,user_id,role,status,added_by)
  select trip_id,v_target,'member','active',v_owner
  from unnest(array[v_planning_trip,v_active_trip,v_completed_trip,v_archived_trip]) as fixtures(trip_id);

  insert into public.trip_invitations(trip_id,invited_by,email,token_hash)
  values(
    v_pending_trip,
    v_owner,
    v_target_email,
    repeat('a',64)
  );
  if not exists(
    select 1 from public.trip_invitations i
    where i.trip_id=v_pending_trip
      and i.email=v_target_email
      and i.status='pending'
  ) then
    raise exception 'TEST FAILED: pending invitation fixture was not created';
  end if;

  perform set_config('travelmate.profile_test.owner',v_owner::text,true);
  perform set_config('travelmate.profile_test.requester',v_requester::text,true);
  perform set_config('travelmate.profile_test.target',v_target::text,true);
  perform set_config('travelmate.profile_test.target_email',v_target_email,true);
  perform set_config('travelmate.profile_test.unrelated',v_unrelated::text,true);
  perform set_config('travelmate.profile_test.planning',v_planning_trip::text,true);
  perform set_config('travelmate.profile_test.active',v_active_trip::text,true);
  perform set_config('travelmate.profile_test.completed',v_completed_trip::text,true);
  perform set_config('travelmate.profile_test.archived',v_archived_trip::text,true);
  perform set_config('travelmate.profile_test.pending',v_pending_trip::text,true);

  if not exists(
    select 1 from storage.buckets
    where id='profile-photos' and public=false and file_size_limit=2097152
      and allowed_mime_types @> array['image/webp','image/jpeg']::text[]
  ) then
    raise exception 'TEST FAILED: profile-photos private bucket configuration is incorrect';
  end if;
  if (select count(*) from pg_policies
      where schemaname='storage' and tablename='objects'
        and policyname in (
          'profile_photos_select','profile_photos_insert',
          'profile_photos_update','profile_photos_delete'
        ))<>4 then
    raise exception 'TEST FAILED: profile photo Storage policies are incomplete';
  end if;
end
$setup$;

set local role authenticated;
do $access_tests$
declare
  v_owner uuid:=current_setting('travelmate.profile_test.owner')::uuid;
  v_requester uuid:=current_setting('travelmate.profile_test.requester')::uuid;
  v_target uuid:=current_setting('travelmate.profile_test.target')::uuid;
  v_unrelated uuid:=current_setting('travelmate.profile_test.unrelated')::uuid;
  v_created bigint;
  v_joined bigint;
  v_completed bigint;
  v_visible integer;
  v_updated_rows integer;
  v_owner_name text;
begin
  perform set_config('request.jwt.claim.sub',v_requester::text,true);
  if not public.can_view_profile_photo(v_target::text) then
    raise exception 'TEST FAILED: active shared-trip member could not view profile photo';
  end if;
  select count(*) into v_visible from public.profiles where id=v_target;
  if v_visible<>1 then raise exception 'TEST FAILED: shared profile row was hidden'; end if;
  select count(*) into v_visible from public.profiles where id=v_requester;
  if v_visible<>1 or not public.can_view_profile_photo(v_requester::text) then
    raise exception 'TEST FAILED: profile owner could not view their own profile/photo';
  end if;

  perform set_config('request.jwt.claim.sub',v_unrelated::text,true);
  if public.can_view_profile_photo(v_target::text) then
    raise exception 'TEST FAILED: unrelated user was granted profile-photo access';
  end if;
  select count(*) into v_visible from public.profiles where id=v_target;
  if v_visible<>0 then raise exception 'TEST FAILED: unrelated profile row was visible'; end if;
  if public.can_view_profile_photo('00000000-0000-0000-0000-000000000000') then
    raise exception 'TEST FAILED: missing profile was authorized';
  end if;
  if has_function_privilege('anon','public.can_view_profile_photo(text)','EXECUTE') then
    raise exception 'TEST FAILED: anonymous role can execute profile-photo authorization helper';
  end if;

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  select full_name into v_owner_name from public.profiles where id=v_owner;
  select trips_created,trips_joined,completed_trips
  into v_created,v_joined,v_completed
  from public.get_my_trip_stats();
  if v_created<>4 or v_joined<>0 or v_completed<>1 then
    raise exception 'TEST FAILED: owner trip statistics were incorrect';
  end if;

  perform set_config('request.jwt.claim.sub',v_requester::text,true);
  select trips_created,trips_joined,completed_trips
  into v_created,v_joined,v_completed
  from public.get_my_trip_stats();
  if v_created<>0 or v_joined<>3 or v_completed<>1 then
    raise exception 'TEST FAILED: joined/completed trip statistics were incorrect';
  end if;

  perform set_config('request.jwt.claim.sub',v_target::text,true);
  select trips_created,trips_joined,completed_trips
  into v_created,v_joined,v_completed
  from public.get_my_trip_stats();
  if v_created<>0 or v_joined<>3 or v_completed<>1 then
    raise exception 'TEST FAILED: target received incorrect initial joined/completed trip statistics';
  end if;

  perform set_config('request.jwt.claim.sub',v_target::text,true);
  update public.profiles set full_name='  Edited target name  ' where id=v_target;
  perform public.ensure_my_profile('Different Auth metadata name');
  if not exists(
    select 1 from public.profiles where id=v_target and full_name='Edited target name'
  ) then
    raise exception 'TEST FAILED: profile repair overwrote a valid edited name';
  end if;
  perform public.ensure_my_profile(null);
  if not exists(
    select 1 from public.profiles where id=v_target and full_name='Edited target name'
  ) then
    raise exception 'TEST FAILED: profile repair without metadata changed an existing name';
  end if;
  if not exists(select 1 from public.profiles where id=v_owner and full_name=v_owner_name) then
    raise exception 'TEST FAILED: profile repair changed another user profile';
  end if;

  update public.profiles
  set bio='  Field notes  ',home_city='  Kyoto  '
  where id=v_target;
  if not exists(
    select 1 from public.profiles
    where id=v_target and bio='Field notes' and home_city='Kyoto'
  ) then
    raise exception 'TEST FAILED: profile optional fields were not trimmed';
  end if;

  begin
    update public.profiles set bio=repeat('x',161) where id=v_target;
    raise exception 'TEST FAILED: overlong profile bio was accepted';
  exception when check_violation then
    null;
  end;
  begin
    update public.profiles
    set avatar_path=v_requester::text || '/avatar/00000000-0000-0000-0000-000000000001.webp'
    where id=v_target;
    raise exception 'TEST FAILED: profile accepted another user''s avatar path';
  exception when check_violation then
    null;
  end;
  update public.profiles set bio='  ',home_city='  ' where id=v_target;
  if not exists(
    select 1 from public.profiles
    where id=v_target and bio is null and home_city is null
  ) then
    raise exception 'TEST FAILED: empty optional profile fields were not normalized to NULL';
  end if;
  begin
    update public.profiles set home_city=repeat('x',101) where id=v_target;
    raise exception 'TEST FAILED: overlong home city was accepted';
  exception when check_violation then
    null;
  end;
  begin
    update public.profiles set full_name='' where id=v_target;
    raise exception 'TEST FAILED: empty full name was accepted';
  exception when not_null_violation then
    null;
  end;
  begin
    update public.profiles set full_name='   ' where id=v_target;
    raise exception 'TEST FAILED: whitespace-only full name was accepted';
  exception when not_null_violation then
    null;
  end;
  begin
    update public.profiles set full_name=null where id=v_target;
    raise exception 'TEST FAILED: NULL full name was accepted';
  exception when not_null_violation then
    null;
  end;
  update public.profiles set full_name='Unauthorized' where id=v_owner;
  get diagnostics v_updated_rows=row_count;
  if v_updated_rows<>0 then
    raise exception 'TEST FAILED: profile update changed another user''s row';
  end if;
end
$access_tests$;

reset role;
alter table public.profiles drop constraint profiles_full_name_valid;
alter table public.profiles alter column full_name drop not null;
update public.profiles set full_name='   '
where id=current_setting('travelmate.profile_test.target')::uuid;

set local role authenticated;
do $invalid_name_repair_test$
declare
  v_target uuid:=current_setting('travelmate.profile_test.target')::uuid;
  v_rejected boolean:=false;
begin
  perform set_config('request.jwt.claim.sub',v_target::text,true);
  begin
    perform public.ensure_my_profile(null);
  exception when raise_exception then
    v_rejected:=true;
  end;
  if not v_rejected then
    raise exception 'TEST FAILED: invalid profile name was accepted without valid metadata';
  end if;

  perform public.ensure_my_profile('Repaired target name');
  if not exists(
    select 1 from public.profiles
    where id=v_target and full_name='Repaired target name'
  ) then
    raise exception 'TEST FAILED: valid metadata did not repair an invalid profile name';
  end if;
end
$invalid_name_repair_test$;

reset role;
alter table public.profiles alter column full_name set not null;
alter table public.profiles add constraint profiles_full_name_valid
  check(char_length(btrim(full_name))>0);

do $missing_profile_setup$
declare
  v_unrelated uuid:=current_setting('travelmate.profile_test.unrelated')::uuid;
begin
  if exists(select 1 from public.trip_members where user_id=v_unrelated)
    or exists(select 1 from public.trips where created_by=v_unrelated or user_id=v_unrelated)
  then
    raise exception 'Test fixture cannot remove unrelated profile with trip references';
  end if;
  delete from public.profiles where id=v_unrelated;
end
$missing_profile_setup$;

set local role authenticated;
do $missing_profile_repair_test$
declare
  v_unrelated uuid:=current_setting('travelmate.profile_test.unrelated')::uuid;
  v_rejected boolean:=false;
begin
  perform set_config('request.jwt.claim.sub',v_unrelated::text,true);
  begin
    perform public.ensure_my_profile(null);
  exception when raise_exception then
    v_rejected:=true;
  end;
  if not v_rejected then
    raise exception 'TEST FAILED: missing profile was created without a valid name';
  end if;

  perform public.ensure_my_profile('  Recreated profile name  ');
  if not exists(
    select 1 from public.profiles
    where id=v_unrelated and full_name='Recreated profile name'
  ) then
    raise exception 'TEST FAILED: valid metadata did not create a missing profile';
  end if;
  if exists(
    select 1 from public.profiles
    where id<>v_unrelated and full_name='Recreated profile name'
  ) then
    raise exception 'TEST FAILED: profile repair modified another user profile';
  end if;
end
$missing_profile_repair_test$;

reset role;
do $planning_setup$
declare
  v_target uuid:=current_setting('travelmate.profile_test.target')::uuid;
  v_planning uuid:=current_setting('travelmate.profile_test.planning')::uuid;
  v_active uuid:=current_setting('travelmate.profile_test.active')::uuid;
  v_completed uuid:=current_setting('travelmate.profile_test.completed')::uuid;
  v_archived uuid:=current_setting('travelmate.profile_test.archived')::uuid;
begin
  update public.trip_members
  set status='removed',removed_at=now()
  where user_id=v_target and trip_id in (v_active,v_completed,v_archived);
end
$planning_setup$;

set local role authenticated;
do $planning_trip_test$
declare
  v_requester uuid:=current_setting('travelmate.profile_test.requester')::uuid;
  v_target uuid:=current_setting('travelmate.profile_test.target')::uuid;
begin
  perform set_config('request.jwt.claim.sub',v_requester::text,true);
  if not public.can_view_profile_photo(v_target::text) then
    raise exception 'TEST FAILED: planning shared trip did not grant profile-photo access';
  end if;
end
$planning_trip_test$;

reset role;
do $active_setup$
declare
  v_target uuid:=current_setting('travelmate.profile_test.target')::uuid;
  v_planning uuid:=current_setting('travelmate.profile_test.planning')::uuid;
  v_active uuid:=current_setting('travelmate.profile_test.active')::uuid;
  v_completed uuid:=current_setting('travelmate.profile_test.completed')::uuid;
  v_archived uuid:=current_setting('travelmate.profile_test.archived')::uuid;
begin
  update public.trip_members
  set status='removed',removed_at=now()
  where user_id=v_target and trip_id in (v_planning,v_completed,v_archived);

  update public.trip_members
  set status='active',removed_at=null
  where user_id=v_target and trip_id=v_active;
end
$active_setup$;

set local role authenticated;
do $active_trip_fixture_assertion$
declare
  v_requester uuid:=current_setting('travelmate.profile_test.requester')::uuid;
  v_target uuid:=current_setting('travelmate.profile_test.target')::uuid;
  v_active uuid:=current_setting('travelmate.profile_test.active')::uuid;
  v_active_memberships integer;
  v_memberships_without_removed_at integer;
begin
  perform set_config('request.jwt.claim.sub',v_requester::text,true);
  select count(*),count(*) filter(where removed_at is null)
  into v_active_memberships,v_memberships_without_removed_at
  from public.trip_members
  where trip_id=v_active and user_id=v_target and status='active';
  if v_active_memberships<>1 or v_memberships_without_removed_at<>1 then
    raise exception 'TEST FAILED: target must have exactly one active membership with no removed_at';
  end if;
  if not exists(select 1 from public.trips where id=v_active and status='active') then
    raise exception 'TEST FAILED: active fixture trip is missing or archived';
  end if;
  if not public.has_trip_permission(v_active,'view_trip') then
    raise exception 'TEST FAILED: requester lacks view_trip permission for the active trip';
  end if;

  perform set_config('request.jwt.claim.sub',v_target::text,true);
  if not public.has_trip_permission(v_active,'view_trip') then
    raise exception 'TEST FAILED: target lacks view_trip permission for the active trip';
  end if;
end
$active_trip_fixture_assertion$;

do $active_trip_access_test$
declare
  v_requester uuid:=current_setting('travelmate.profile_test.requester')::uuid;
  v_target uuid:=current_setting('travelmate.profile_test.target')::uuid;
begin
  perform set_config('request.jwt.claim.sub',v_requester::text,true);
  if not public.can_view_profile_photo(v_target::text) then
    raise exception 'TEST FAILED: active shared trip did not grant profile-photo access';
  end if;
end
$active_trip_access_test$;

reset role;
do $permission_denied_setup$
declare
  v_requester uuid:=current_setting('travelmate.profile_test.requester')::uuid;
  v_active uuid:=current_setting('travelmate.profile_test.active')::uuid;
  v_member_id uuid;
begin
  select id into v_member_id from public.trip_members
  where user_id=v_requester and trip_id=v_active;
  insert into public.trip_member_permissions(trip_member_id,permission_key,granted,is_overridden,updated_by)
  values(v_member_id,'view_trip',false,true,v_requester);
end
$permission_denied_setup$;

set local role authenticated;
do $active_trip_test$
declare
  v_requester uuid:=current_setting('travelmate.profile_test.requester')::uuid;
  v_target uuid:=current_setting('travelmate.profile_test.target')::uuid;
begin
  perform set_config('request.jwt.claim.sub',v_requester::text,true);
  if public.can_view_profile_photo(v_target::text) then
    raise exception 'TEST FAILED: requester without view_trip permission was authorized';
  end if;
end
$active_trip_test$;

reset role;
do $completed_setup$
declare
  v_requester uuid:=current_setting('travelmate.profile_test.requester')::uuid;
  v_target uuid:=current_setting('travelmate.profile_test.target')::uuid;
  v_active uuid:=current_setting('travelmate.profile_test.active')::uuid;
  v_completed uuid:=current_setting('travelmate.profile_test.completed')::uuid;
  v_archived uuid:=current_setting('travelmate.profile_test.archived')::uuid;
begin
  delete from public.trip_member_permissions
  where trip_member_id in (
    select id from public.trip_members where user_id=v_requester and trip_id=v_active
  ) and permission_key='view_trip';
  update public.trip_members set status='removed',removed_at=now()
  where user_id=v_target and trip_id=v_active;
  update public.trip_members set status='active',removed_at=null
  where user_id=v_target and trip_id=v_completed;
  update public.trip_members set status='removed',removed_at=now()
  where user_id=v_target and trip_id=v_archived;
end
$completed_setup$;

set local role authenticated;
do $completed_trip_test$
declare
  v_requester uuid:=current_setting('travelmate.profile_test.requester')::uuid;
  v_target uuid:=current_setting('travelmate.profile_test.target')::uuid;
begin
  perform set_config('request.jwt.claim.sub',v_requester::text,true);
  if not public.can_view_profile_photo(v_target::text) then
    raise exception 'TEST FAILED: completed shared trip did not grant profile-photo access';
  end if;
end
$completed_trip_test$;

reset role;
do $archived_setup$
declare
  v_target uuid:=current_setting('travelmate.profile_test.target')::uuid;
  v_completed uuid:=current_setting('travelmate.profile_test.completed')::uuid;
  v_archived uuid:=current_setting('travelmate.profile_test.archived')::uuid;
begin
  update public.trip_members set status='removed',removed_at=now()
  where user_id=v_target and trip_id=v_completed;
  update public.trip_members set status='active',removed_at=null
  where user_id=v_target and trip_id=v_archived;
end
$archived_setup$;

set local role authenticated;
do $archived_trip_test$
declare
  v_requester uuid:=current_setting('travelmate.profile_test.requester')::uuid;
  v_target uuid:=current_setting('travelmate.profile_test.target')::uuid;
begin
  perform set_config('request.jwt.claim.sub',v_requester::text,true);
  if public.can_view_profile_photo(v_target::text) then
    raise exception 'TEST FAILED: archived-only membership granted profile-photo access';
  end if;
end
$archived_trip_test$;

reset role;
do $removed_setup$
declare
  v_target uuid:=current_setting('travelmate.profile_test.target')::uuid;
  v_archived uuid:=current_setting('travelmate.profile_test.archived')::uuid;
begin
  update public.trip_members set status='removed',removed_at=now()
  where user_id=v_target and trip_id=v_archived;
end
$removed_setup$;

set local role authenticated;
do $removed_member_test$
declare
  v_requester uuid:=current_setting('travelmate.profile_test.requester')::uuid;
  v_target uuid:=current_setting('travelmate.profile_test.target')::uuid;
begin
  perform set_config('request.jwt.claim.sub',v_requester::text,true);
  if public.can_view_profile_photo(v_target::text) then
    raise exception 'TEST FAILED: removed membership granted profile-photo access';
  end if;
  if public.can_view_profile_photo(v_target::text) then
    raise exception 'TEST FAILED: pending invitation granted profile-photo access';
  end if;
end
$removed_member_test$;

reset role;
do $statistics_removed_pending_setup$
declare
  v_target uuid:=current_setting('travelmate.profile_test.target')::uuid;
  v_planning uuid:=current_setting('travelmate.profile_test.planning')::uuid;
begin
  update public.trip_members
  set status='removed',removed_at=now()
  where trip_id=v_planning and user_id=v_target;
end
$statistics_removed_pending_setup$;

set local role authenticated;
do $statistics_removed_pending_test$
declare
  v_owner uuid:=current_setting('travelmate.profile_test.owner')::uuid;
  v_target uuid:=current_setting('travelmate.profile_test.target')::uuid;
  v_created bigint;
  v_joined bigint;
  v_completed bigint;
begin
  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  select trips_created,trips_joined,completed_trips
  into v_created,v_joined,v_completed
  from public.get_my_trip_stats();
  if v_created<>4 or v_joined<>0 or v_completed<>1 then
    raise exception 'TEST FAILED: ownership transfer fixture changed completed or created statistics';
  end if;
  perform set_config('request.jwt.claim.sub',v_target::text,true);
  select trips_created,trips_joined,completed_trips
  into v_created,v_joined,v_completed
  from public.get_my_trip_stats();
  if v_joined<>0 or v_completed<>0 then
    raise exception 'TEST FAILED: pending invitation increased joined-trip statistics';
  end if;
end
$statistics_removed_pending_test$;

reset role;
do $statistics_active_setup$
declare
  v_target uuid:=current_setting('travelmate.profile_test.target')::uuid;
  v_planning uuid:=current_setting('travelmate.profile_test.planning')::uuid;
begin
  update public.trip_members
  set status='active',removed_at=null
  where trip_id=v_planning and user_id=v_target;
end
$statistics_active_setup$;

set local role authenticated;
do $statistics_active_test$
declare
  v_target uuid:=current_setting('travelmate.profile_test.target')::uuid;
  v_created bigint;
  v_joined bigint;
  v_completed bigint;
begin
  perform set_config('request.jwt.claim.sub',v_target::text,true);
  select trips_created,trips_joined,completed_trips
  into v_created,v_joined,v_completed
  from public.get_my_trip_stats();
  if v_joined<>1 or v_completed<>0 then
    raise exception 'TEST FAILED: active membership did not count exactly once in joined-trip statistics';
  end if;
end
$statistics_active_test$;

reset role;
do $statistics_removed_setup$
declare
  v_target uuid:=current_setting('travelmate.profile_test.target')::uuid;
  v_planning uuid:=current_setting('travelmate.profile_test.planning')::uuid;
begin
  update public.trip_members
  set status='removed',removed_at=now()
  where trip_id=v_planning and user_id=v_target;
end
$statistics_removed_setup$;

set local role authenticated;
do $statistics_removed_test$
declare
  v_target uuid:=current_setting('travelmate.profile_test.target')::uuid;
  v_created bigint;
  v_joined bigint;
  v_completed bigint;
begin
  perform set_config('request.jwt.claim.sub',v_target::text,true);
  select trips_created,trips_joined,completed_trips
  into v_created,v_joined,v_completed
  from public.get_my_trip_stats();
  if v_joined<>0 or v_completed<>0 then
    raise exception 'TEST FAILED: removed membership increased joined or completed statistics';
  end if;
end
$statistics_removed_test$;

reset role;
do $ownership_transfer_test$
declare
  v_owner uuid:=current_setting('travelmate.profile_test.owner')::uuid;
  v_target uuid:=current_setting('travelmate.profile_test.target')::uuid;
  v_planning uuid:=current_setting('travelmate.profile_test.planning')::uuid;
  v_owner_created_before bigint;
  v_owner_created_after bigint;
  v_owner_joined_before bigint;
  v_owner_joined_after bigint;
  v_target_created_after bigint;
  v_target_joined_after bigint;
begin
  update public.trip_members
  set status='active',removed_at=null
  where trip_id=v_planning and user_id=v_target;

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  select trips_created,trips_joined
  into v_owner_created_before,v_owner_joined_before
  from public.get_my_trip_stats();

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform public.transfer_trip_ownership(v_planning,v_target);

  select trips_created,trips_joined
  into v_owner_created_after,v_owner_joined_after
  from public.get_my_trip_stats();
  if v_owner_created_after<>v_owner_created_before
    or v_owner_joined_after<>v_owner_joined_before
  then
    raise exception 'TEST FAILED: ownership transfer changed original creator statistics';
  end if;
  if (select created_by from public.trips where id=v_planning)<>v_owner then
    raise exception 'TEST FAILED: ownership transfer changed immutable trip creator attribution';
  end if;

  perform set_config('request.jwt.claim.sub',v_target::text,true);
  select trips_created,trips_joined
  into v_target_created_after,v_target_joined_after
  from public.get_my_trip_stats();
  if v_target_created_after<>0 or v_target_joined_after<>1 then
    raise exception 'TEST FAILED: new owner was counted as the original trip creator';
  end if;
end
$ownership_transfer_test$;

rollback;
