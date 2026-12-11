-- Run only against a disposable database after all six active migrations,
-- ending with 20261201000100_create_trip_rpc.sql.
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

  if coalesce(array_length(v_profiles,1),0)<>5
    or v_profiles[1] is null
    or v_profiles[2] is null
    or v_profiles[3] is null
    or v_profiles[4] is null
    or v_profiles[5] is null
  then
    raise exception 'Test fixture required: create the five dedicated travelmate-authz-1..5@example.com users through Supabase Auth and ensure each has its generated public.profiles row';
  end if;
end
$fixture_check$;

do $function_security$
declare
  v_function regprocedure:=
    'public.create_trip(text,text,text,date,date,integer,numeric,text,text,text)'::regprocedure;
  v_owner_oid oid;
  v_owner_name name;
  v_owner_super boolean;
  v_owner_bypass boolean;
  v_function_security_definer boolean;
  v_table_owner_oid oid;
  v_table_force_rls boolean;
  v_function_acl aclitem[];
begin
  select p.proowner,r.rolname,r.rolsuper,r.rolbypassrls,p.prosecdef,
    t.relowner,t.relforcerowsecurity
    into v_owner_oid,v_owner_name,v_owner_super,v_owner_bypass,
      v_function_security_definer,v_table_owner_oid,v_table_force_rls
  from pg_catalog.pg_proc p
  join pg_catalog.pg_roles r on r.oid=p.proowner
  cross join pg_catalog.pg_class t
  where p.oid=v_function and t.oid='public.trips'::regclass;

  if not found then
    raise exception 'TEST FAILED: create_trip or public.trips metadata is missing';
  end if;
  if v_owner_name<>'postgres' then
    raise exception 'TEST FAILED: create_trip is not owned by postgres';
  end if;
  if not v_function_security_definer then
    raise exception 'TEST FAILED: create_trip is not SECURITY DEFINER';
  end if;
  if not v_owner_super and not v_owner_bypass
    and not (v_owner_oid=v_table_owner_oid and not v_table_force_rls)
  then
    raise exception 'TEST FAILED: create_trip owner does not bypass trips RLS';
  end if;
  if not exists(
    select 1
    from pg_catalog.pg_proc p
    where p.oid=v_function
      and p.proconfig @> array['search_path=""']::text[]
  ) then
    raise exception 'TEST FAILED: create_trip does not pin an empty search_path';
  end if;
  if not has_function_privilege('authenticated',v_function,'EXECUTE') then
    raise exception 'TEST FAILED: authenticated lacks create_trip EXECUTE privilege';
  end if;
  if has_function_privilege('anon',v_function,'EXECUTE') then
    raise exception 'TEST FAILED: anon can execute create_trip';
  end if;
  select p.proacl into v_function_acl
  from pg_catalog.pg_proc p
  where p.oid=v_function;
  if v_function_acl is null then
    raise exception 'TEST FAILED: create_trip has no explicit execution ACL';
  end if;
  if exists(
    select 1
    from pg_catalog.aclexplode(v_function_acl) acl
    where acl.privilege_type='EXECUTE'
      and acl.grantee not in (v_owner_oid,'authenticated'::regrole::oid)
  ) then
    raise exception 'TEST FAILED: create_trip grants EXECUTE to an unintended role';
  end if;
end
$function_security$;

do $fixture_precondition$
declare
  v_owner uuid;
  v_admin uuid;
  v_unrelated uuid;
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
  v_owner:=v_profiles[1];
  v_admin:=v_profiles[2];
  v_unrelated:=v_profiles[5];

  if exists(
    select 1 from public.trips
    where user_id=v_owner and title like 'Create trip RPC %'
  ) then
    raise exception 'Test fixture collision: an RPC test trip already exists for the owner';
  end if;
  perform set_config('travelmate.create_trip_owner',v_owner::text,true);
  perform set_config('travelmate.create_trip_admin',v_admin::text,true);
  perform set_config('travelmate.create_trip_unrelated',v_unrelated::text,true);
end
$fixture_precondition$;

set local role authenticated;

do $create_trip$
declare
  v_owner uuid:=current_setting('travelmate.create_trip_owner')::uuid;
  v_trip public.trips%rowtype;
  v_null_description_trip public.trips%rowtype;
  v_boundary_trip public.trips%rowtype;
  v_title text:='Create trip RPC '||pg_catalog.gen_random_uuid()::text;
  v_null_description_title text:=v_title||' null description';
  v_boundary_title text:=repeat('B',120);
  v_rows integer;
  v_permission_count integer;
begin
  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claim.role','authenticated',true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);

  select * into v_trip
  from public.create_trip(
    p_title=>'  '||v_title||'  ',
    p_destination=>'  Disposable RPC destination  ',
    p_country=>'   ',
    p_start_date=>date '2030-06-01',
    p_end_date=>date '2030-06-07',
    p_travelers=>3,
    p_estimated_budget=>1250.50,
    p_currency=>'CAD',
    p_description=>'  RPC authorization fixture  '
  );

  if v_trip.id is null then
    raise exception 'TEST FAILED: create_trip did not return a trip ID';
  end if;
  if v_trip.user_id is distinct from v_owner
    or v_trip.created_by is distinct from v_owner
  then
    raise exception 'TEST FAILED: returned trip creator does not match auth.uid()';
  end if;
  if v_trip.title is distinct from v_title
    or v_trip.name is distinct from v_title
    or v_trip.destination is distinct from 'Disposable RPC destination'
    or v_trip.country is not null
    or v_trip.start_date is distinct from date '2030-06-01'
    or v_trip.end_date is distinct from date '2030-06-07'
    or v_trip.travelers is distinct from 3
    or v_trip.estimated_budget is distinct from 1250.50
    or v_trip.currency is distinct from 'CAD'
    or v_trip.description is distinct from 'RPC authorization fixture'
    or v_trip.cover_image_url is not null
    or v_trip.status<>'planning'
    or v_trip.archived_at is not null
    or v_trip.created_at is null
    or v_trip.updated_at is null
  then
    raise exception 'TEST FAILED: create_trip did not return the complete expected trip record';
  end if;

  perform set_config('travelmate.create_trip_owner',v_owner::text,true);
  perform set_config('travelmate.create_trip_id',v_trip.id::text,true);

  select count(*) into v_rows
  from public.trips
  where id=v_trip.id and user_id=v_owner and created_by=v_owner;
  if v_rows<>1 then
    raise exception 'TEST FAILED: returned trip ID does not identify the persisted owner-created row';
  end if;

  select count(*) into v_rows
  from public.trip_members
  where trip_id=v_trip.id and user_id=v_owner
    and role='owner' and status='active' and removed_at is null;
  if v_rows<>1 then
    raise exception 'TEST FAILED: owner-bootstrap trigger did not create exactly one active owner membership';
  end if;

  select count(*) into v_permission_count
  from public.trip_permissions;
  select count(*) into v_rows
  from public.trip_role_permissions
  where trip_id=v_trip.id;
  if v_rows<>2*v_permission_count then
    raise exception 'TEST FAILED: owner-bootstrap trigger did not create admin and member defaults for every permission';
  end if;
  if exists(
    select 1
    from public.trip_role_permissions rp
    where rp.trip_id=v_trip.id
      and (
        rp.updated_by is distinct from v_owner
        or rp.granted is distinct from case
          when rp.role='admin' then rp.permission_key in (
            'view_trip','edit_trip','invite_members','remove_members',
            'manage_permissions','edit_itinerary','delete_itinerary',
            'manage_places','add_expenses','edit_expenses','delete_expenses',
            'view_expenses','manage_settlements'
          )
          else rp.permission_key in (
            'view_trip','edit_itinerary','delete_itinerary',
            'manage_places','add_expenses','view_expenses'
          )
        end
      )
  ) then
    raise exception 'TEST FAILED: owner-bootstrap trigger created incorrect admin or member defaults';
  end if;

  if not public.has_trip_permission(v_trip.id,'view_trip')
    or not public.has_trip_permission(v_trip.id,'manage_permissions')
  then
    raise exception 'TEST FAILED: owner-bootstrap trigger did not establish owner permissions';
  end if;

  select count(*) into v_rows
  from public.trip_activity_logs
  where trip_id=v_trip.id and actor_user_id=v_owner
    and action='trip.created' and entity_type='trip' and entity_id=v_trip.id;
  if v_rows<>1 then
    raise exception 'TEST FAILED: owner-bootstrap trigger did not append the trip.created log';
  end if;

  select * into v_null_description_trip
  from public.create_trip(
    p_title=>'  '||v_null_description_title||'  ',
    p_destination=>'  Null description destination  ',
    p_country=>'   ',
    p_description=>null
  );
  if v_null_description_trip.id is null
    or v_null_description_trip.user_id is distinct from v_owner
    or v_null_description_trip.created_by is distinct from v_owner
    or v_null_description_trip.title is distinct from v_null_description_title
    or v_null_description_trip.name is distinct from v_null_description_title
    or v_null_description_trip.destination is distinct from 'Null description destination'
    or v_null_description_trip.country is not null
    or v_null_description_trip.description is distinct from ''
    or v_null_description_trip.start_date is not null
    or v_null_description_trip.end_date is not null
    or v_null_description_trip.travelers is distinct from 1
    or v_null_description_trip.estimated_budget is distinct from 0
    or v_null_description_trip.currency is distinct from 'INR'
    or v_null_description_trip.status is distinct from 'planning'
    or v_null_description_trip.archived_at is not null
    or v_null_description_trip.cover_image_url is not null
    or v_null_description_trip.created_at is null
    or v_null_description_trip.updated_at is null
  then
    raise exception 'TEST FAILED: create_trip did not normalize NULL description and whitespace country';
  end if;

  select * into v_boundary_trip
  from public.create_trip(
    p_title=>'  '||v_boundary_title||'  ',
    p_destination=>'Boundary title destination'
  );
  if v_boundary_trip.id is null
    or char_length(v_boundary_trip.title)<>120
    or v_boundary_trip.title is distinct from v_boundary_title
    or v_boundary_trip.name is distinct from v_boundary_title
  then
    raise exception 'TEST FAILED: create_trip did not accept and return a trimmed 120-character title and generated name';
  end if;
end
$create_trip$;

reset role;

do $rejected_creation_snapshot_before$
begin
  perform set_config('travelmate.create_trip_trips_snapshot_before',
    (select coalesce(jsonb_agg(to_jsonb(t) order by t.id),'[]'::jsonb)::text
     from public.trips t),true);
  perform set_config('travelmate.create_trip_members_snapshot_before',
    (select coalesce(jsonb_agg(to_jsonb(m) order by m.id),'[]'::jsonb)::text
     from public.trip_members m),true);
  perform set_config('travelmate.create_trip_role_permissions_snapshot_before',
    (select coalesce(jsonb_agg(to_jsonb(rp) order by rp.trip_id,rp.role,rp.permission_key),'[]'::jsonb)::text
     from public.trip_role_permissions rp),true);
  perform set_config('travelmate.create_trip_logs_snapshot_before',
    (select coalesce(jsonb_agg(to_jsonb(l) order by l.id),'[]'::jsonb)::text
     from public.trip_activity_logs l),true);
end
$rejected_creation_snapshot_before$;

set local role authenticated;

do $unrelated_isolation$
declare
  v_owner uuid:=current_setting('travelmate.create_trip_owner')::uuid;
  v_unrelated uuid:=current_setting('travelmate.create_trip_unrelated')::uuid;
  v_trip uuid:=current_setting('travelmate.create_trip_id')::uuid;
  v_rows integer;
begin
  perform set_config('request.jwt.claim.sub',v_unrelated::text,true);
  perform set_config('request.jwt.claim.role','authenticated',true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_unrelated::text,'role','authenticated')::text,true);

  select count(*) into v_rows from public.trips where id=v_trip;
  if v_rows<>0 then
    raise exception 'TEST FAILED: unrelated authenticated user can read the created trip';
  end if;
  select count(*) into v_rows from public.trip_members
  where trip_id=v_trip and user_id=v_owner;
  if v_rows<>0 then
    raise exception 'TEST FAILED: unrelated authenticated user can read the owner membership';
  end if;
end
$unrelated_isolation$;

do $rejected_creation_and_spoofing$
declare
  v_owner uuid:=current_setting('travelmate.create_trip_owner')::uuid;
  v_unrelated uuid:=current_setting('travelmate.create_trip_unrelated')::uuid;
  v_spoof_trip public.trips%rowtype;
  v_sqlstate text;
  v_message text;
begin
  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claim.role','authenticated',true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);

  begin
    execute
      'select * from public.create_trip(p_title => $1, p_destination => $2, p_user_id => $3, p_created_by => $4)'
      into v_spoof_trip
      using 'Spoof identity attempt','Disposable',v_unrelated,v_unrelated;
    raise exception 'TEST FAILED: create_trip accepted caller-supplied identity arguments';
  exception when undefined_function then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'42883' then
      raise;
    end if;
  end;

  begin
    perform public.create_trip(null,'Disposable');
    raise exception 'TEST FAILED: create_trip accepted a null title';
  exception when others then
    get stacked diagnostics v_sqlstate=returned_sqlstate,v_message=message_text;
    if v_sqlstate<>'22023' or v_message<>'Title is required' then
      raise;
    end if;
  end;
  begin
    perform public.create_trip('   ','Disposable');
    raise exception 'TEST FAILED: create_trip accepted a whitespace-only title';
  exception when others then
    get stacked diagnostics v_sqlstate=returned_sqlstate,v_message=message_text;
    if v_sqlstate<>'22023' or v_message<>'Title is required' then
      raise;
    end if;
  end;
  begin
    perform public.create_trip(repeat('x',121),'Disposable');
    raise exception 'TEST FAILED: create_trip accepted a title longer than 120 trimmed characters';
  exception when others then
    get stacked diagnostics v_sqlstate=returned_sqlstate,v_message=message_text;
    if v_sqlstate<>'22023' or v_message<>'Title must be at most 120 characters' then
      raise;
    end if;
  end;
  begin
    perform public.create_trip('Null destination',null);
    raise exception 'TEST FAILED: create_trip accepted a null destination';
  exception when others then
    get stacked diagnostics v_sqlstate=returned_sqlstate,v_message=message_text;
    if v_sqlstate<>'22023' or v_message<>'Destination is required' then
      raise;
    end if;
  end;
  begin
    perform public.create_trip('Blank destination','   ');
    raise exception 'TEST FAILED: create_trip accepted a whitespace-only destination';
  exception when others then
    get stacked diagnostics v_sqlstate=returned_sqlstate,v_message=message_text;
    if v_sqlstate<>'22023' or v_message<>'Destination is required' then
      raise;
    end if;
  end;
  begin
    perform public.create_trip('Invalid travelers','Disposable',p_travelers=>0);
    raise exception 'TEST FAILED: create_trip bypassed the travelers table constraint';
  exception when others then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'23514' then
      raise;
    end if;
  end;
  begin
    perform public.create_trip(
      'Invalid date range','Disposable',
      p_start_date=>date '2030-06-08',
      p_end_date=>date '2030-06-07'
    );
    raise exception 'TEST FAILED: create_trip bypassed the trip date-range table constraint';
  exception when others then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'23514' then
      raise;
    end if;
  end;
  begin
    perform public.create_trip('Invalid currency','Disposable',p_currency=>'not-a-currency');
    raise exception 'TEST FAILED: create_trip bypassed the currency table constraint';
  exception when others then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'23514' then
      raise;
    end if;
  end;

end
$rejected_creation_and_spoofing$;

reset role;

do $rejected_creation_snapshot_after$
begin
  if (select coalesce(jsonb_agg(to_jsonb(t) order by t.id),'[]'::jsonb)
      from public.trips t)
      is distinct from current_setting('travelmate.create_trip_trips_snapshot_before')::jsonb
    or (select coalesce(jsonb_agg(to_jsonb(m) order by m.id),'[]'::jsonb)
      from public.trip_members m)
      is distinct from current_setting('travelmate.create_trip_members_snapshot_before')::jsonb
    or (select coalesce(jsonb_agg(to_jsonb(rp) order by rp.trip_id,rp.role,rp.permission_key),'[]'::jsonb)
      from public.trip_role_permissions rp)
      is distinct from current_setting('travelmate.create_trip_role_permissions_snapshot_before')::jsonb
    or (select coalesce(jsonb_agg(to_jsonb(l) order by l.id),'[]'::jsonb)
      from public.trip_activity_logs l)
      is distinct from current_setting('travelmate.create_trip_logs_snapshot_before')::jsonb
  then
    raise exception 'TEST FAILED: rejected create_trip calls changed trips, memberships, role permissions, or activity logs';
  end if;
end
$rejected_creation_snapshot_after$;

do $transfer_fixture$
declare
  v_trip uuid:=current_setting('travelmate.create_trip_id')::uuid;
  v_owner uuid:=current_setting('travelmate.create_trip_owner')::uuid;
  v_admin uuid:=current_setting('travelmate.create_trip_admin')::uuid;
  v_owner_member uuid;
  v_admin_member uuid;
begin
  insert into public.trip_members(trip_id,user_id,role,status,added_by)
  values(v_trip,v_admin,'admin','active',v_owner)
  returning id into v_admin_member;
  select id into v_owner_member
  from public.trip_members
  where trip_id=v_trip and user_id=v_owner and role='owner' and status='active';

  if v_owner_member is null or v_admin_member is null then
    raise exception 'TEST FAILED: ownership transfer fixtures were not created';
  end if;
  perform set_config('travelmate.create_trip_owner_member',v_owner_member::text,true);
end
$transfer_fixture$;

set local role authenticated;

do $ownership_transfer_and_removal$
declare
  v_trip uuid:=current_setting('travelmate.create_trip_id')::uuid;
  v_owner uuid:=current_setting('travelmate.create_trip_owner')::uuid;
  v_admin uuid:=current_setting('travelmate.create_trip_admin')::uuid;
  v_owner_member uuid:=current_setting('travelmate.create_trip_owner_member')::uuid;
  v_rows integer;
  v_trip_creator_rows integer;
begin
  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claim.role','authenticated',true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);
  perform public.transfer_trip_ownership(v_trip,v_admin);

  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  perform set_config('request.jwt.claim.role','authenticated',true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_admin::text,'role','authenticated')::text,true);
  select count(*) into v_rows
  from public.trip_members
  where trip_id=v_trip and role='owner' and status='active'
    and removed_at is null;
  if v_rows<>1 then
    raise exception 'TEST FAILED: ownership transfer did not leave exactly one active owner membership';
  end if;
  select count(*) into v_rows
  from public.trip_members
  where trip_id=v_trip and user_id=v_admin
    and role='owner' and status='active' and removed_at is null;
  if v_rows<>1 then
    raise exception 'TEST FAILED: ownership transfer did not promote the active member to owner';
  end if;
  if not public.has_trip_permission(v_trip,'view_trip')
    or not public.has_trip_permission(v_trip,'manage_permissions')
  then
    raise exception 'TEST FAILED: new owner lacks owner-level trip permissions after transfer';
  end if;
  select count(*) into v_rows
  from public.trip_members
  where id=v_owner_member and trip_id=v_trip and user_id=v_owner
    and role='admin' and status='active' and removed_at is null;
  if v_rows<>1 then
    raise exception 'TEST FAILED: former owner membership did not remain active as admin immediately after transfer';
  end if;
  select count(*) into v_trip_creator_rows
  from public.trips
  where id=v_trip and user_id=v_owner and created_by=v_owner;
  if v_trip_creator_rows<>1 then
    raise exception 'TEST FAILED: ownership transfer changed immutable trip creator attribution';
  end if;
  select count(*) into v_rows from public.trips where id=v_trip;
  if v_rows<>1 then
    raise exception 'TEST FAILED: new owner cannot access the created trip';
  end if;

  perform public.remove_trip_member(v_owner_member);

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claim.role','authenticated',true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);
  select count(*) into v_rows from public.trips where id=v_trip;
  if v_rows<>0 then
    raise exception 'TEST FAILED: former creator retained trip access after membership removal';
  end if;
end
$ownership_transfer_and_removal$;

reset role;

do $removed_owner_check$
declare
  v_trip uuid:=current_setting('travelmate.create_trip_id')::uuid;
  v_owner_member uuid:=current_setting('travelmate.create_trip_owner_member')::uuid;
  v_rows integer;
begin
  select count(*) into v_rows from public.trip_members
  where id=v_owner_member and status='removed' and removed_at is not null;
  if v_rows<>1 then
    raise exception 'TEST FAILED: former creator membership was not marked removed';
  end if;
  select count(*) into v_rows
  from public.trip_activity_logs
  where trip_id=v_trip and action='member.removed' and entity_type='trip_member'
    and entity_id=v_owner_member;
  if v_rows<>1 then
    raise exception 'TEST FAILED: removing the former creator did not append its audit log';
  end if;
end
$removed_owner_check$;

do $denial_snapshot_before$
declare
  v_trip uuid:=current_setting('travelmate.create_trip_id')::uuid;
  v_snapshot jsonb;
begin
  select jsonb_build_object(
    'trip',to_jsonb(t),
    'member_count',(select count(*) from public.trip_members where trip_id=v_trip),
    'role_permission_count',(select count(*) from public.trip_role_permissions where trip_id=v_trip),
    'log_count',(select count(*) from public.trip_activity_logs where trip_id=v_trip)
  ) into v_snapshot
  from public.trips t
  where t.id=v_trip;
  if v_snapshot is null then
    raise exception 'TEST FAILED: trip disappeared before anonymous and missing-identity denial checks';
  end if;
  perform set_config('travelmate.create_trip_denial_snapshot',v_snapshot::text,true);
end
$denial_snapshot_before$;

set local role anon;

do $anonymous_denial$
declare
  v_sqlstate text;
begin
  perform set_config('request.jwt.claim.sub','',true);
  perform set_config('request.jwt.claim.role','anon',true);
  perform set_config('request.jwt.claims','{"role":"anon"}',true);

  begin
    perform public.create_trip('Anonymous RPC attempt','Disposable');
    raise exception 'TEST FAILED: anon unexpectedly executed create_trip';
  exception when insufficient_privilege then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'42501' then
      raise;
    end if;
  end;
end
$anonymous_denial$;

reset role;
set local role authenticated;

do $missing_identity_denial$
declare
  v_sqlstate text;
  v_message text;
begin
  perform set_config('request.jwt.claim.sub','',true);
  perform set_config('request.jwt.claim.role','authenticated',true);
  perform set_config('request.jwt.claims','{"role":"authenticated"}',true);

  begin
    perform public.create_trip('Missing identity attempt','Disposable');
    raise exception 'TEST FAILED: create_trip accepted a missing authenticated identity';
  exception when others then
    get stacked diagnostics v_sqlstate=returned_sqlstate,v_message=message_text;
    if v_sqlstate<>'42501' or v_message<>'Authentication required' then
      raise;
    end if;
  end;
end
$missing_identity_denial$;

reset role;

do $denial_snapshot_after$
declare
  v_trip uuid:=current_setting('travelmate.create_trip_id')::uuid;
  v_before jsonb:=current_setting('travelmate.create_trip_denial_snapshot')::jsonb;
  v_after jsonb;
begin
  select jsonb_build_object(
    'trip',to_jsonb(t),
    'member_count',(select count(*) from public.trip_members where trip_id=v_trip),
    'role_permission_count',(select count(*) from public.trip_role_permissions where trip_id=v_trip),
    'log_count',(select count(*) from public.trip_activity_logs where trip_id=v_trip)
  ) into v_after
  from public.trips t
  where t.id=v_trip;
  if v_after is distinct from v_before then
    raise exception 'TEST FAILED: anonymous or missing-identity create_trip denial changed the trip or audit logs';
  end if;
end
$denial_snapshot_after$;

set constraints all immediate;
rollback;
