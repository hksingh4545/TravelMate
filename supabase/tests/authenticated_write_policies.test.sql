-- Run only against a disposable database after all five baseline migrations.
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
    raise exception 'Test fixture required: create exactly these five dedicated disposable users through Supabase Auth with emails travelmate-authz-1@example.com through travelmate-authz-5@example.com; the on_auth_user_created_travelmate trigger must generate each corresponding public.profiles row';
  end if;
end
$fixture_check$;

do $fixture_setup$
declare
  v_profiles uuid[];
  v_owner uuid;
  v_admin uuid;
  v_member uuid;
  v_place_trip_owner uuid;
  v_unrelated uuid;
  v_trip uuid;
  v_second_trip uuid;
  v_day uuid;
  v_activity uuid;
  v_member_row uuid;
  v_second_trip_member uuid;
  v_personal_notification uuid;
  v_trip_notification uuid;
  v_delete_notification uuid;
  v_admin_notification uuid;
  v_shared_place uuid;
  v_trip_place_link_a uuid;
  v_invitation uuid;
  v_attempt_id bigint;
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
    raise exception 'TEST FAILED: the five Auth/profile fixtures disappeared during setup';
  end if;

  v_owner:=v_profiles[1];
  v_admin:=v_profiles[2];
  v_member:=v_profiles[3];
  v_place_trip_owner:=v_profiles[4];
  v_unrelated:=v_profiles[5];

  if exists(
    select 1 from public.private_profiles
    where user_id in (v_owner,v_admin,v_member)
  ) then
    raise exception 'Test fixture collision: owner, admin, and member must not already have private_profiles rows';
  end if;

  update public.profiles
  set full_name='Admin policy test original'
  where id=v_admin;

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);
  insert into public.trips(user_id,title,destination,currency)
  values(v_owner,'Authenticated write policy trip A','Disposable','INR');
  select id into v_trip
  from public.trips
  where user_id=v_owner and title='Authenticated write policy trip A';
  if v_trip is null then
    raise exception 'TEST FAILED: owner trip fixture A was not created';
  end if;

  insert into public.trip_members(trip_id,user_id,role,status,added_by)
  values(v_trip,v_admin,'admin','active',v_owner);
  insert into public.trip_members(trip_id,user_id,role,status,added_by)
  values(v_trip,v_member,'member','active',v_owner)
  returning id into v_member_row;

  insert into public.itinerary_days(trip_id,day_number,date,title)
  values(v_trip,1,current_date,'Write policy fixture day')
  returning id into v_day;
  insert into public.activities(itinerary_day_id,title)
  values(v_day,'Write policy fixture activity')
  returning id into v_activity;

  insert into public.trip_member_permissions(
    trip_member_id,permission_key,granted,is_overridden,updated_by
  )
  values
    (v_member_row,'edit_itinerary',false,true,v_owner),
    (v_member_row,'delete_itinerary',false,true,v_owner),
    (v_member_row,'manage_places',false,true,v_owner);

  perform set_config('request.jwt.claim.sub',v_place_trip_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_place_trip_owner::text,'role','authenticated')::text,true);
  insert into public.trips(user_id,title,destination,currency)
  values(v_place_trip_owner,'Authenticated write policy trip B','Disposable','INR');
  select id into v_second_trip
  from public.trips
  where user_id=v_place_trip_owner
    and title='Authenticated write policy trip B';
  if v_second_trip is null then
    raise exception 'TEST FAILED: owner trip fixture B was not created';
  end if;

  insert into public.trip_members(trip_id,user_id,role,status,added_by)
  values(v_second_trip,v_owner,'member','active',v_place_trip_owner)
  returning id into v_second_trip_member;

  insert into public.trip_member_permissions(
    trip_member_id,permission_key,granted,is_overridden,updated_by
  )
  values(v_second_trip_member,'manage_places',true,true,v_place_trip_owner);

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);

  insert into public.places(user_id,name,location)
  values(v_owner,'Shared policy fixture','Shared location')
  returning id into v_shared_place;
  insert into public.trip_places(trip_id,place_id,added_by,notes)
  values(v_trip,v_shared_place,v_owner,'Shared trip A')
  returning id into v_trip_place_link_a;
  insert into public.trip_places(trip_id,place_id,added_by,notes)
  values(v_second_trip,v_shared_place,v_owner,'Shared trip B');

  insert into public.private_profiles(user_id,phone)
  values(v_admin,'555-0102');

  insert into public.notifications(user_id,title,message)
  values(v_owner,'Personal policy notification','Personal message')
  returning id into v_personal_notification;
  insert into public.notifications(user_id,trip_id,title,message)
  values(v_owner,v_trip,'Trip policy notification','Trip message')
  returning id into v_trip_notification;
  insert into public.notifications(user_id,title,message)
  values(v_owner,'Delete policy notification','Delete message')
  returning id into v_delete_notification;
  insert into public.notifications(user_id,title,message)
  values(v_admin,'Admin policy notification','Admin message')
  returning id into v_admin_notification;

  insert into public.trip_invitations(
    trip_id,invited_by,email,token_hash,offered_role
  )
  values(v_trip,v_owner,'write-policy@example.com','fixture-'||v_trip::text,'member')
  returning id into v_invitation;
  insert into public.invitation_attempts(user_id)
  values(v_owner)
  returning id into v_attempt_id;

  perform set_config('travelmate.write_owner',v_owner::text,true);
  perform set_config('travelmate.write_admin',v_admin::text,true);
  perform set_config('travelmate.write_member',v_member::text,true);
  perform set_config('travelmate.write_unrelated',v_unrelated::text,true);
  perform set_config('travelmate.write_trip',v_trip::text,true);
  perform set_config('travelmate.write_second_trip',v_second_trip::text,true);
  perform set_config('travelmate.write_day',v_day::text,true);
  perform set_config('travelmate.write_activity',v_activity::text,true);
  perform set_config('travelmate.write_member_row',v_member_row::text,true);
  perform set_config('travelmate.write_personal_notification',v_personal_notification::text,true);
  perform set_config('travelmate.write_trip_notification',v_trip_notification::text,true);
  perform set_config('travelmate.write_delete_notification',v_delete_notification::text,true);
  perform set_config('travelmate.write_admin_notification',v_admin_notification::text,true);
  perform set_config('travelmate.write_shared_place',v_shared_place::text,true);
  perform set_config('travelmate.write_trip_place_link_a',v_trip_place_link_a::text,true);
  perform set_config('travelmate.write_invitation',v_invitation::text,true);
  perform set_config('travelmate.write_attempt_id',v_attempt_id::text,true);
end
$fixture_setup$;

do $grant_matrix$
declare
  v_expected record;
  v_column record;
  v_privilege text;
  v_expected_privilege boolean;
  v_effective_privilege boolean;
  v_acl_privilege boolean;
  v_relation oid;
  v_relation_owner oid;
  v_rls_enabled boolean;
  v_relation_acl aclitem[];
  v_column_acl aclitem[];
  v_authenticated_oid oid;
  v_anon_oid oid;
  v_acl_has_public_or_anon boolean;
  v_acl_grantable boolean;
begin
  select oid into v_authenticated_oid from pg_roles where rolname='authenticated';
  select oid into v_anon_oid from pg_roles where rolname='anon';
  if v_authenticated_oid is null or v_anon_oid is null then
    raise exception 'TEST FAILED: expected Supabase authenticated and anon roles are missing';
  end if;

  for v_expected in
    select * from (values
      ('profiles',true,false,array[]::text[],array['full_name','avatar_path','bio','home_city']::text[]),
      ('private_profiles',true,false,array['user_id','phone']::text[],array['phone']::text[]),
      ('trips',true,false,
        array['user_id','title','destination','country','start_date','end_date','travelers','estimated_budget','currency','description','cover_image_url']::text[],
        array['title','destination','country','start_date','end_date','travelers','estimated_budget','currency','description','cover_image_url']::text[]),
      ('trip_members',true,false,array[]::text[],array[]::text[]),
      ('trip_permissions',true,false,array[]::text[],array[]::text[]),
      ('trip_role_permissions',true,false,array[]::text[],array[]::text[]),
      ('trip_member_permissions',true,false,array[]::text[],array[]::text[]),
      ('trip_invitations',true,false,array[]::text[],array[]::text[]),
      ('invitation_attempts',false,false,array[]::text[],array[]::text[]),
      ('trip_activity_logs',true,false,array[]::text[],array[]::text[]),
      ('itinerary_days',true,true,
        array['trip_id','day_number','date','title','notes','sort_order']::text[],
        array['day_number','date','title','notes','sort_order']::text[]),
      ('activities',true,true,
        array['itinerary_day_id','title','description','location','latitude','longitude','start_time','end_time','estimated_cost','currency_code','sort_order']::text[],
        array['itinerary_day_id','title','description','location','latitude','longitude','start_time','end_time','estimated_cost','currency_code','sort_order']::text[]),
      ('places',true,true,
        array['user_id','trip_id','name','description','location','address','latitude','longitude','category','external_place_id','image_url','is_saved','is_visited','is_favorite','metadata']::text[],
        array['name','description','location','address','latitude','longitude','category','external_place_id','image_url','is_saved','is_visited','is_favorite','metadata']::text[]),
      ('trip_places',true,false,array[]::text[],array[]::text[]),
      ('expenses',true,false,array[]::text[],array[]::text[]),
      ('expense_splits',true,false,array[]::text[],array[]::text[]),
      ('expense_settlements',true,false,array[]::text[],array[]::text[]),
      ('notifications',true,true,array[]::text[],array['is_read','read_at']::text[])
    ) as expected(table_name,allow_select,allow_delete,insert_columns,update_columns)
  loop
    select c.oid,c.relowner,c.relrowsecurity,c.relacl
      into v_relation,v_relation_owner,v_rls_enabled,v_relation_acl
    from pg_class c
    join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public'
      and c.relname=v_expected.table_name
      and c.relkind in ('r','p');

    if v_relation is null then
      raise exception 'TEST FAILED: expected public table % is missing',v_expected.table_name;
    end if;
    if v_rls_enabled is distinct from true then
      raise exception 'TEST FAILED: RLS is not enabled on public.%',v_expected.table_name;
    end if;

    foreach v_privilege in array array[
      'SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'
    ] loop
      v_expected_privilege:=case
        when v_privilege='SELECT' then v_expected.allow_select
        when v_privilege='DELETE' then v_expected.allow_delete
        else false
      end;

      v_effective_privilege:=has_table_privilege('authenticated',v_relation,v_privilege);
      if v_effective_privilege is distinct from v_expected_privilege then
        raise exception 'TEST FAILED: authenticated table privilege % on public.% expected %, got %',
          v_privilege,v_expected.table_name,v_expected_privilege,v_effective_privilege;
      end if;
      if has_table_privilege('anon',v_relation,v_privilege) then
        raise exception 'TEST FAILED: anon unexpectedly has table privilege % on public.%',v_privilege,v_expected.table_name;
      end if;

      select exists(
        select 1
        from aclexplode(coalesce(v_relation_acl,acldefault('r',v_relation_owner))) a
        where a.grantee=v_authenticated_oid
          and a.privilege_type=v_privilege
      ) into v_acl_privilege;
      if v_acl_privilege is distinct from v_expected_privilege then
        raise exception 'TEST FAILED: authenticated ACL entry % on public.% expected %, got %',
          v_privilege,v_expected.table_name,v_expected_privilege,v_acl_privilege;
      end if;
      select exists(
        select 1
        from aclexplode(coalesce(v_relation_acl,acldefault('r',v_relation_owner))) a
        where a.grantee=v_authenticated_oid
          and a.privilege_type=v_privilege
          and a.is_grantable
      ) into v_acl_grantable;
      if v_acl_grantable then
        raise exception 'TEST FAILED: authenticated has grant option for % on public.%',v_privilege,v_expected.table_name;
      end if;

      select exists(
        select 1
        from aclexplode(coalesce(v_relation_acl,acldefault('r',v_relation_owner))) a
        where a.grantee in (0,v_anon_oid)
      ) into v_acl_has_public_or_anon;
      if v_acl_has_public_or_anon then
        raise exception 'TEST FAILED: PUBLIC or anon has an actual table ACL entry on public.%',v_expected.table_name;
      end if;
    end loop;

    for v_column in
      select a.attname,a.attacl
      from pg_attribute a
      where a.attrelid=v_relation
        and a.attnum>0
        and not a.attisdropped
    loop
      v_column_acl:=v_column.attacl;
      foreach v_privilege in array array['SELECT','INSERT','UPDATE','REFERENCES'] loop
        v_expected_privilege:=case
          when v_privilege='SELECT' then v_expected.allow_select
          when v_privilege='INSERT' then v_column.attname=any(v_expected.insert_columns)
          when v_privilege='UPDATE' then v_column.attname=any(v_expected.update_columns)
          else false
        end;

        v_effective_privilege:=has_column_privilege(
          'authenticated',v_relation,v_column.attname,v_privilege
        );
        if v_effective_privilege is distinct from v_expected_privilege then
          raise exception 'TEST FAILED: authenticated column privilege % on public.%.% expected %, got %',
            v_privilege,v_expected.table_name,v_column.attname,v_expected_privilege,v_effective_privilege;
        end if;
        if has_column_privilege('anon',v_relation,v_column.attname,v_privilege) then
          raise exception 'TEST FAILED: anon unexpectedly has column privilege % on public.%.%',
            v_privilege,v_expected.table_name,v_column.attname;
        end if;

        if v_column_acl is null then
          v_acl_privilege:=false;
          v_acl_grantable:=false;
          v_acl_has_public_or_anon:=false;
        else
          select exists(
            select 1
            from aclexplode(v_column_acl) a
            where a.grantee=v_authenticated_oid
              and a.privilege_type=v_privilege
          ) into v_acl_privilege;
          select exists(
            select 1
            from aclexplode(v_column_acl) a
            where a.grantee=v_authenticated_oid
              and a.privilege_type=v_privilege
              and a.is_grantable
          ) into v_acl_grantable;
          select exists(
            select 1
            from aclexplode(v_column_acl) a
            where a.grantee in (0,v_anon_oid)
          ) into v_acl_has_public_or_anon;
        end if;

        v_expected_privilege:=case
          when v_privilege='INSERT' then v_column.attname=any(v_expected.insert_columns)
          when v_privilege='UPDATE' then v_column.attname=any(v_expected.update_columns)
          else false
        end;
        if v_acl_privilege is distinct from v_expected_privilege then
          raise exception 'TEST FAILED: authenticated column ACL entry % on public.%.% expected %, got %',
            v_privilege,v_expected.table_name,v_column.attname,v_expected_privilege,v_acl_privilege;
        end if;
        if v_acl_grantable then
          raise exception 'TEST FAILED: authenticated has grant option for % on public.%.%',
            v_privilege,v_expected.table_name,v_column.attname;
        end if;
        if v_acl_has_public_or_anon then
          raise exception 'TEST FAILED: PUBLIC or anon has an actual column ACL entry on public.%.%',
            v_expected.table_name,v_column.attname;
        end if;
      end loop;
    end loop;
  end loop;
end
$grant_matrix$;

set local role authenticated;

do $authenticated_trip_insert$
declare
  v_owner uuid:=current_setting('travelmate.write_owner')::uuid;
  v_trip uuid;
  v_rows integer;
  v_sqlstate text;
  v_message text;
  v_audit_before bigint;
  v_audit_after bigint;
begin
  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);

  insert into public.trips(user_id,title,destination,currency)
  values(v_owner,'Authenticated direct trip insert','Disposable','INR');
  select id into v_trip
  from public.trips
  where user_id=v_owner
    and title='Authenticated direct trip insert';
  if v_trip is null then
    raise exception 'TEST FAILED: authenticated user could not insert their own trip';
  end if;
  perform set_config('travelmate.write_created_trip',v_trip::text,true);

  update public.trips
  set description='Authenticated direct trip update'
  where id=v_trip;
  get diagnostics v_rows=row_count;
  if v_rows<>1 then
    raise exception 'TEST FAILED: authenticated trip owner could not update an allowed trip column';
  end if;

  select count(*) into v_audit_before
  from public.trip_activity_logs where trip_id=v_trip;
  begin
    insert into public.trips(user_id,title,destination,currency)
    values(current_setting('travelmate.write_admin')::uuid,'Wrong creator trip','Disposable','INR');
    raise exception 'TEST FAILED: authenticated user inserted a trip for another user';
  exception
    when raise_exception then
      get stacked diagnostics v_sqlstate=returned_sqlstate,v_message=message_text;
      if v_sqlstate<>'P0001' or v_message<>'Trip creator must be the authenticated user' then
        raise;
      end if;
  end;

  begin
    delete from public.trips where id=v_trip;
    raise exception 'TEST FAILED: authenticated user directly deleted a trip';
  exception
    when insufficient_privilege then
      get stacked diagnostics v_sqlstate=returned_sqlstate;
      if v_sqlstate<>'42501' then raise; end if;
  end;
  select count(*) into v_audit_after
  from public.trip_activity_logs where trip_id=v_trip;
  if v_audit_after<>v_audit_before then
    raise exception 'TEST FAILED: rejected trip insert or delete wrote an audit record';
  end if;
end
$authenticated_trip_insert$;

reset role;

do $protected_table_snapshot$
begin
  perform set_config('travelmate.write_protected_counts',
    jsonb_build_object(
      'trip_members',(select count(*) from public.trip_members),
      'trip_permissions',(select count(*) from public.trip_permissions),
      'trip_role_permissions',(select count(*) from public.trip_role_permissions),
      'trip_member_permissions',(select count(*) from public.trip_member_permissions),
      'trip_invitations',(select count(*) from public.trip_invitations),
      'invitation_attempts',(select count(*) from public.invitation_attempts),
      'trip_activity_logs',(select count(*) from public.trip_activity_logs),
      'trip_places',(select count(*) from public.trip_places)
    )::text,true);
end
$protected_table_snapshot$;

set local role authenticated;

do $rpc_only_direct_dml$
declare
  v_owner uuid:=current_setting('travelmate.write_owner')::uuid;
  v_trip uuid:=current_setting('travelmate.write_trip')::uuid;
  v_member_row uuid:=current_setting('travelmate.write_member_row')::uuid;
  v_invitation uuid:=current_setting('travelmate.write_invitation')::uuid;
  v_attempt_id bigint:=current_setting('travelmate.write_attempt_id')::bigint;
  v_shared_place uuid:=current_setting('travelmate.write_shared_place')::uuid;
  v_log_id uuid;
  v_statement text;
  v_sqlstate text;
  v_denied boolean;
begin
  -- Detailed finance INSERT/UPDATE/DELETE attempts are covered by finance_rpc_authorization.test.sql.
  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);

  select id into v_log_id
  from public.trip_activity_logs
  where trip_id=v_trip and action='trip.created'
  order by created_at
  limit 1;
  if v_log_id is null then
    raise exception 'TEST FAILED: protected-table DML fixture log is missing';
  end if;

  for v_statement in
    select statement from (values
      (format('insert into public.trip_members(trip_id,user_id,role,status,added_by) values (%L,%L,''member'',''active'',%L)',
        v_trip,current_setting('travelmate.write_unrelated')::uuid,v_owner)),
      (format('update public.trip_members set role=role where id=%L',current_setting('travelmate.write_member_row')::uuid)),
      (format('delete from public.trip_members where id=%L',current_setting('travelmate.write_member_row')::uuid)),

      ('insert into public.trip_permissions(permission_key,description) values (''write_policy_direct_test'',''direct write test'')'),
      ('update public.trip_permissions set description=description where permission_key=''view_trip'''),
      ('delete from public.trip_permissions where permission_key=''view_trip'''),

      (format('insert into public.trip_role_permissions(trip_id,role,permission_key,granted,updated_by) values (%L,''member'',''view_trip'',false,%L)',
        v_trip,v_owner)),
      (format('update public.trip_role_permissions set granted=granted where trip_id=%L and role=''member'' and permission_key=''view_trip''',v_trip)),
      (format('delete from public.trip_role_permissions where trip_id=%L and role=''member'' and permission_key=''view_trip''',v_trip)),

      (format('insert into public.trip_member_permissions(trip_member_id,permission_key,granted,is_overridden,updated_by) values (%L,''view_trip'',false,true,%L)',
        v_member_row,v_owner)),
      (format('update public.trip_member_permissions set granted=granted where trip_member_id=%L and permission_key=''edit_itinerary''',v_member_row)),
      (format('delete from public.trip_member_permissions where trip_member_id=%L and permission_key=''edit_itinerary''',v_member_row)),

      (format('insert into public.trip_invitations(trip_id,invited_by,email,token_hash,offered_role) values (%L,%L,''direct-test@example.com'',%L,''member'')',
        v_trip,v_owner,'denied-'||v_trip::text)),
      (format('update public.trip_invitations set status=status where id=%L',v_invitation)),
      (format('delete from public.trip_invitations where id=%L',v_invitation)),

      (format('insert into public.invitation_attempts(user_id) values (%L)',v_owner)),
      (format('update public.invitation_attempts set attempted_at=attempted_at where id=%L',v_attempt_id)),
      (format('delete from public.invitation_attempts where id=%L',v_attempt_id)),

      (format('insert into public.trip_activity_logs(trip_id,actor_user_id,action,entity_type) values (%L,%L,''direct-test'',''trip'')',
        v_trip,v_owner)),
      (format('update public.trip_activity_logs set action=action where id=%L',v_log_id)),
      (format('delete from public.trip_activity_logs where id=%L',v_log_id)),

      (format('insert into public.trip_places(trip_id,place_id,added_by) values (%L,%L,%L)',
        v_trip,v_shared_place,v_owner)),
      (format('update public.trip_places set notes=notes where id=%L',current_setting('travelmate.write_trip_place_link_a')::uuid)),
      (format('delete from public.trip_places where id=%L',current_setting('travelmate.write_trip_place_link_a')::uuid))
    ) as protected_statements(statement)
  loop
    v_denied:=false;
    begin
      execute v_statement;
    exception
      when insufficient_privilege then
        get stacked diagnostics v_sqlstate=returned_sqlstate;
        if v_sqlstate<>'42501' then raise; end if;
        v_denied:=true;
    end;
    if not v_denied then
      raise exception 'TEST FAILED: authenticated direct DML unexpectedly succeeded: %',v_statement;
    end if;
  end loop;
end
$rpc_only_direct_dml$;

reset role;

do $protected_table_unchanged$
declare
  v_expected jsonb:=current_setting('travelmate.write_protected_counts')::jsonb;
  v_actual jsonb;
begin
  v_actual:=jsonb_build_object(
    'trip_members',(select count(*) from public.trip_members),
    'trip_permissions',(select count(*) from public.trip_permissions),
    'trip_role_permissions',(select count(*) from public.trip_role_permissions),
    'trip_member_permissions',(select count(*) from public.trip_member_permissions),
    'trip_invitations',(select count(*) from public.trip_invitations),
    'invitation_attempts',(select count(*) from public.invitation_attempts),
    'trip_activity_logs',(select count(*) from public.trip_activity_logs),
    'trip_places',(select count(*) from public.trip_places)
  );
  if v_actual is distinct from v_expected then
    raise exception 'TEST FAILED: denied RPC-only direct DML changed protected rows or audit history';
  end if;
end
$protected_table_unchanged$;

set local role authenticated;

do $self_service_writes$
declare
  v_owner uuid:=current_setting('travelmate.write_owner')::uuid;
  v_admin uuid:=current_setting('travelmate.write_admin')::uuid;
  v_member uuid:=current_setting('travelmate.write_member')::uuid;
  v_trip uuid:=current_setting('travelmate.write_trip')::uuid;
  v_personal_notification uuid:=current_setting('travelmate.write_personal_notification')::uuid;
  v_trip_notification uuid:=current_setting('travelmate.write_trip_notification')::uuid;
  v_delete_notification uuid:=current_setting('travelmate.write_delete_notification')::uuid;
  v_admin_notification uuid:=current_setting('travelmate.write_admin_notification')::uuid;
  v_rows integer;
  v_sqlstate text;
begin
  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);

  update public.profiles set full_name='Owner policy test updated' where id=v_owner;
  get diagnostics v_rows=row_count;
  if v_rows<>1 then raise exception 'TEST FAILED: authenticated user could not update their own profile'; end if;

  update public.profiles set full_name='Unauthorized profile update' where id=v_admin;
  get diagnostics v_rows=row_count;
  if v_rows<>0 then raise exception 'TEST FAILED: authenticated user updated another profile'; end if;

  begin
    insert into public.profiles(id,full_name) values(v_owner,'Direct profile insert');
    raise exception 'TEST FAILED: authenticated user directly inserted a profile';
  exception
    when insufficient_privilege then
      get stacked diagnostics v_sqlstate=returned_sqlstate;
      if v_sqlstate<>'42501' then raise; end if;
  end;
  begin
    update public.profiles set created_at=now() where id=v_owner;
    raise exception 'TEST FAILED: authenticated user updated an ungranted profile column';
  exception
    when insufficient_privilege then
      get stacked diagnostics v_sqlstate=returned_sqlstate;
      if v_sqlstate<>'42501' then raise; end if;
  end;

  insert into public.private_profiles(user_id,phone)
  values(v_owner,'555-0101');
  update public.private_profiles set phone='555-0199' where user_id=v_owner;
  get diagnostics v_rows=row_count;
  if v_rows<>1 then raise exception 'TEST FAILED: authenticated user could not update their own private profile'; end if;

  update public.private_profiles set phone='Unauthorized private update' where user_id=v_admin;
  get diagnostics v_rows=row_count;
  if v_rows<>0 then raise exception 'TEST FAILED: authenticated user updated another private profile'; end if;

  begin
    insert into public.private_profiles(user_id,phone)
    values(v_member,'Unauthorized private insert');
    raise exception 'TEST FAILED: authenticated user inserted another private profile';
  exception
    when insufficient_privilege then
      get stacked diagnostics v_sqlstate=returned_sqlstate;
      if v_sqlstate<>'42501' then raise; end if;
  end;

  update public.notifications
  set is_read=true,read_at=now()
  where id=v_personal_notification;
  get diagnostics v_rows=row_count;
  if v_rows<>1 then raise exception 'TEST FAILED: authenticated user could not update their own notification'; end if;

  if not exists(
    select 1 from public.notifications
    where id=v_personal_notification and is_read and read_at is not null
  ) then
    raise exception 'TEST FAILED: notification read-state trigger did not preserve the authenticated update';
  end if;

  update public.notifications
  set is_read=true,read_at=now()
  where id=v_trip_notification and user_id=v_owner and trip_id=v_trip;
  get diagnostics v_rows=row_count;
  if v_rows<>1 then raise exception 'TEST FAILED: authenticated user with trip access could not update their trip notification'; end if;

  update public.notifications set is_read=true where id=v_admin_notification;
  get diagnostics v_rows=row_count;
  if v_rows<>0 then raise exception 'TEST FAILED: authenticated user updated another user''s notification'; end if;

  delete from public.notifications where id=v_admin_notification;
  get diagnostics v_rows=row_count;
  if v_rows<>0 then raise exception 'TEST FAILED: authenticated user deleted another user''s notification'; end if;

  delete from public.notifications where id=v_delete_notification;
  get diagnostics v_rows=row_count;
  if v_rows<>1 then raise exception 'TEST FAILED: authenticated user could not delete their own notification'; end if;

  begin
    insert into public.notifications(user_id,title,message)
    values(v_owner,'Direct notification insert','Not allowed');
    raise exception 'TEST FAILED: authenticated user directly inserted a notification';
  exception
    when insufficient_privilege then
      get stacked diagnostics v_sqlstate=returned_sqlstate;
      if v_sqlstate<>'42501' then raise; end if;
  end;

  begin
    update public.notifications set title='Unprivileged notification column'
    where id=v_personal_notification;
    raise exception 'TEST FAILED: authenticated user updated an ungranted notification column';
  exception
    when insufficient_privilege then
      get stacked diagnostics v_sqlstate=returned_sqlstate;
      if v_sqlstate<>'42501' then raise; end if;
  end;
end
$self_service_writes$;

reset role;

do $self_service_state_check$
declare
  v_owner uuid:=current_setting('travelmate.write_owner')::uuid;
  v_admin uuid:=current_setting('travelmate.write_admin')::uuid;
  v_member uuid:=current_setting('travelmate.write_member')::uuid;
  v_personal_notification uuid:=current_setting('travelmate.write_personal_notification')::uuid;
  v_trip_notification uuid:=current_setting('travelmate.write_trip_notification')::uuid;
  v_delete_notification uuid:=current_setting('travelmate.write_delete_notification')::uuid;
  v_admin_notification uuid:=current_setting('travelmate.write_admin_notification')::uuid;
begin
  if (select full_name from public.profiles where id=v_owner) is distinct from 'Owner policy test updated'
    or (select full_name from public.profiles where id=v_admin) is distinct from 'Admin policy test original' then
    raise exception 'TEST FAILED: profile writes changed an unexpected profile';
  end if;
  if not exists(select 1 from public.private_profiles where user_id=v_owner and phone='555-0199')
    or not exists(select 1 from public.private_profiles where user_id=v_admin and phone='555-0102')
    or exists(select 1 from public.private_profiles where user_id=v_member) then
    raise exception 'TEST FAILED: private-profile writes escaped the authenticated user''s own row';
  end if;
  if not exists(select 1 from public.notifications where id=v_personal_notification and is_read and read_at is not null)
    or not exists(select 1 from public.notifications where id=v_trip_notification and is_read and read_at is not null)
    or exists(select 1 from public.notifications where id=v_delete_notification)
    or not exists(select 1 from public.notifications where id=v_admin_notification and not is_read) then
    raise exception 'TEST FAILED: notification writes changed an unexpected row or failed to persist an allowed change';
  end if;
end
$self_service_state_check$;

set local role authenticated;

do $itinerary_and_place_writes$
declare
  v_owner uuid:=current_setting('travelmate.write_owner')::uuid;
  v_trip uuid:=current_setting('travelmate.write_trip')::uuid;
  v_created_trip uuid:=current_setting('travelmate.write_created_trip')::uuid;
  v_extra_day uuid;
  v_personal_place uuid;
  v_trip_place uuid;
  v_shared_place uuid:=current_setting('travelmate.write_shared_place')::uuid;
  v_rows integer;
  v_audit_before bigint;
  v_audit_after bigint;
  v_sqlstate text;
  v_message text;
begin
  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);

  update public.trips
  set description='Owner trip update'
  where id=v_created_trip;
  get diagnostics v_rows=row_count;
  if v_rows<>1 then raise exception 'TEST FAILED: authenticated owner could not update an allowed trip column'; end if;

  insert into public.itinerary_days(trip_id,day_number,date,title)
  values(v_trip,2,current_date+1,'Owner direct day')
  returning id into v_extra_day;
  if v_extra_day is null then raise exception 'TEST FAILED: trip owner could not insert an itinerary day'; end if;
  update public.itinerary_days set title='Owner updated direct day' where id=v_extra_day;
  get diagnostics v_rows=row_count;
  if v_rows<>1 then raise exception 'TEST FAILED: trip owner could not update an itinerary day'; end if;
  delete from public.itinerary_days where id=v_extra_day;
  get diagnostics v_rows=row_count;
  if v_rows<>1 then raise exception 'TEST FAILED: trip owner could not delete an itinerary day'; end if;

  insert into public.places(user_id,name,location)
  values(v_owner,'Authenticated personal place','Personal location')
  returning id into v_personal_place;
  perform set_config('travelmate.write_personal_written',v_personal_place::text,true);
  update public.places set location='Updated personal location' where id=v_personal_place;
  get diagnostics v_rows=row_count;
  if v_rows<>1 then raise exception 'TEST FAILED: personal place owner could not update their place'; end if;
  delete from public.places where id=v_personal_place;
  get diagnostics v_rows=row_count;
  if v_rows<>1 then raise exception 'TEST FAILED: personal place owner could not delete their unlinked place'; end if;

  insert into public.places(user_id,trip_id,name,location)
  values(v_owner,v_trip,'Authenticated direct trip place','Trip location')
  returning id into v_trip_place;
  perform set_config('travelmate.write_trip_place',v_trip_place::text,true);
  update public.places
  set name='Owner updated trip place'
  where id=v_trip_place;
  get diagnostics v_rows=row_count;
  if v_rows<>1 then raise exception 'TEST FAILED: trip owner could not update a trip-linked place'; end if;

  update public.places
  set name='Owner updated shared place'
  where id=v_shared_place;
  get diagnostics v_rows=row_count;
  if v_rows<>1 then raise exception 'TEST FAILED: user with manage_places on every linked trip could not update the shared place'; end if;

  select count(*) into v_audit_before
  from public.trip_activity_logs where trip_id in (v_trip,current_setting('travelmate.write_second_trip')::uuid);
  delete from public.places where id=v_trip_place;
  get diagnostics v_rows=row_count;
  if v_rows<>0 then raise exception 'TEST FAILED: user directly deleted a trip-linked place'; end if;
  delete from public.places where id=v_shared_place;
  get diagnostics v_rows=row_count;
  if v_rows<>0 then raise exception 'TEST FAILED: user directly deleted a shared place'; end if;
  select count(*) into v_audit_after
  from public.trip_activity_logs where trip_id in (v_trip,current_setting('travelmate.write_second_trip')::uuid);
  if v_audit_after<>v_audit_before then
    raise exception 'TEST FAILED: denied trip-place deletion wrote an audit record';
  end if;
end
$itinerary_and_place_writes$;

do $authorized_place_state_check$
declare
  v_trip_place uuid:=current_setting('travelmate.write_trip_place')::uuid;
  v_shared_place uuid:=current_setting('travelmate.write_shared_place')::uuid;
  v_shared_place_links integer;
begin
  if not exists(select 1 from public.places where id=v_trip_place and name='Owner updated trip place')
    or not exists(select 1 from public.places where id=v_shared_place and name='Owner updated shared place') then
    raise exception 'TEST FAILED: authorized trip-place updates did not persist';
  end if;
  select count(*) into v_shared_place_links
  from public.trip_places where place_id=v_shared_place;
  if v_shared_place_links<>2 then
    raise exception 'TEST FAILED: shared-place updates changed its trip links';
  end if;
end
$authorized_place_state_check$;

reset role;

do $rejected_write_log_snapshot$
begin
  perform set_config('travelmate.write_rejected_log_counts',
    jsonb_build_object(
      'trip_a',(select count(*) from public.trip_activity_logs
        where trip_id=current_setting('travelmate.write_trip')::uuid),
      'trip_b',(select count(*) from public.trip_activity_logs
        where trip_id=current_setting('travelmate.write_second_trip')::uuid)
    )::text,true);
end
$rejected_write_log_snapshot$;

set local role authenticated;

do $active_member_denials$
declare
  v_member uuid:=current_setting('travelmate.write_member')::uuid;
  v_trip uuid:=current_setting('travelmate.write_trip')::uuid;
  v_day uuid:=current_setting('travelmate.write_day')::uuid;
  v_activity uuid:=current_setting('travelmate.write_activity')::uuid;
  v_rows integer;
  v_audit_before bigint;
  v_audit_after bigint;
  v_sqlstate text;
  v_message text;
  v_denied boolean;
begin
  -- Existing activity_authorization.test.sql covers the positive role matrix and removed/unrelated users.
  perform set_config('request.jwt.claim.sub',v_member::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_member::text,'role','authenticated')::text,true);

  if not public.has_trip_permission(v_trip,'view_trip')
    or public.has_trip_permission(v_trip,'edit_trip')
    or public.has_trip_permission(v_trip,'edit_itinerary')
    or public.has_trip_permission(v_trip,'delete_itinerary')
    or public.has_trip_permission(v_trip,'manage_places') then
    raise exception 'TEST FAILED: active-member permission override fixture is incorrect';
  end if;
  select count(*) into v_rows from public.trip_members
  where trip_id=v_trip and user_id=v_member and status='active';
  if v_rows<>1 then raise exception 'TEST FAILED: denied writer is not an active trip member'; end if;

  select count(*) into v_audit_before
  from public.trip_activity_logs where trip_id=v_trip;

  update public.trips set description='Denied member trip update' where id=v_trip;
  get diagnostics v_rows=row_count;
  if v_rows<>0 then raise exception 'TEST FAILED: active member without edit_trip updated the trip'; end if;

  v_denied:=false;
  begin
    insert into public.itinerary_days(trip_id,day_number,date,title)
    values(v_trip,3,current_date+2,'Denied member day');
  exception
    when insufficient_privilege then
      get stacked diagnostics v_sqlstate=returned_sqlstate;
      if v_sqlstate<>'42501' then raise; end if;
      v_denied:=true;
    when raise_exception then
      get stacked diagnostics v_sqlstate=returned_sqlstate,v_message=message_text;
      if v_sqlstate<>'P0001' or v_message<>'Not authorized to modify trip content' then raise; end if;
      v_denied:=true;
  end;
  if not v_denied then raise exception 'TEST FAILED: active member without edit_itinerary inserted a day'; end if;

  begin
    update public.itinerary_days set title='Denied member day update' where id=v_day;
    get diagnostics v_rows=row_count;
  exception
    when insufficient_privilege then
      get stacked diagnostics v_sqlstate=returned_sqlstate;
      if v_sqlstate<>'42501' then raise; end if;
      v_rows:=0;
    when raise_exception then
      get stacked diagnostics v_sqlstate=returned_sqlstate,v_message=message_text;
      if v_sqlstate<>'P0001' or v_message<>'Not authorized to modify trip content' then raise; end if;
      v_rows:=0;
  end;
  if v_rows<>0 then raise exception 'TEST FAILED: active member without edit_itinerary updated a day'; end if;
  begin
    delete from public.itinerary_days where id=v_day;
    get diagnostics v_rows=row_count;
  exception
    when insufficient_privilege then
      get stacked diagnostics v_sqlstate=returned_sqlstate;
      if v_sqlstate<>'42501' then raise; end if;
      v_rows:=0;
    when raise_exception then
      get stacked diagnostics v_sqlstate=returned_sqlstate,v_message=message_text;
      if v_sqlstate<>'P0001' or v_message<>'Not authorized to modify trip content' then raise; end if;
      v_rows:=0;
  end;
  if v_rows<>0 then raise exception 'TEST FAILED: active member without delete_itinerary deleted a day'; end if;

  v_denied:=false;
  begin
    insert into public.activities(itinerary_day_id,title)
    values(v_day,'Denied member activity');
  exception
    when insufficient_privilege then
      get stacked diagnostics v_sqlstate=returned_sqlstate;
      if v_sqlstate<>'42501' then raise; end if;
      v_denied:=true;
    when raise_exception then
      get stacked diagnostics v_sqlstate=returned_sqlstate,v_message=message_text;
      if v_sqlstate<>'P0001' or v_message<>'Not authorized to modify trip content' then raise; end if;
      v_denied:=true;
  end;
  if not v_denied then raise exception 'TEST FAILED: active member without edit_itinerary inserted an activity'; end if;

  begin
    update public.activities set title='Denied member activity update' where id=v_activity;
    get diagnostics v_rows=row_count;
  exception
    when insufficient_privilege then
      get stacked diagnostics v_sqlstate=returned_sqlstate;
      if v_sqlstate<>'42501' then raise; end if;
      v_rows:=0;
    when raise_exception then
      get stacked diagnostics v_sqlstate=returned_sqlstate,v_message=message_text;
      if v_sqlstate<>'P0001' or v_message<>'Not authorized to modify trip content' then raise; end if;
      v_rows:=0;
  end;
  if v_rows<>0 then raise exception 'TEST FAILED: active member without edit_itinerary updated an activity'; end if;
  begin
    delete from public.activities where id=v_activity;
    get diagnostics v_rows=row_count;
  exception
    when insufficient_privilege then
      get stacked diagnostics v_sqlstate=returned_sqlstate;
      if v_sqlstate<>'42501' then raise; end if;
      v_rows:=0;
    when raise_exception then
      get stacked diagnostics v_sqlstate=returned_sqlstate,v_message=message_text;
      if v_sqlstate<>'P0001' or v_message<>'Not authorized to modify trip content' then raise; end if;
      v_rows:=0;
  end;
  if v_rows<>0 then raise exception 'TEST FAILED: active member without delete_itinerary deleted an activity'; end if;

  v_denied:=false;
  begin
    insert into public.places(user_id,trip_id,name,location)
    values(v_member,v_trip,'Denied member trip place','Denied location');
  exception
    when insufficient_privilege then
      get stacked diagnostics v_sqlstate=returned_sqlstate;
      if v_sqlstate<>'42501' then raise; end if;
      v_denied:=true;
    when raise_exception then
      get stacked diagnostics v_sqlstate=returned_sqlstate,v_message=message_text;
      if v_sqlstate<>'P0001' or v_message<>'Not authorized to modify trip content' then raise; end if;
      v_denied:=true;
  end;
  if not v_denied then raise exception 'TEST FAILED: active member without manage_places inserted a trip place'; end if;

  select count(*) into v_audit_after
  from public.trip_activity_logs where trip_id=v_trip;
  if v_audit_after<>v_audit_before then
    raise exception 'TEST FAILED: denied active-member mutations wrote audit records';
  end if;
end
$active_member_denials$;

do $other_user_denials$
declare
  v_admin uuid:=current_setting('travelmate.write_admin')::uuid;
  v_unrelated uuid:=current_setting('travelmate.write_unrelated')::uuid;
  v_trip uuid:=current_setting('travelmate.write_trip')::uuid;
  v_shared_place uuid:=current_setting('travelmate.write_shared_place')::uuid;
  v_rows integer;
  v_audit_before bigint;
  v_audit_after bigint;
  v_sqlstate text;
  v_message text;
begin
  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_admin::text,'role','authenticated')::text,true);

  select count(*) into v_audit_before
  from public.trip_activity_logs where trip_id=v_trip;
  begin
    update public.places set name='Admin cannot manage every linked trip' where id=v_shared_place;
    get diagnostics v_rows=row_count;
  exception
    when insufficient_privilege then
      get stacked diagnostics v_sqlstate=returned_sqlstate;
      if v_sqlstate<>'42501' then raise; end if;
      v_rows:=0;
    when raise_exception then
      get stacked diagnostics v_sqlstate=returned_sqlstate,v_message=message_text;
      if v_sqlstate<>'P0001' or v_message<>'Not authorized to modify trip content' then raise; end if;
      v_rows:=0;
  end;
  if v_rows<>0 then raise exception 'TEST FAILED: trip admin updated a shared place without permission on every linked trip'; end if;
  begin
    delete from public.places where id=v_shared_place;
    get diagnostics v_rows=row_count;
  exception
    when insufficient_privilege then
      get stacked diagnostics v_sqlstate=returned_sqlstate;
      if v_sqlstate<>'42501' then raise; end if;
      v_rows:=0;
    when raise_exception then
      get stacked diagnostics v_sqlstate=returned_sqlstate,v_message=message_text;
      if v_sqlstate<>'P0001' or v_message<>'Not authorized to modify trip content' then raise; end if;
      v_rows:=0;
  end;
  if v_rows<>0 then raise exception 'TEST FAILED: trip admin directly deleted a shared place'; end if;
  select count(*) into v_audit_after
  from public.trip_activity_logs where trip_id=v_trip;
  if v_audit_after<>v_audit_before then
    raise exception 'TEST FAILED: denied admin place writes created an audit record';
  end if;

  perform set_config('request.jwt.claim.sub',v_unrelated::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_unrelated::text,'role','authenticated')::text,true);
  select count(*) into v_audit_before
  from public.trip_activity_logs where trip_id=v_trip;
  update public.trips set description='Unrelated user update' where id=v_trip;
  get diagnostics v_rows=row_count;
  if v_rows<>0 then raise exception 'TEST FAILED: unrelated authenticated user updated another trip'; end if;
  begin
    update public.places set name='Unrelated user update' where id=v_shared_place;
    get diagnostics v_rows=row_count;
  exception
    when insufficient_privilege then
      get stacked diagnostics v_sqlstate=returned_sqlstate;
      if v_sqlstate<>'42501' then raise; end if;
      v_rows:=0;
    when raise_exception then
      get stacked diagnostics v_sqlstate=returned_sqlstate,v_message=message_text;
      if v_sqlstate<>'P0001' or v_message<>'Not authorized to modify trip content' then raise; end if;
      v_rows:=0;
  end;
  if v_rows<>0 then raise exception 'TEST FAILED: unrelated authenticated user updated a shared place'; end if;
  select count(*) into v_audit_after
  from public.trip_activity_logs where trip_id=v_trip;
  if v_audit_after<>v_audit_before then
    raise exception 'TEST FAILED: unrelated-user mutations wrote an audit record';
  end if;
end
$other_user_denials$;

reset role;

do $denied_state_check$
declare
  v_owner uuid:=current_setting('travelmate.write_owner')::uuid;
  v_admin uuid:=current_setting('travelmate.write_admin')::uuid;
  v_member uuid:=current_setting('travelmate.write_member')::uuid;
  v_trip uuid:=current_setting('travelmate.write_trip')::uuid;
  v_day uuid:=current_setting('travelmate.write_day')::uuid;
  v_activity uuid:=current_setting('travelmate.write_activity')::uuid;
  v_shared_place uuid:=current_setting('travelmate.write_shared_place')::uuid;
  v_rows integer;
  v_expected_log_counts jsonb:=current_setting('travelmate.write_rejected_log_counts')::jsonb;
  v_actual_log_counts jsonb;
begin
  if (select description from public.trips where id=v_trip) is distinct from ''
    or (select full_name from public.profiles where id=v_admin) is distinct from 'Admin policy test original'
    or exists(select 1 from public.private_profiles where user_id=v_member)
    or not exists(select 1 from public.itinerary_days where id=v_day and title='Write policy fixture day')
    or not exists(select 1 from public.activities where id=v_activity and title='Write policy fixture activity')
    or not exists(select 1 from public.places where id=v_shared_place and name='Owner updated shared place')
    or exists(
      select 1 from public.places
      where id=current_setting('travelmate.write_personal_written')::uuid
    )
    or not exists(
      select 1 from public.places
      where id=current_setting('travelmate.write_trip_place')::uuid
        and name='Owner updated trip place'
    ) then
    raise exception 'TEST FAILED: a rejected cross-user or no-permission mutation changed fixture data';
  end if;

  select count(*) into v_rows from public.trip_members
  where trip_id=v_trip and user_id=v_member and status='active';
  if v_rows<>1 then raise exception 'TEST FAILED: denied direct DML changed active membership'; end if;

  select count(*) into v_rows
  from public.trip_places where place_id=v_shared_place;
  if v_rows<>2 then
    raise exception 'TEST FAILED: denied direct DML changed shared-place links';
  end if;

  if exists(select 1 from public.places where user_id=v_owner and name='Denied member trip place')
    or exists(select 1 from public.trips where title='Wrong creator trip')
    or exists(select 1 from public.itinerary_days where title='Denied member day')
    or exists(select 1 from public.activities where title='Denied member activity')
    or exists(select 1 from public.notifications where title='Direct notification insert') then
    raise exception 'TEST FAILED: rejected insert left a trip or place row';
  end if;

  if not exists(
    select 1 from public.trips
    where id=current_setting('travelmate.write_created_trip')::uuid
      and description='Owner trip update'
      and user_id=v_owner
      and created_by=v_owner
  ) then
    raise exception 'TEST FAILED: authenticated trip insert/update did not preserve its creator';
  end if;

  v_actual_log_counts:=jsonb_build_object(
    'trip_a',(select count(*) from public.trip_activity_logs
      where trip_id=v_trip),
    'trip_b',(select count(*) from public.trip_activity_logs
      where trip_id=current_setting('travelmate.write_second_trip')::uuid)
  );
  if v_actual_log_counts is distinct from v_expected_log_counts then
    raise exception 'TEST FAILED: rejected authenticated mutations changed trip audit history';
  end if;
end
$denied_state_check$;

set local role anon;

do $anonymous_denials$
declare
  v_owner uuid:=current_setting('travelmate.write_owner')::uuid;
  v_trip uuid:=current_setting('travelmate.write_trip')::uuid;
  v_sqlstate text;
begin
  perform set_config('request.jwt.claim.sub','',true);
  perform set_config('request.jwt.claims',jsonb_build_object('role','anon')::text,true);

  begin
    insert into public.notifications(user_id,title,message)
    values(v_owner,'Anonymous direct notification','Not allowed');
    raise exception 'TEST FAILED: anon directly inserted a notification';
  exception
    when insufficient_privilege then
      get stacked diagnostics v_sqlstate=returned_sqlstate;
      if v_sqlstate<>'42501' then raise; end if;
  end;

  begin
    update public.trips set description='Anonymous direct update' where id=v_trip;
    raise exception 'TEST FAILED: anon directly updated a trip';
  exception
    when insufficient_privilege then
      get stacked diagnostics v_sqlstate=returned_sqlstate;
      if v_sqlstate<>'42501' then raise; end if;
  end;
end
$anonymous_denials$;

reset role;

do $anonymous_state_check$
declare
  v_trip uuid:=current_setting('travelmate.write_trip')::uuid;
  v_expected_log_counts jsonb:=current_setting('travelmate.write_rejected_log_counts')::jsonb;
  v_actual_log_counts jsonb;
begin
  if exists(select 1 from public.notifications where title='Anonymous direct notification')
    or (select description from public.trips where id=v_trip) is distinct from ''
  then
    raise exception 'TEST FAILED: anonymous direct DML changed application data';
  end if;
  v_actual_log_counts:=jsonb_build_object(
    'trip_a',(select count(*) from public.trip_activity_logs
      where trip_id=v_trip),
    'trip_b',(select count(*) from public.trip_activity_logs
      where trip_id=current_setting('travelmate.write_second_trip')::uuid)
  );
  if v_actual_log_counts is distinct from v_expected_log_counts then
    raise exception 'TEST FAILED: anonymous direct DML changed trip audit history';
  end if;
end
$anonymous_state_check$;

set constraints all immediate;
rollback;
