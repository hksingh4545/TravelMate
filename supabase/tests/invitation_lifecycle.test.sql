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
  values(v_owner,'Invitation lifecycle test','Disposable','INR')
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
  values(v_trip,v_removed,'member','removed',v_owner,now()-interval '1 second')
  returning id into v_removed_member;

  insert into public.trip_member_permissions(
    trip_member_id,permission_key,granted,is_overridden,updated_by
  )
  values(v_removed_member,'view_expenses',false,true,v_owner);

  perform set_config('request.jwt.claim.sub',v_unrelated::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_unrelated::text,'role','authenticated')::text,true);
  insert into public.trips(user_id,title,destination,currency)
  values(v_unrelated,'Invitation lifecycle other trip','Disposable','INR')
  returning id into v_other_trip;

  if v_trip is null or v_other_trip is null or v_owner_member is null
    or v_admin_member is null or v_member_row is null or v_removed_member is null then
    raise exception 'TEST FAILED: one or more invitation test fixture rows were not created';
  end if;

  perform set_config('travelmate.invitation_owner',v_owner::text,true);
  perform set_config('travelmate.invitation_admin',v_admin::text,true);
  perform set_config('travelmate.invitation_member',v_member::text,true);
  perform set_config('travelmate.invitation_removed',v_removed::text,true);
  perform set_config('travelmate.invitation_unrelated',v_unrelated::text,true);
  perform set_config('travelmate.invitation_trip',v_trip::text,true);
  perform set_config('travelmate.invitation_other_trip',v_other_trip::text,true);
  perform set_config('travelmate.invitation_owner_member',v_owner_member::text,true);
  perform set_config('travelmate.invitation_admin_member',v_admin_member::text,true);
  perform set_config('travelmate.invitation_member_row',v_member_row::text,true);
  perform set_config('travelmate.invitation_removed_member',v_removed_member::text,true);
end
$fixture_setup$;

set local role authenticated;

do $invitation_creation$
declare
  v_owner uuid:=current_setting('travelmate.invitation_owner')::uuid;
  v_admin uuid:=current_setting('travelmate.invitation_admin')::uuid;
  v_member uuid:=current_setting('travelmate.invitation_member')::uuid;
  v_unrelated uuid:=current_setting('travelmate.invitation_unrelated')::uuid;
  v_trip uuid:=current_setting('travelmate.invitation_trip')::uuid;
  v_admin_member uuid:=current_setting('travelmate.invitation_admin_member')::uuid;
  v_valid_id uuid;
  v_invitation_id uuid;
  v_invite_token text;
  v_invite_code text;
  v_expires_at timestamptz;
  v_status text;
  v_offered_role text;
  v_invited_email text;
  v_invited_by uuid;
  v_created_at timestamptz;
  v_rows integer;
  v_rows_before integer;
  v_sqlstate text;
begin
  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);

  select invitation_id,invite_token,invite_code,expires_at
    into v_invitation_id,v_invite_token,v_invite_code,v_expires_at
  from public.create_trip_invitation(
    v_trip,'  TRAVELMATE-AUTHZ-4@EXAMPLE.COM  ','member',7
  );
  if v_invitation_id is null or v_invite_token is null or v_invite_code is null then
    raise exception 'TEST FAILED: owner did not receive a complete invitation';
  end if;

  select status,offered_role,email,invited_by,created_at
    into v_status,v_offered_role,v_invited_email,v_invited_by,v_created_at
  from public.trip_invitations
  where id=v_invitation_id and trip_id=v_trip;
  if not found or v_status<>'pending' or v_offered_role<>'member'
    or v_invited_email<>'travelmate-authz-4@example.com'
    or v_invited_by<>v_owner
    or v_expires_at is distinct from v_created_at+interval '7 days' then
    raise exception 'TEST FAILED: owner invitation did not persist the expected pending role, normalized email, inviter, and seven-day expiry';
  end if;

  select count(*) into v_rows_before
  from public.trip_invitations where trip_id=v_trip;
  begin
    perform 1 from public.create_trip_invitation(v_trip,null,'member',0);
    raise exception 'TEST FAILED: zero-day invitation expiry was accepted';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Invalid invitation expiry' then
      raise;
    end if;
  end;
  begin
    perform 1 from public.create_trip_invitation(v_trip,null,'member',31);
    raise exception 'TEST FAILED: 31-day invitation expiry was accepted';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Invalid invitation expiry' then
      raise;
    end if;
  end;
  select count(*) into v_rows
  from public.trip_invitations where trip_id=v_trip;
  if v_rows<>v_rows_before then
    raise exception 'TEST FAILED: invalid expiry attempts created invitation rows';
  end if;

  v_valid_id:=v_invitation_id;
  perform set_config('travelmate.invitation_valid_id',v_invitation_id::text,true);
  perform set_config('travelmate.invitation_valid_token',v_invite_token,true);

  select invitation_id,invite_token,invite_code,expires_at
    into v_invitation_id,v_invite_token,v_invite_code,v_expires_at
  from public.create_trip_invitation(v_trip,null,'member',1);
  if v_invitation_id is null or v_invite_token is null or v_invite_code is null then
    raise exception 'TEST FAILED: owner could not create the expiry-test invitation';
  end if;
  perform set_config('travelmate.invitation_expired_id',v_invitation_id::text,true);
  perform set_config('travelmate.invitation_expired_token',v_invite_token,true);

  select invitation_id,invite_token,invite_code,expires_at
    into v_invitation_id,v_invite_token,v_invite_code,v_expires_at
  from public.create_trip_invitation(v_trip,null,'member',7);
  if v_invitation_id is null or v_invite_token is null or v_invite_code is null then
    raise exception 'TEST FAILED: owner could not create the revocation-test invitation';
  end if;
  perform public.revoke_trip_invitation(v_invitation_id);
  select status into v_status
  from public.trip_invitations where id=v_invitation_id and trip_id=v_trip;
  if v_status<>'revoked' then
    raise exception 'TEST FAILED: owner revocation did not mark the invitation revoked';
  end if;
  perform set_config('travelmate.invitation_revoked_id',v_invitation_id::text,true);
  perform set_config('travelmate.invitation_revoked_token',v_invite_token,true);

  select invitation_id,invite_token,invite_code,expires_at
    into v_invitation_id,v_invite_token,v_invite_code,v_expires_at
  from public.create_trip_invitation(
    v_trip,'travelmate-authz-3@example.com','member',7
  );
  if v_invitation_id is null or v_invite_token is null or v_invite_code is null then
    raise exception 'TEST FAILED: owner could not create the active-member invitation';
  end if;
  perform set_config('travelmate.invitation_active_member_id',v_invitation_id::text,true);
  perform set_config('travelmate.invitation_active_member_token',v_invite_token,true);

  select invitation_id,invite_token,invite_code,expires_at
    into v_invitation_id,v_invite_token,v_invite_code,v_expires_at
  from public.create_trip_invitation(
    v_trip,'travelmate-authz-5@example.com','member',7
  );
  if v_invitation_id is null or v_invite_token is null or v_invite_code is null then
    raise exception 'TEST FAILED: owner could not create the invitation-code test invite';
  end if;
  perform set_config('travelmate.invitation_code_id',v_invitation_id::text,true);
  perform set_config('travelmate.invitation_code',v_invite_code,true);

  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_admin::text,'role','authenticated')::text,true);
  select invitation_id,invite_token,invite_code,expires_at
    into v_invitation_id,v_invite_token,v_invite_code,v_expires_at
  from public.create_trip_invitation(v_trip,null,'member',7);
  if v_invitation_id is null or v_invite_token is null or v_invite_code is null then
    raise exception 'TEST FAILED: admin with invite_members permission could not invite a member';
  end if;
  select offered_role into v_offered_role
  from public.trip_invitations where id=v_invitation_id and trip_id=v_trip;
  if v_offered_role<>'member' then
    raise exception 'TEST FAILED: admin-created invitation did not retain the requested member role';
  end if;

  select count(*) into v_rows_before
  from public.trip_invitations where trip_id=v_trip;
  begin
    perform 1 from public.create_trip_invitation(v_trip,null,'admin',7);
    raise exception 'TEST FAILED: admin unexpectedly created an admin invitation';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Only the owner may invite an admin' then
      raise;
    end if;
  end;
  select count(*) into v_rows
  from public.trip_invitations where trip_id=v_trip;
  if v_rows<>v_rows_before then
    raise exception 'TEST FAILED: rejected admin-role invitation changed invitation rows';
  end if;

  perform set_config('request.jwt.claim.sub',v_member::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_member::text,'role','authenticated')::text,true);
  begin
    perform 1 from public.create_trip_invitation(v_trip,null,'member',7);
    raise exception 'TEST FAILED: ordinary member unexpectedly created an invitation';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Not authorized to invite members' then
      raise;
    end if;
  end;

  perform set_config('request.jwt.claim.sub',v_unrelated::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_unrelated::text,'role','authenticated')::text,true);
  begin
    perform 1 from public.create_trip_invitation(v_trip,null,'member',7);
    raise exception 'TEST FAILED: unrelated user unexpectedly created an invitation';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Not authorized to invite members' then
      raise;
    end if;
  end;

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);
  perform public.update_member_permission(v_admin_member,'invite_members',false,true);

  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_admin::text,'role','authenticated')::text,true);
  begin
    perform public.revoke_trip_invitation(v_valid_id);
    raise exception 'TEST FAILED: admin without invite_members permission revoked another user invitation';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Invitation not found or not authorized' then
      raise;
    end if;
  end;

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);
  select status into v_status
  from public.trip_invitations where id=v_valid_id and trip_id=v_trip;
  if v_status<>'pending' then
    raise exception 'TEST FAILED: unauthorized admin attempt changed invitation status';
  end if;
  perform public.update_member_permission(v_admin_member,'invite_members',true,false);

  perform set_config('request.jwt.claim.sub',v_member::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_member::text,'role','authenticated')::text,true);
  begin
    perform public.revoke_trip_invitation(v_valid_id);
    raise exception 'TEST FAILED: ordinary member revoked another user invitation';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Invitation not found or not authorized' then
      raise;
    end if;
  end;

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);
  select status into v_status
  from public.trip_invitations where id=v_valid_id and trip_id=v_trip;
  if v_status<>'pending' then
    raise exception 'TEST FAILED: unauthorized member attempt changed invitation status';
  end if;
end
$invitation_creation$;

reset role;

do $expire_invitation$
declare
  v_invitation_id uuid:=current_setting('travelmate.invitation_expired_id')::uuid;
  v_rows integer;
begin
  update public.trip_invitations
  set expires_at=now()-interval '1 second'
  where id=v_invitation_id and status='pending';
  get diagnostics v_rows=row_count;
  if v_rows<>1 then
    raise exception 'TEST FAILED: could not prepare the pending invitation for expiry testing';
  end if;
end
$expire_invitation$;

set local role authenticated;

do $invitation_acceptance$
declare
  v_owner uuid:=current_setting('travelmate.invitation_owner')::uuid;
  v_admin uuid:=current_setting('travelmate.invitation_admin')::uuid;
  v_member uuid:=current_setting('travelmate.invitation_member')::uuid;
  v_removed uuid:=current_setting('travelmate.invitation_removed')::uuid;
  v_unrelated uuid:=current_setting('travelmate.invitation_unrelated')::uuid;
  v_trip uuid:=current_setting('travelmate.invitation_trip')::uuid;
  v_other_trip uuid:=current_setting('travelmate.invitation_other_trip')::uuid;
  v_owner_member uuid:=current_setting('travelmate.invitation_owner_member')::uuid;
  v_admin_member uuid:=current_setting('travelmate.invitation_admin_member')::uuid;
  v_member_row uuid:=current_setting('travelmate.invitation_member_row')::uuid;
  v_removed_member uuid:=current_setting('travelmate.invitation_removed_member')::uuid;
  v_valid_id uuid:=current_setting('travelmate.invitation_valid_id')::uuid;
  v_valid_token text:=current_setting('travelmate.invitation_valid_token');
  v_code_id uuid:=current_setting('travelmate.invitation_code_id')::uuid;
  v_invitation_code text:=current_setting('travelmate.invitation_code');
  v_expired_id uuid:=current_setting('travelmate.invitation_expired_id')::uuid;
  v_expired_token text:=current_setting('travelmate.invitation_expired_token');
  v_revoked_id uuid:=current_setting('travelmate.invitation_revoked_id')::uuid;
  v_revoked_token text:=current_setting('travelmate.invitation_revoked_token');
  v_active_member_token text:=current_setting('travelmate.invitation_active_member_token');
  v_accepted boolean;
  v_outcome text;
  v_returned_trip uuid;
  v_status text;
  v_accepted_by uuid;
  v_rows integer;
begin
  perform set_config('request.jwt.claim.sub',v_unrelated::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_unrelated::text,'role','authenticated')::text,true);
  select accepted,outcome,trip_id
    into v_accepted,v_outcome,v_returned_trip
  from public.accept_trip_invitation(v_valid_token);
  if v_accepted is distinct from false
    or v_outcome is distinct from 'invalid_or_expired'
    or v_returned_trip is not null then
    raise exception 'TEST FAILED: invitation email matching did not reject the wrong account safely';
  end if;

  select accepted,outcome,trip_id
    into v_accepted,v_outcome,v_returned_trip
  from public.accept_trip_invitation(v_invitation_code);
  if v_accepted is distinct from true
    or v_outcome is distinct from 'accepted'
    or v_returned_trip is distinct from v_trip then
    raise exception 'TEST FAILED: invitee could not accept an invitation using its invitation code';
  end if;
  select count(*) into v_rows
  from public.trip_members
  where trip_id=v_trip and user_id=v_unrelated
    and status='active' and role='member';
  if v_rows<>1 then
    raise exception 'TEST FAILED: code acceptance did not create one member-level membership on the invitation trip';
  end if;
  select count(*) into v_rows
  from public.trip_members where trip_id=v_trip and user_id=v_unrelated;
  if v_rows<>1 then
    raise exception 'TEST FAILED: code acceptance created a duplicate membership';
  end if;

  perform set_config('request.jwt.claim.sub',v_removed::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_removed::text,'role','authenticated')::text,true);
  select accepted,outcome,trip_id
    into v_accepted,v_outcome,v_returned_trip
  from public.accept_trip_invitation(v_valid_token);
  if v_accepted is distinct from true
    or v_outcome is distinct from 'accepted'
    or v_returned_trip is distinct from v_trip then
    raise exception 'TEST FAILED: invited removed user could not accept the valid invitation for its trip';
  end if;

  select count(*) into v_rows
  from public.trip_members
  where id=v_removed_member and trip_id=v_trip and user_id=v_removed
    and status='active' and role='member' and removed_at is null;
  if v_rows<>1 then
    raise exception 'TEST FAILED: acceptance did not reactivate the existing member at the invitation role';
  end if;
  select count(*) into v_rows
  from public.trip_members where trip_id=v_trip and user_id=v_removed;
  if v_rows<>1 then
    raise exception 'TEST FAILED: acceptance created a duplicate membership for the invitee';
  end if;
  select count(*) into v_rows
  from public.trip_member_permissions where trip_member_id=v_removed_member;
  if v_rows<>0 then
    raise exception 'TEST FAILED: reactivation retained stale member permission overrides';
  end if;

  select count(*) into v_rows
  from public.trip_members
  where trip_id=v_other_trip and user_id=v_removed;
  if v_rows<>0 then
    raise exception 'TEST FAILED: invitation acceptance created membership in a different trip';
  end if;

  select accepted,outcome,trip_id
    into v_accepted,v_outcome,v_returned_trip
  from public.accept_trip_invitation(v_valid_token);
  if v_accepted is distinct from false
    or v_outcome is distinct from 'invalid_or_expired'
    or v_returned_trip is not null then
    raise exception 'TEST FAILED: already accepted invitation was not rejected on reuse';
  end if;

  perform set_config('request.jwt.claim.sub',v_member::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_member::text,'role','authenticated')::text,true);
  select accepted,outcome,trip_id
    into v_accepted,v_outcome,v_returned_trip
  from public.accept_trip_invitation(v_expired_token);
  if v_accepted is distinct from false
    or v_outcome is distinct from 'invalid_or_expired'
    or v_returned_trip is not null then
    raise exception 'TEST FAILED: expired invitation was accepted or returned an unsafe outcome';
  end if;

  select accepted,outcome,trip_id
    into v_accepted,v_outcome,v_returned_trip
  from public.accept_trip_invitation(v_revoked_token);
  if v_accepted is distinct from false
    or v_outcome is distinct from 'invalid_or_expired'
    or v_returned_trip is not null then
    raise exception 'TEST FAILED: revoked invitation was accepted or returned an unsafe outcome';
  end if;

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);
  select accepted,outcome,trip_id
    into v_accepted,v_outcome,v_returned_trip
  from public.accept_trip_invitation('unknown-invitation-token-for-test');
  if v_accepted is distinct from false
    or v_outcome is distinct from 'invalid_or_expired'
    or v_returned_trip is not null then
    raise exception 'TEST FAILED: unknown invitation token was not handled safely';
  end if;

  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_admin::text,'role','authenticated')::text,true);
  select accepted,outcome,trip_id
    into v_accepted,v_outcome,v_returned_trip
  from public.accept_trip_invitation(null);
  if v_accepted is distinct from false
    or v_outcome is distinct from 'invalid_or_expired'
    or v_returned_trip is not null then
    raise exception 'TEST FAILED: null invitation token was not handled safely';
  end if;

  perform set_config('request.jwt.claim.sub',v_member::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_member::text,'role','authenticated')::text,true);
  select accepted,outcome,trip_id
    into v_accepted,v_outcome,v_returned_trip
  from public.accept_trip_invitation(v_active_member_token);
  if v_accepted is distinct from false
    or v_outcome is distinct from 'already_member'
    or v_returned_trip is distinct from v_trip then
    raise exception 'TEST FAILED: active member invitation did not return the documented already_member outcome';
  end if;
  select count(*) into v_rows
  from public.trip_members where trip_id=v_trip and user_id=v_member;
  if v_rows<>1 then
    raise exception 'TEST FAILED: accepting an invitation for an active member created a duplicate membership';
  end if;

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);
  select status,accepted_by into v_status,v_accepted_by
  from public.trip_invitations where id=v_valid_id;
  if not found or v_status<>'accepted' or v_accepted_by<>v_removed then
    raise exception 'TEST FAILED: successful acceptance did not persist the accepted invitation and invitee';
  end if;
  select status,accepted_by into v_status,v_accepted_by
  from public.trip_invitations where id=v_code_id;
  if not found or v_status<>'accepted' or v_accepted_by<>v_unrelated then
    raise exception 'TEST FAILED: invitation-code acceptance did not persist the accepted invitation and invitee';
  end if;
  select status into v_status
  from public.trip_invitations where id=v_expired_id;
  if v_status<>'expired' then
    raise exception 'TEST FAILED: expired invitation was not transitioned to expired status';
  end if;
  select status into v_status
  from public.trip_invitations where id=v_revoked_id;
  if v_status<>'revoked' then
    raise exception 'TEST FAILED: revoked invitation status changed during attempted acceptance';
  end if;

  select count(*) into v_rows from public.trips where id=v_trip;
  if v_rows<>1 then raise exception 'TEST FAILED: owner lost trip access during invitation operations'; end if;
  select count(*) into v_rows from public.trip_members
  where id=v_owner_member and role='owner' and status='active';
  if v_rows<>1 then raise exception 'TEST FAILED: invitation operations changed the owner membership'; end if;

  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_admin::text,'role','authenticated')::text,true);
  select count(*) into v_rows from public.trips where id=v_trip;
  if v_rows<>1 then raise exception 'TEST FAILED: admin lost trip access during invitation operations'; end if;
  select count(*) into v_rows from public.trip_members
  where id=v_admin_member and role='admin' and status='active';
  if v_rows<>1 then raise exception 'TEST FAILED: invitation operations changed the admin membership'; end if;

  perform set_config('request.jwt.claim.sub',v_member::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_member::text,'role','authenticated')::text,true);
  select count(*) into v_rows from public.trips where id=v_trip;
  if v_rows<>1 then raise exception 'TEST FAILED: active member lost trip access during invitation operations'; end if;
  select count(*) into v_rows from public.trip_members
  where id=v_member_row and role='member' and status='active';
  if v_rows<>1 then raise exception 'TEST FAILED: invitation operations changed the active member membership'; end if;
end
$invitation_acceptance$;

reset role;
rollback;
