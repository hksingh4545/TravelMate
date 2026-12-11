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
  v_other_trip uuid;
  v_owner_member uuid;
  v_admin_member uuid;
  v_member_row uuid;
  v_removed_member uuid;
  v_missing_user uuid:='00000000-0000-0000-0000-000000000000';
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
  if exists(select 1 from auth.users where id=v_missing_user) then
    raise exception 'TEST FAILED: nonexistent-target fixture UUID unexpectedly identifies an Auth user';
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
  values(v_owner,'Ownership transfer test','Disposable','INR')
  returning id into v_trip;

  select id into v_owner_member
  from public.trip_members
  where trip_id=v_trip and user_id=v_owner and role='owner' and status='active';

  insert into public.trip_members(trip_id,user_id,role,status,added_by)
  values(v_trip,v_admin,'admin','active',v_owner)
  returning id into v_admin_member;
  insert into public.trip_members(trip_id,user_id,role,status,added_by)
  values(v_trip,v_member,'member','active',v_owner)
  returning id into v_member_row;
  insert into public.trip_members(trip_id,user_id,role,status,added_by,removed_at)
  values(v_trip,v_removed,'member','removed',v_owner,now())
  returning id into v_removed_member;

  insert into public.trip_member_permissions(
    trip_member_id,permission_key,granted,is_overridden,updated_by
  )
  values
    (v_owner_member,'view_trip',false,true,v_owner),
    (v_admin_member,'invite_members',false,true,v_owner),
    (v_member_row,'manage_places',false,true,v_owner);

  perform set_config('request.jwt.claim.sub',v_unrelated::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_unrelated::text,'role','authenticated')::text,true);
  insert into public.trips(user_id,title,destination,currency)
  values(v_unrelated,'Ownership transfer unrelated trip','Disposable','INR')
  returning id into v_other_trip;
  select count(*) into v_rows
  from public.trip_members
  where trip_id=v_other_trip and user_id=v_unrelated
    and role='owner' and status='active';
  if v_rows<>1 then
    raise exception 'TEST FAILED: unrelated-user trip owner fixture was not created';
  end if;

  if v_trip is null or v_other_trip is null or v_owner_member is null
    or v_admin_member is null or v_member_row is null or v_removed_member is null then
    raise exception 'TEST FAILED: one or more ownership transfer fixture rows were not created';
  end if;

  perform set_config('travelmate.ownership_owner',v_owner::text,true);
  perform set_config('travelmate.ownership_admin',v_admin::text,true);
  perform set_config('travelmate.ownership_member',v_member::text,true);
  perform set_config('travelmate.ownership_removed',v_removed::text,true);
  perform set_config('travelmate.ownership_unrelated',v_unrelated::text,true);
  perform set_config('travelmate.ownership_trip',v_trip::text,true);
  perform set_config('travelmate.ownership_other_trip',v_other_trip::text,true);
  perform set_config('travelmate.ownership_owner_member',v_owner_member::text,true);
  perform set_config('travelmate.ownership_admin_member',v_admin_member::text,true);
  perform set_config('travelmate.ownership_member_row',v_member_row::text,true);
  perform set_config('travelmate.ownership_removed_member',v_removed_member::text,true);
  perform set_config('travelmate.ownership_missing_user',v_missing_user::text,true);
end
$fixture_setup$;

set local role authenticated;

do $rejected_transfers$
declare
  v_owner uuid:=current_setting('travelmate.ownership_owner')::uuid;
  v_admin uuid:=current_setting('travelmate.ownership_admin')::uuid;
  v_member uuid:=current_setting('travelmate.ownership_member')::uuid;
  v_removed uuid:=current_setting('travelmate.ownership_removed')::uuid;
  v_unrelated uuid:=current_setting('travelmate.ownership_unrelated')::uuid;
  v_trip uuid:=current_setting('travelmate.ownership_trip')::uuid;
  v_owner_member uuid:=current_setting('travelmate.ownership_owner_member')::uuid;
  v_admin_member uuid:=current_setting('travelmate.ownership_admin_member')::uuid;
  v_missing_user uuid:=current_setting('travelmate.ownership_missing_user')::uuid;
  v_sqlstate text;
  v_before jsonb;
  v_after jsonb;
begin
  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);

  select jsonb_build_object(
    'trip',to_jsonb(t),
    'members',coalesce((
      select jsonb_agg(to_jsonb(m) order by m.user_id)
      from public.trip_members m where m.trip_id=v_trip
    ),'[]'::jsonb),
    'overrides',coalesce((
      select jsonb_agg(to_jsonb(mp) order by mp.trip_member_id,mp.permission_key)
      from public.trip_member_permissions mp
      join public.trip_members m on m.id=mp.trip_member_id
      where m.trip_id=v_trip
    ),'[]'::jsonb),
    'transfer_logs',coalesce((
      select jsonb_agg(to_jsonb(l) order by l.created_at,l.id)
      from public.trip_activity_logs l
      where l.trip_id=v_trip and l.action='ownership.transferred'
    ),'[]'::jsonb)
  ) into v_before
  from public.trips t where t.id=v_trip;

  if v_before is null then
    raise exception 'TEST FAILED: ownership transfer trip fixture is not visible';
  end if;
  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_admin::text,'role','authenticated')::text,true);
  begin
    perform public.transfer_trip_ownership(v_trip,v_member);
    raise exception 'TEST FAILED: admin unexpectedly transferred trip ownership';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001'
      or sqlerrm<>'Only the current owner can transfer ownership' then
      raise;
    end if;
  end;

  perform set_config('request.jwt.claim.sub',v_member::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_member::text,'role','authenticated')::text,true);
  begin
    perform public.transfer_trip_ownership(v_trip,v_admin);
    raise exception 'TEST FAILED: ordinary member unexpectedly transferred trip ownership';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001'
      or sqlerrm<>'Only the current owner can transfer ownership' then
      raise;
    end if;
  end;

  perform set_config('request.jwt.claim.sub',v_unrelated::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_unrelated::text,'role','authenticated')::text,true);
  begin
    perform public.transfer_trip_ownership(v_trip,v_admin);
    raise exception 'TEST FAILED: unrelated user unexpectedly transferred trip ownership';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001'
      or sqlerrm<>'Only the current owner can transfer ownership' then
      raise;
    end if;
  end;

  perform set_config('request.jwt.claim.sub',v_removed::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_removed::text,'role','authenticated')::text,true);
  begin
    perform public.transfer_trip_ownership(v_trip,v_admin);
    raise exception 'TEST FAILED: removed member unexpectedly transferred trip ownership';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001'
      or sqlerrm<>'Only the current owner can transfer ownership' then
      raise;
    end if;
  end;

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);
  begin
    perform public.transfer_trip_ownership(v_trip,v_missing_user);
    raise exception 'TEST FAILED: nonexistent user was accepted as the new owner';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001'
      or sqlerrm<>'New owner must be an active member' then
      raise;
    end if;
  end;
  begin
    perform public.transfer_trip_ownership(v_trip,v_removed);
    raise exception 'TEST FAILED: removed member was accepted as the new owner';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001'
      or sqlerrm<>'New owner must be an active member' then
      raise;
    end if;
  end;
  begin
    perform public.transfer_trip_ownership(v_trip,v_unrelated);
    raise exception 'TEST FAILED: member of another trip was accepted as the new owner';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001'
      or sqlerrm<>'New owner must be an active member' then
      raise;
    end if;
  end;
  begin
    perform public.transfer_trip_ownership(v_trip,v_owner);
    raise exception 'TEST FAILED: current owner was accepted as the new owner';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Choose another active member' then
      raise;
    end if;
  end;
  begin
    perform public.transfer_trip_ownership(v_trip,null);
    raise exception 'TEST FAILED: null target was accepted as the new owner';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Choose another active member' then
      raise;
    end if;
  end;

  select jsonb_build_object(
    'trip',to_jsonb(t),
    'members',coalesce((
      select jsonb_agg(to_jsonb(m) order by m.user_id)
      from public.trip_members m where m.trip_id=v_trip
    ),'[]'::jsonb),
    'overrides',coalesce((
      select jsonb_agg(to_jsonb(mp) order by mp.trip_member_id,mp.permission_key)
      from public.trip_member_permissions mp
      join public.trip_members m on m.id=mp.trip_member_id
      where m.trip_id=v_trip
    ),'[]'::jsonb),
    'transfer_logs',coalesce((
      select jsonb_agg(to_jsonb(l) order by l.created_at,l.id)
      from public.trip_activity_logs l
      where l.trip_id=v_trip and l.action='ownership.transferred'
    ),'[]'::jsonb)
  ) into v_after
  from public.trips t where t.id=v_trip;
  if v_after is distinct from v_before then
    raise exception 'TEST FAILED: rejected transfers changed the trip, memberships, overrides, or transfer logs';
  end if;

  perform set_config('travelmate.ownership_pretransfer_snapshot',v_before::text,true);
end
$rejected_transfers$;

reset role;

do $anonymous_privilege$
begin
  if has_function_privilege(
    'anon','public.transfer_trip_ownership(uuid,uuid)','EXECUTE'
  ) then
    raise exception 'TEST FAILED: anonymous role unexpectedly has transfer RPC execute privilege';
  end if;
end
$anonymous_privilege$;

set local role anon;

do $anonymous_transfer$
declare
  v_trip uuid:=current_setting('travelmate.ownership_trip')::uuid;
  v_owner uuid:=current_setting('travelmate.ownership_owner')::uuid;
  v_sqlstate text;
begin
  perform set_config('request.jwt.claim.sub','',true);
  perform set_config('request.jwt.claim.role','anon',true);
  perform set_config('request.jwt.claims','{"role":"anon"}',true);

  begin
    perform public.transfer_trip_ownership(v_trip,v_owner);
    raise exception 'TEST FAILED: anonymous user unexpectedly executed the ownership transfer RPC';
  exception when insufficient_privilege then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'42501' then
      raise;
    end if;
  end;
end
$anonymous_transfer$;

reset role;
set local role authenticated;

do $ownership_transfer$
declare
  v_owner uuid:=current_setting('travelmate.ownership_owner')::uuid;
  v_admin uuid:=current_setting('travelmate.ownership_admin')::uuid;
  v_member uuid:=current_setting('travelmate.ownership_member')::uuid;
  v_removed uuid:=current_setting('travelmate.ownership_removed')::uuid;
  v_unrelated uuid:=current_setting('travelmate.ownership_unrelated')::uuid;
  v_trip uuid:=current_setting('travelmate.ownership_trip')::uuid;
  v_other_trip uuid:=current_setting('travelmate.ownership_other_trip')::uuid;
  v_owner_member uuid:=current_setting('travelmate.ownership_owner_member')::uuid;
  v_admin_member uuid:=current_setting('travelmate.ownership_admin_member')::uuid;
  v_member_row uuid:=current_setting('travelmate.ownership_member_row')::uuid;
  v_removed_member uuid:=current_setting('travelmate.ownership_removed_member')::uuid;
  v_pretransfer_snapshot jsonb:=current_setting('travelmate.ownership_pretransfer_snapshot')::jsonb;
  v_sqlstate text;
  v_rows integer;
  v_owner_count integer;
  v_after jsonb;
  v_trip_user uuid;
  v_created_by uuid;
  v_granted boolean;
begin
  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claim.role','authenticated',true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);

  select jsonb_build_object(
    'trip',to_jsonb(t),
    'members',coalesce((
      select jsonb_agg(to_jsonb(m) order by m.user_id)
      from public.trip_members m where m.trip_id=v_trip
    ),'[]'::jsonb),
    'overrides',coalesce((
      select jsonb_agg(to_jsonb(mp) order by mp.trip_member_id,mp.permission_key)
      from public.trip_member_permissions mp
      join public.trip_members m on m.id=mp.trip_member_id
      where m.trip_id=v_trip
    ),'[]'::jsonb),
    'transfer_logs',coalesce((
      select jsonb_agg(to_jsonb(l) order by l.created_at,l.id)
      from public.trip_activity_logs l
      where l.trip_id=v_trip and l.action='ownership.transferred'
    ),'[]'::jsonb)
  ) into v_after
  from public.trips t where t.id=v_trip;
  if v_after is distinct from v_pretransfer_snapshot then
    raise exception 'TEST FAILED: anonymous transfer attempt changed the transfer fixtures';
  end if;

  perform public.transfer_trip_ownership(v_trip,v_admin);

  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_admin::text,'role','authenticated')::text,true);

  select count(*) into v_owner_count
  from public.trip_members
  where trip_id=v_trip and role='owner' and status='active';
  if v_owner_count<>1 then
    raise exception 'TEST FAILED: successful transfer did not leave exactly one active owner';
  end if;

  select count(*) into v_rows
  from public.trip_members
  where trip_id=v_trip;
  if v_rows<>4 then
    raise exception 'TEST FAILED: ownership transfer created or removed trip memberships';
  end if;
  select count(*) into v_rows
  from public.trip_members
  where id=v_admin_member and user_id=v_admin and role='owner'
    and status='active' and removed_at is null;
  if v_rows<>1 then
    raise exception 'TEST FAILED: target admin membership did not become the active owner';
  end if;
  select count(*) into v_rows
  from public.trip_members
  where id=v_owner_member and user_id=v_owner and role='admin'
    and status='active' and removed_at is null;
  if v_rows<>1 then
    raise exception 'TEST FAILED: former owner membership did not become an active admin';
  end if;
  select count(*) into v_rows
  from public.trip_members
  where id=v_member_row and user_id=v_member and role='member' and status='active';
  if v_rows<>1 then
    raise exception 'TEST FAILED: regular member membership changed during ownership transfer';
  end if;
  select count(*) into v_rows
  from public.trip_members
  where id=v_removed_member and user_id=v_removed and role='member' and status='removed';
  if v_rows<>1 then
    raise exception 'TEST FAILED: removed member membership changed during ownership transfer';
  end if;

  select user_id,created_by into v_trip_user,v_created_by
  from public.trips where id=v_trip;
  if v_trip_user<>v_owner or v_created_by<>v_owner then
    raise exception 'TEST FAILED: ownership transfer changed immutable trip creator attribution';
  end if;

  select count(*) into v_rows
  from public.trip_member_permissions
  where trip_member_id in (v_owner_member,v_admin_member);
  if v_rows<>0 then
    raise exception 'TEST FAILED: transfer retained stale permission overrides for the former or new owner';
  end if;
  select count(*) into v_rows
  from public.trip_member_permissions
  where trip_member_id=v_member_row and permission_key='manage_places'
    and granted=false and is_overridden=true and updated_by=v_owner;
  if v_rows<>1 then
    raise exception 'TEST FAILED: transfer changed a non-transferring member permission override';
  end if;

  if not public.has_trip_permission(v_trip,'manage_permissions')
    or not public.has_trip_permission(v_trip,'delete_expenses') then
    raise exception 'TEST FAILED: new owner did not receive owner-level permissions';
  end if;

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);
  if not public.has_trip_permission(v_trip,'view_trip')
    or not public.has_trip_permission(v_trip,'invite_members')
    or not public.has_trip_permission(v_trip,'manage_permissions') then
    raise exception 'TEST FAILED: former owner did not receive the admin role defaults after override cleanup';
  end if;

  perform set_config('request.jwt.claim.sub',v_member::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_member::text,'role','authenticated')::text,true);
  if public.has_trip_permission(v_trip,'manage_places') then
    raise exception 'TEST FAILED: regular member lost its explicit manage_places denial';
  end if;

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);
  select count(*) into v_rows
  from public.trip_activity_logs
  where trip_id=v_trip and actor_user_id=v_owner
    and action='ownership.transferred' and entity_type='trip'
    and entity_id=v_trip
    and metadata->>'new_owner_user_id'=v_admin::text;
  if v_rows<>1 then
    raise exception 'TEST FAILED: ownership transfer audit record is missing or incorrect';
  end if;

  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_admin::text,'role','authenticated')::text,true);
  perform public.update_trip_role_default(v_trip,'member','edit_trip',true);
  select granted into v_granted
  from public.trip_role_permissions
  where trip_id=v_trip and role='member' and permission_key='edit_trip';
  if v_granted is distinct from true then
    raise exception 'TEST FAILED: new owner could not perform an owner-only role-default operation';
  end if;

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);
  begin
    perform public.update_trip_role_default(v_trip,'member','edit_trip',false);
    raise exception 'TEST FAILED: former owner unexpectedly performed an owner-only role-default operation';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001'
      or sqlerrm<>'Only the owner can change role defaults' then
      raise;
    end if;
  end;
  select granted into v_granted
  from public.trip_role_permissions
  where trip_id=v_trip and role='member' and permission_key='edit_trip';
  if v_granted is distinct from true then
    raise exception 'TEST FAILED: former owner denial changed the role default';
  end if;

  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_admin::text,'role','authenticated')::text,true);
  select count(*) into v_rows from public.trips where id=v_trip;
  if v_rows<>1 then
    raise exception 'TEST FAILED: new owner cannot access the trip after transfer';
  end if;

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);
  select count(*) into v_rows from public.trips where id=v_trip;
  if v_rows<>1 then
    raise exception 'TEST FAILED: former owner admin lost trip access after transfer';
  end if;

  perform set_config('request.jwt.claim.sub',v_member::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_member::text,'role','authenticated')::text,true);
  select count(*) into v_rows from public.trips where id=v_trip;
  if v_rows<>1 then
    raise exception 'TEST FAILED: regular member lost trip access after transfer';
  end if;

  perform set_config('request.jwt.claim.sub',v_removed::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_removed::text,'role','authenticated')::text,true);
  select count(*) into v_rows from public.trips where id=v_trip;
  if v_rows<>0 then
    raise exception 'TEST FAILED: removed member gained trip access after transfer';
  end if;

  perform set_config('request.jwt.claim.sub',v_unrelated::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_unrelated::text,'role','authenticated')::text,true);
  select count(*) into v_rows from public.trips where id=v_other_trip;
  if v_rows<>1 then
    raise exception 'TEST FAILED: unrelated user lost access to their separate trip';
  end if;
  select count(*) into v_rows from public.trips where id=v_trip;
  if v_rows<>0 then
    raise exception 'TEST FAILED: unrelated user gained trip access after transfer';
  end if;
end
$ownership_transfer$;

set constraints all immediate;
reset role;
rollback;
