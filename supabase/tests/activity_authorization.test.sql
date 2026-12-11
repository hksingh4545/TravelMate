-- Run only against a disposable database after all four baseline migrations.
-- Uses existing Supabase Auth users and the public profiles created by on_auth_user_created_travelmate.
-- The owner setup phase creates fixtures; authenticated and anon role blocks test RLS.

begin;

do $setup$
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

  if coalesce(array_length(v_profiles,1),0)<>5
    or v_profiles[1] is null
    or v_profiles[2] is null
    or v_profiles[3] is null
    or v_profiles[4] is null
    or v_profiles[5] is null
  then
    raise exception 'Test fixture required: create exactly these five dedicated disposable users through Supabase Auth with emails travelmate-authz-1@example.com through travelmate-authz-5@example.com; the on_auth_user_created_travelmate trigger must generate each corresponding public.profiles row';
  end if;
end
$setup$;

do $setup$
declare
  v_profiles uuid[];
  v_owner uuid;
  v_admin uuid;
  v_member uuid;
  v_removed uuid;
  v_unrelated uuid;
  v_trip uuid;
  v_day uuid;
  v_owner_activity uuid;
  v_negative_activity uuid;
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

  if coalesce(array_length(v_profiles,1),0)<>5
    or v_profiles[1] is null
    or v_profiles[2] is null
    or v_profiles[3] is null
    or v_profiles[4] is null
    or v_profiles[5] is null
  then
    raise exception 'Test fixture required: create exactly these five dedicated disposable users through Supabase Auth with emails travelmate-authz-1@example.com through travelmate-authz-5@example.com; the on_auth_user_created_travelmate trigger must generate each corresponding public.profiles row';
  end if;

  v_owner:=v_profiles[1];
  v_admin:=v_profiles[2];
  v_member:=v_profiles[3];
  v_removed:=v_profiles[4];
  v_unrelated:=v_profiles[5];

  perform set_config('request.jwt.claim.sub',v_owner::text,true);

  insert into public.trips(user_id,title,destination,currency)
  values(v_owner,'Authorization test','Disposable','INR')
  returning id into v_trip;

  insert into public.trip_members(trip_id,user_id,role,status,added_by)
  values(v_trip,v_admin,'admin','active',v_owner);
  insert into public.trip_members(trip_id,user_id,role,status,added_by)
  values(v_trip,v_member,'member','active',v_owner);
  insert into public.trip_members(trip_id,user_id,role,status,added_by,removed_at)
  values(v_trip,v_removed,'member','removed',v_owner,now());

  insert into public.itinerary_days(trip_id,day_number,date,title)
  values(v_trip,1,current_date,'Authorization day')
  returning id into v_day;

  insert into public.activities(itinerary_day_id,title)
  values(v_day,'Owner positive activity')
  returning id into v_owner_activity;

  insert into public.activities(itinerary_day_id,title)
  values(v_day,'Negative authorization activity')
  returning id into v_negative_activity;

  perform set_config('travelmate.test_owner',v_owner::text,true);
  perform set_config('travelmate.test_admin',v_admin::text,true);
  perform set_config('travelmate.test_member',v_member::text,true);
  perform set_config('travelmate.test_removed',v_removed::text,true);
  perform set_config('travelmate.test_unrelated',v_unrelated::text,true);
  perform set_config('travelmate.test_trip',v_trip::text,true);
  perform set_config('travelmate.test_day',v_day::text,true);
  perform set_config('travelmate.test_owner_activity',v_owner_activity::text,true);
  perform set_config('travelmate.test_negative_activity',v_negative_activity::text,true);
end
$setup$;

set local role authenticated;

do $role_matrix$
declare
  v_owner uuid:=current_setting('travelmate.test_owner')::uuid;
  v_admin uuid:=current_setting('travelmate.test_admin')::uuid;
  v_member uuid:=current_setting('travelmate.test_member')::uuid;
  v_removed uuid:=current_setting('travelmate.test_removed')::uuid;
  v_unrelated uuid:=current_setting('travelmate.test_unrelated')::uuid;
  v_day uuid:=current_setting('travelmate.test_day')::uuid;
  v_owner_activity uuid:=current_setting('travelmate.test_owner_activity')::uuid;
  v_negative_activity uuid:=current_setting('travelmate.test_negative_activity')::uuid;
  v_activity uuid;
  v_rows integer;
  v_sqlstate text;
begin
  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  update public.activities set title='Owner update' where id=v_owner_activity;
  get diagnostics v_rows=row_count;
  if v_rows<>1 then raise exception 'TEST FAILED: owner activity update was not applied'; end if;
  delete from public.activities where id=v_owner_activity;
  get diagnostics v_rows=row_count;
  if v_rows<>1 then raise exception 'TEST FAILED: owner activity delete was not applied'; end if;
  insert into public.activities(itinerary_day_id,title)
  values(v_day,'Owner insert')
  returning id into v_activity;
  if v_activity is null then raise exception 'TEST FAILED: owner activity insert was not applied'; end if;

  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  insert into public.activities(itinerary_day_id,title)
  values(v_day,'Admin insert')
  returning id into v_activity;
  if v_activity is null then raise exception 'TEST FAILED: admin activity insert was not applied'; end if;
  update public.activities set title='Admin update' where id=v_activity;
  get diagnostics v_rows=row_count;
  if v_rows<>1 then raise exception 'TEST FAILED: admin activity update was not applied'; end if;
  delete from public.activities where id=v_activity;
  get diagnostics v_rows=row_count;
  if v_rows<>1 then raise exception 'TEST FAILED: admin activity delete was not applied'; end if;

  perform set_config('request.jwt.claim.sub',v_member::text,true);
  insert into public.activities(itinerary_day_id,title)
  values(v_day,'Member insert')
  returning id into v_activity;
  if v_activity is null then raise exception 'TEST FAILED: member activity insert was not applied'; end if;
  update public.activities set title='Member update' where id=v_activity;
  get diagnostics v_rows=row_count;
  if v_rows<>1 then raise exception 'TEST FAILED: member activity update was not applied'; end if;
  delete from public.activities where id=v_activity;
  get diagnostics v_rows=row_count;
  if v_rows<>1 then raise exception 'TEST FAILED: member activity delete was not applied'; end if;

  perform set_config('request.jwt.claim.sub',v_removed::text,true);

  begin
    insert into public.activities(itinerary_day_id,title)
    values(v_day,'Removed member insert');
    raise exception 'TEST FAILED: removed member inserted an activity';
  exception
    when sqlstate '42501' then null;
    when sqlstate 'P0001' then
      if sqlerrm='Not authorized to modify trip content' then null;
      elsif sqlerrm='TEST FAILED: removed member inserted an activity' then raise;
      else raise; end if;
  end;

  begin
    update public.activities set title='Removed member update' where id=v_negative_activity;
    get diagnostics v_rows=row_count;
    if v_rows<>0 then raise exception 'TEST FAILED: removed member updated an activity'; end if;
  exception
    when insufficient_privilege then null;
    when raise_exception then
      get stacked diagnostics v_sqlstate=returned_sqlstate;
      if v_sqlstate='P0001' and sqlerrm='Not authorized to modify trip content' then null;
      elsif sqlerrm='TEST FAILED: removed member updated an activity' then raise;
      else raise; end if;
  end;

  begin
    delete from public.activities where id=v_negative_activity;
    get diagnostics v_rows=row_count;
    if v_rows<>0 then raise exception 'TEST FAILED: removed member deleted an activity'; end if;
  exception
    when insufficient_privilege then null;
    when raise_exception then
      get stacked diagnostics v_sqlstate=returned_sqlstate;
      if v_sqlstate='P0001' and sqlerrm='Not authorized to modify trip content' then null;
      elsif sqlerrm='TEST FAILED: removed member deleted an activity' then raise;
      else raise; end if;
  end;

  perform set_config('request.jwt.claim.sub',v_unrelated::text,true);

  begin
    insert into public.activities(itinerary_day_id,title)
    values(v_day,'Unrelated user insert');
    raise exception 'TEST FAILED: unrelated user inserted an activity';
  exception
    when sqlstate '42501' then null;
    when sqlstate 'P0001' then
      if sqlerrm='Not authorized to modify trip content' then null;
      elsif sqlerrm='TEST FAILED: unrelated user inserted an activity' then raise;
      else raise; end if;
  end;

  begin
    update public.activities set title='Unrelated user update' where id=v_negative_activity;
    get diagnostics v_rows=row_count;
    if v_rows<>0 then raise exception 'TEST FAILED: unrelated user updated an activity'; end if;
  exception
    when insufficient_privilege then null;
    when raise_exception then
      get stacked diagnostics v_sqlstate=returned_sqlstate;
      if v_sqlstate='P0001' and sqlerrm='Not authorized to modify trip content' then null;
      elsif sqlerrm='TEST FAILED: unrelated user updated an activity' then raise;
      else raise; end if;
  end;

  begin
    delete from public.activities where id=v_negative_activity;
    get diagnostics v_rows=row_count;
    if v_rows<>0 then raise exception 'TEST FAILED: unrelated user deleted an activity'; end if;
  exception
    when insufficient_privilege then null;
    when raise_exception then
      get stacked diagnostics v_sqlstate=returned_sqlstate;
      if v_sqlstate='P0001' and sqlerrm='Not authorized to modify trip content' then null;
      elsif sqlerrm='TEST FAILED: unrelated user deleted an activity' then raise;
      else raise; end if;
  end;
end
$role_matrix$;

reset role;
set local role anon;

do $anonymous_test$
declare
  v_day uuid:=current_setting('travelmate.test_day')::uuid;
  v_negative_activity uuid:=current_setting('travelmate.test_negative_activity')::uuid;
  v_rows integer;
  v_sqlstate text;
begin
  perform set_config('request.jwt.claim.sub','',true);

  begin
    insert into public.activities(itinerary_day_id,title)
    values(v_day,'Anonymous insert');
    raise exception 'TEST FAILED: anonymous user inserted an activity';
  exception
    when sqlstate '42501' then null;
    when sqlstate 'P0001' then
      if sqlerrm='Not authorized to modify trip content' then null;
      elsif sqlerrm='TEST FAILED: anonymous user inserted an activity' then raise;
      else raise; end if;
  end;

  begin
    update public.activities set title='Anonymous update' where id=v_negative_activity;
    get diagnostics v_rows=row_count;
    if v_rows<>0 then raise exception 'TEST FAILED: anonymous user updated an activity'; end if;
  exception
    when insufficient_privilege then null;
    when raise_exception then
      get stacked diagnostics v_sqlstate=returned_sqlstate;
      if v_sqlstate='P0001' and sqlerrm='Not authorized to modify trip content' then null;
      elsif sqlerrm='TEST FAILED: anonymous user updated an activity' then raise;
      else raise; end if;
  end;

  begin
    delete from public.activities where id=v_negative_activity;
    get diagnostics v_rows=row_count;
    if v_rows<>0 then raise exception 'TEST FAILED: anonymous user deleted an activity'; end if;
  exception
    when insufficient_privilege then null;
    when raise_exception then
      get stacked diagnostics v_sqlstate=returned_sqlstate;
      if v_sqlstate='P0001' and sqlerrm='Not authorized to modify trip content' then null;
      elsif sqlerrm='TEST FAILED: anonymous user deleted an activity' then raise;
      else raise; end if;
  end;
end
$anonymous_test$;

reset role;

do $archive_test$
declare
  v_owner uuid:=current_setting('travelmate.test_owner')::uuid;
  v_trip uuid:=current_setting('travelmate.test_trip')::uuid;
begin
  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform public.archive_trip(v_trip);

  if not exists (
    select 1
    from public.trips
    where id=v_trip
      and status='archived'
  ) then
    raise exception 'TEST FAILED: archive_trip did not set the test trip status to archived';
  end if;
end
$archive_test$;

reset role;
set local role authenticated;

do $archived_role_matrix$
declare
  v_owner uuid:=current_setting('travelmate.test_owner')::uuid;
  v_admin uuid:=current_setting('travelmate.test_admin')::uuid;
  v_member uuid:=current_setting('travelmate.test_member')::uuid;
  v_day uuid:=current_setting('travelmate.test_day')::uuid;
  v_user uuid;
  v_sqlstate text;
begin
  foreach v_user in array array[v_owner,v_admin,v_member] loop
    perform set_config('request.jwt.claim.sub',v_user::text,true);
    begin
      insert into public.activities(itinerary_day_id,title)
      values(v_day,'Archived role insert');
      raise exception 'TEST FAILED: active member inserted into an archived trip';
    exception
      when insufficient_privilege then null;
      when raise_exception then
        get stacked diagnostics v_sqlstate=returned_sqlstate;
        if v_sqlstate='P0001'
          and (sqlerrm='Trip not found or archived'
            or sqlerrm='Not authorized to modify trip content') then null;
        elsif sqlerrm='TEST FAILED: active member inserted into an archived trip' then raise;
        else raise; end if;
    end;
  end loop;
end
$archived_role_matrix$;

reset role;

rollback;
