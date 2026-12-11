-- TravelMate baseline v3.2 authorization and RPCs. SECURITY DEFINER functions pin search_path.
create or replace function public.is_trip_member(p_trip_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.trip_members m where m.trip_id=p_trip_id and m.user_id=auth.uid() and m.status='active'); $$;
create or replace function public.is_trip_owner(p_trip_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.trip_members m where m.trip_id=p_trip_id and m.user_id=auth.uid() and m.role='owner' and m.status='active'); $$;
create or replace function public.has_trip_permission(p_trip_id uuid,p_permission_key text)
returns boolean language sql stable security definer set search_path='' as $$
 with member_row as (
  select m.id,m.role,t.status
  from public.trip_members m join public.trips t on t.id=m.trip_id
  where m.trip_id=p_trip_id and m.user_id=auth.uid() and m.status='active'
 ), decisions as (
  select m.role,m.status,
   coalesce((select mp.granted from public.trip_member_permissions mp where mp.trip_member_id=m.id and mp.permission_key='view_trip' and mp.is_overridden),
    (select rp.granted from public.trip_role_permissions rp where rp.trip_id=p_trip_id and rp.role=m.role and rp.permission_key='view_trip'),false) as can_view,
   coalesce((select mp.granted from public.trip_member_permissions mp where mp.trip_member_id=m.id and mp.permission_key='view_expenses' and mp.is_overridden),
    (select rp.granted from public.trip_role_permissions rp where rp.trip_id=p_trip_id and rp.role=m.role and rp.permission_key='view_expenses'),false) as can_view_expenses,
   coalesce((select mp.granted from public.trip_member_permissions mp where mp.trip_member_id=m.id and mp.permission_key=p_permission_key and mp.is_overridden),
    (select rp.granted from public.trip_role_permissions rp where rp.trip_id=p_trip_id and rp.role=m.role and rp.permission_key=p_permission_key),false) as allowed
  from member_row m
 )
 select coalesce((select case
  when auth.uid() is null then false
  when p_permission_key is null then false
  when status='archived' and p_permission_key not in ('view_trip','view_expenses') then false
  when role='owner' then true
  when not can_view then false
  when p_permission_key='manage_settlements' and not can_view_expenses then false
  else allowed end from decisions),false); $$;

create or replace function public.can_view_profile_photo(p_owner_path text)
returns boolean language plpgsql stable security definer set search_path='' as $$
declare
 v_requester uuid:=auth.uid();
 v_owner uuid;
begin
 if v_requester is null or p_owner_path is null
    or p_owner_path !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
  return false;
 end if;

 v_owner:=p_owner_path::uuid;
 if not exists(select 1 from public.profiles p where p.id=v_owner) then return false; end if;
 if v_owner=v_requester then return true; end if;

 return exists(
  select 1
  from public.trip_members mine
  join public.trip_members theirs on theirs.trip_id=mine.trip_id
  join public.trips t on t.id=mine.trip_id
  where mine.user_id=v_requester and mine.status='active'
   and theirs.user_id=v_owner and theirs.status='active'
   and t.status in ('planning','active','completed')
   and public.has_trip_permission(t.id,'view_trip')
 );
end; $$;
alter function public.can_view_profile_photo(text) owner to postgres;

create or replace function public.can_manage_all_place_links(p_place_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select not exists(
  select 1 from public.trip_places tp
  where tp.place_id=p_place_id and not public.has_trip_permission(tp.trip_id,'manage_places')
 ); $$;

alter table public.profiles enable row level security;
alter table public.trips enable row level security;
alter table public.trip_members enable row level security;
alter table public.trip_permissions enable row level security;
alter table public.trip_role_permissions enable row level security;
alter table public.trip_member_permissions enable row level security;
alter table public.trip_invitations enable row level security;
alter table public.invitation_attempts enable row level security;
alter table public.trip_activity_logs enable row level security;
alter table public.itinerary_days enable row level security;
alter table public.activities enable row level security;
alter table public.places enable row level security;
alter table public.trip_places enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_splits enable row level security;
alter table public.expense_settlements enable row level security;
alter table public.notifications enable row level security;

create policy profiles_select_self_or_tripmate on public.profiles for select to authenticated using(
 id=auth.uid() or public.can_view_profile_photo(id::text));
create policy profiles_update_self on public.profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid());
create policy private_profiles_select_self on public.private_profiles for select to authenticated using(user_id=auth.uid());
create policy private_profiles_insert_self on public.private_profiles for insert to authenticated with check(user_id=auth.uid());
create policy private_profiles_update_self on public.private_profiles for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy trips_select_member on public.trips for select to authenticated using(public.has_trip_permission(id,'view_trip'));
create policy trips_insert_self on public.trips for insert to authenticated with check(user_id=auth.uid() and created_by=auth.uid());
create policy trips_update_permission on public.trips for update to authenticated using(public.has_trip_permission(id,'edit_trip')) with check(public.has_trip_permission(id,'edit_trip') and user_id=created_by);
create policy trip_members_select_member on public.trip_members for select to authenticated using(public.has_trip_permission(trip_id,'view_trip'));
create policy trip_permissions_read on public.trip_permissions for select to authenticated using(true);
create policy trip_role_permissions_read on public.trip_role_permissions for select to authenticated using(public.has_trip_permission(trip_id,'view_trip'));
create policy trip_member_permissions_read on public.trip_member_permissions for select to authenticated using(exists(select 1 from public.trip_members m where m.id=trip_member_id and public.has_trip_permission(m.trip_id,'view_trip')));
create policy invitations_read_manager on public.trip_invitations for select to authenticated using(public.has_trip_permission(trip_id,'invite_members'));
create policy invitation_attempts_no_client on public.invitation_attempts for all to authenticated using(false) with check(false);
create policy activity_logs_read on public.trip_activity_logs for select to authenticated using(public.has_trip_permission(trip_id,'view_trip'));

create policy itinerary_days_select on public.itinerary_days for select to authenticated using(public.has_trip_permission(trip_id,'view_trip'));
create policy itinerary_days_insert on public.itinerary_days for insert to authenticated with check(public.has_trip_permission(trip_id,'edit_itinerary'));
create policy itinerary_days_update on public.itinerary_days for update to authenticated using(public.has_trip_permission(trip_id,'edit_itinerary')) with check(public.has_trip_permission(trip_id,'edit_itinerary'));
create policy itinerary_days_delete on public.itinerary_days for delete to authenticated using(public.has_trip_permission(trip_id,'delete_itinerary'));
create policy activities_select on public.activities for select to authenticated using(public.has_trip_permission(trip_id,'view_trip'));
create policy activities_insert on public.activities for insert to authenticated with check(public.has_trip_permission(trip_id,'edit_itinerary') and (created_by is null or created_by=auth.uid()));
create policy activities_update on public.activities for update to authenticated using(public.has_trip_permission(trip_id,'edit_itinerary')) with check(public.has_trip_permission(trip_id,'edit_itinerary'));
create policy activities_delete on public.activities for delete to authenticated using(public.has_trip_permission(trip_id,'delete_itinerary'));

create policy places_select on public.places for select to authenticated using(
 (user_id=auth.uid() and trip_id is null and not exists(select 1 from public.trip_places tp where tp.place_id=places.id))
 or (trip_id is not null and public.has_trip_permission(trip_id,'view_trip'))
 or exists(select 1 from public.trip_places tp where tp.place_id=places.id and public.has_trip_permission(tp.trip_id,'view_trip')));
create policy places_insert on public.places for insert to authenticated with check(user_id=auth.uid() and (trip_id is null or public.has_trip_permission(trip_id,'manage_places')));
create policy places_update on public.places for update to authenticated using(
 (user_id=auth.uid() and trip_id is null and not exists(select 1 from public.trip_places tp where tp.place_id=places.id))
 or ((trip_id is not null or exists(select 1 from public.trip_places tp where tp.place_id=places.id))
  and (trip_id is null or public.has_trip_permission(trip_id,'manage_places'))
  and public.can_manage_all_place_links(places.id)))
 with check(
  (user_id=auth.uid() and trip_id is null and not exists(select 1 from public.trip_places tp where tp.place_id=places.id))
  or ((trip_id is not null or exists(select 1 from public.trip_places tp where tp.place_id=places.id))
   and (trip_id is null or public.has_trip_permission(trip_id,'manage_places'))
   and public.can_manage_all_place_links(places.id)));
create policy places_delete on public.places for delete to authenticated using(user_id=auth.uid() and trip_id is null and not exists(select 1 from public.trip_places tp where tp.place_id=places.id));
create policy trip_places_select on public.trip_places for select to authenticated using(public.has_trip_permission(trip_id,'view_trip'));

create policy expenses_select on public.expenses for select to authenticated using(public.has_trip_permission(trip_id,'view_expenses'));
create policy expense_splits_select on public.expense_splits for select to authenticated using(exists(select 1 from public.expenses e where e.id=expense_id and public.has_trip_permission(e.trip_id,'view_expenses')));
create policy settlements_select on public.expense_settlements for select to authenticated using(public.has_trip_permission(trip_id,'view_expenses'));
create policy notifications_select_self on public.notifications for select to authenticated
 using(user_id=auth.uid() and (trip_id is null or public.has_trip_permission(trip_id,'view_trip')));
create policy notifications_update_self on public.notifications for update to authenticated
 using(user_id=auth.uid() and (trip_id is null or public.has_trip_permission(trip_id,'view_trip')))
 with check(user_id=auth.uid() and (trip_id is null or public.has_trip_permission(trip_id,'view_trip')));
create policy notifications_delete_self on public.notifications for delete to authenticated
 using(user_id=auth.uid() and (trip_id is null or public.has_trip_permission(trip_id,'view_trip')));

-- Explicit grants. Financial rows/splits/settlements are writable only through RPCs.
grant usage on schema public to authenticated;
revoke all on public.profiles,public.private_profiles,public.trips,public.trip_members,public.trip_permissions,public.trip_role_permissions,public.trip_member_permissions,
 public.trip_invitations,public.invitation_attempts,public.trip_activity_logs,public.itinerary_days,public.activities,public.places,
 public.trip_places,public.expenses,public.expense_splits,public.expense_settlements,public.notifications from public,anon,authenticated;
grant select on public.profiles to authenticated;
grant update(full_name,avatar_path,bio,home_city) on public.profiles to authenticated;
grant select on public.private_profiles to authenticated;
grant insert(user_id,phone) on public.private_profiles to authenticated;
grant update(phone) on public.private_profiles to authenticated;
grant select on public.trips to authenticated;
grant insert(user_id,title,destination,country,start_date,end_date,travelers,estimated_budget,currency,description,cover_image_url) on public.trips to authenticated;
grant update(title,destination,country,start_date,end_date,travelers,estimated_budget,currency,description,cover_image_url)
 on public.trips to authenticated;
grant select on public.trip_members,public.trip_permissions,public.trip_role_permissions,public.trip_member_permissions,public.trip_invitations,public.trip_activity_logs to authenticated;
grant select,delete on public.itinerary_days to authenticated;
grant insert(trip_id,day_number,date,title,notes,sort_order) on public.itinerary_days to authenticated;
grant update(day_number,date,title,notes,sort_order) on public.itinerary_days to authenticated;
grant select,delete on public.activities to authenticated;
grant insert(itinerary_day_id,title,description,location,latitude,longitude,start_time,end_time,estimated_cost,currency_code,sort_order)
 on public.activities to authenticated;
grant update(itinerary_day_id,title,description,location,latitude,longitude,start_time,end_time,estimated_cost,currency_code,sort_order)
 on public.activities to authenticated;
grant select,delete on public.places to authenticated;
grant insert(user_id,trip_id,name,description,location,address,latitude,longitude,category,external_place_id,image_url,is_saved,is_visited,is_favorite,metadata)
 on public.places to authenticated;
grant update(name,description,location,address,latitude,longitude,category,external_place_id,image_url,is_saved,is_visited,is_favorite,metadata)
 on public.places to authenticated;
grant select on public.trip_places to authenticated;
grant select on public.expenses,public.expense_splits,public.expense_settlements to authenticated;
grant select,delete on public.notifications to authenticated;
grant update(is_read,read_at) on public.notifications to authenticated;

-- Profile repair RPC supports the legacy authService upsert fallback without broad profile INSERT.
create or replace function public.require_active_trip(p_trip_id uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.trips where id=p_trip_id and status<>'archived' for update;
 if not found then raise exception 'Trip not found or archived'; end if;
end; $$;

create or replace function public.guard_trip_content_mutation()
returns trigger language plpgsql security definer set search_path='' as $$
declare v_trip_ids uuid[]:=array[]::uuid[]; v_trip uuid; v_day_trip uuid; v_permission text;
 v_place_id uuid; v_place_user uuid; v_place_trip uuid; v_was_trip_linked boolean:=false;
begin
 if tg_table_name='itinerary_days' then
  if tg_op<>'INSERT' then v_trip_ids:=array_append(v_trip_ids,old.trip_id); end if;
  if tg_op<>'DELETE' then v_trip_ids:=array_append(v_trip_ids,new.trip_id); end if;
 elsif tg_table_name='activities' then
  if tg_op<>'INSERT' then v_trip_ids:=array_append(v_trip_ids,old.trip_id); end if;
  if tg_op<>'DELETE' then
   select trip_id into v_day_trip from public.itinerary_days where id=new.itinerary_day_id;
   v_trip_ids:=array_append(v_trip_ids,v_day_trip);
  end if;
 else
  if tg_op<>'INSERT' then
   v_trip_ids:=array_append(v_trip_ids,old.trip_id);
   v_was_trip_linked:=old.trip_id is not null;
   select v_trip_ids||coalesce(array_agg(tp.trip_id),array[]::uuid[]) into v_trip_ids
   from public.trip_places tp where tp.place_id=old.id;
  end if;
  if tg_op<>'DELETE' then
   v_trip_ids:=array_append(v_trip_ids,new.trip_id);
   select v_trip_ids||coalesce(array_agg(tp.trip_id),array[]::uuid[]) into v_trip_ids
   from public.trip_places tp where tp.place_id=new.id;
  end if;
 end if;
 v_permission:=case when tg_table_name='places' then 'manage_places'
  when tg_op='DELETE' then 'delete_itinerary' else 'edit_itinerary' end;
 for v_trip in select distinct x from unnest(v_trip_ids) as ids(x) where x is not null order by x loop
  perform public.require_active_trip(v_trip);
  if not public.has_trip_permission(v_trip,v_permission) then raise exception 'Not authorized to modify trip content'; end if;
 end loop;
 if tg_table_name='places' then
  if tg_op='DELETE' then
   v_place_id:=old.id; v_place_user:=old.user_id; v_place_trip:=old.trip_id;
  else
   v_place_id:=new.id; v_place_user:=new.user_id; v_place_trip:=new.trip_id;
  end if;
  if v_place_trip is null and not v_was_trip_linked
   and not exists(select 1 from public.trip_places tp where tp.place_id=v_place_id)
   and v_place_user is distinct from auth.uid() then
   raise exception 'Only the personal place owner may modify an unlinked place';
  end if;
 end if;
 if tg_op='DELETE' then return old; else return new; end if;
end; $$;

create trigger itinerary_days_guard_mutation before insert or update or delete on public.itinerary_days
for each row execute function public.guard_trip_content_mutation();
create trigger activities_guard_mutation before insert or update or delete on public.activities
for each row execute function public.guard_trip_content_mutation();
create trigger places_guard_mutation before insert or update or delete on public.places
for each row execute function public.guard_trip_content_mutation();

create or replace function public.link_personal_place_to_trip(p_place_id uuid,p_trip_id uuid,p_notes text default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_place public.places%rowtype; v_id uuid;
begin
 if v_user is null then raise exception 'Authentication required'; end if;
 select * into v_place from public.places where id=p_place_id for update;
 if not found or v_place.user_id<>v_user or v_place.trip_id is not null then raise exception 'Personal place not found'; end if;
 perform public.require_active_trip(p_trip_id);
 if not public.has_trip_permission(p_trip_id,'manage_places') then raise exception 'Not authorized to share places'; end if;
 insert into public.trip_places(trip_id,place_id,added_by,notes) values(p_trip_id,p_place_id,v_user,p_notes) returning id into v_id;
 return v_id;
end; $$;

create or replace function public.unlink_place_from_trip(p_trip_place_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare v_trip uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select trip_id into v_trip from public.trip_places where id=p_trip_place_id;
 if v_trip is null then raise exception 'Shared place not found'; end if;
 perform public.require_active_trip(v_trip);
 if not public.has_trip_permission(v_trip,'manage_places') then raise exception 'Not authorized to remove shared places'; end if;
 delete from public.trip_places where id=p_trip_place_id;
end; $$;

create or replace function public.unlink_legacy_trip_place(p_place_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare v_place public.places%rowtype;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select * into v_place from public.places where id=p_place_id for update;
 if not found or v_place.trip_id is null then raise exception 'Trip place not found'; end if;
 perform public.require_active_trip(v_place.trip_id);
 if not public.has_trip_permission(v_place.trip_id,'manage_places') then raise exception 'Not authorized to remove trip place'; end if;
 update public.places set trip_id=null where id=p_place_id;
end; $$;

create or replace function public.ensure_my_profile(p_full_name text default null)
returns void language plpgsql security definer set search_path='' as $$
declare v_full_name text;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 v_full_name:=nullif(btrim(p_full_name),'');
 if v_full_name is null then
  if not exists(
   select 1 from public.profiles
   where id=auth.uid() and nullif(btrim(full_name),'') is not null
  ) then
   raise exception 'Full name is required';
  end if;
 else
  insert into public.profiles(id,full_name) values(auth.uid(),v_full_name)
  on conflict(id) do update set
   full_name=coalesce(nullif(btrim(public.profiles.full_name),''),excluded.full_name);
 end if;
end; $$;

-- Archive instead of deleting. Related data and audit/financial history remain intact.
create or replace function public.archive_trip(p_trip_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=auth.uid();
begin
 if v_actor is null then raise exception 'Authentication required'; end if;
 perform public.require_active_trip(p_trip_id);
 if not public.is_trip_owner(p_trip_id) then raise exception 'Only the trip owner can archive this trip'; end if;
 update public.trips set status='archived',archived_at=now() where id=p_trip_id;
 with revoked as (
  update public.trip_invitations as i set status='revoked'
  where i.trip_id=p_trip_id and i.status='pending'
  returning i.id
 )
 insert into public.trip_activity_logs(trip_id,actor_user_id,action,entity_type,entity_id,metadata)
 select p_trip_id,v_actor,'invitation.revoked','invitation',id,jsonb_build_object('reason','trip_archived') from revoked;
 insert into public.trip_activity_logs(trip_id,actor_user_id,action,entity_type,entity_id) values(p_trip_id,v_actor,'trip.archived','trip',p_trip_id);
end; $$;

create or replace function public.update_member_permission(p_trip_member_id uuid,p_permission_key text,p_granted boolean,p_is_overridden boolean default true)
returns void language plpgsql security definer set search_path='' as $$
declare v_trip uuid; v_actor uuid:=auth.uid(); v_old jsonb; v_new jsonb;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select trip_id into v_trip from public.trip_members where id=p_trip_member_id;
 if v_trip is null then raise exception 'Member not found'; end if;
 perform public.require_active_trip(v_trip);
 select trip_id into v_trip from public.trip_members where id=p_trip_member_id and status='active';
 if v_trip is null or not public.is_trip_owner(v_trip) then raise exception 'Only the owner can manage member permissions'; end if;
 if p_permission_key is null or p_granted is null or p_is_overridden is null then raise exception 'Invalid member permission'; end if;
 if not exists(select 1 from public.trip_permissions where permission_key=p_permission_key) then raise exception 'Unknown permission'; end if;
 select to_jsonb(mp) into v_old from public.trip_member_permissions mp
 where mp.trip_member_id=p_trip_member_id and mp.permission_key=p_permission_key;
 if p_is_overridden then
  insert into public.trip_member_permissions(trip_member_id,permission_key,granted,is_overridden,updated_by)
  values(p_trip_member_id,p_permission_key,p_granted,true,v_actor)
  on conflict(trip_member_id,permission_key) do update set granted=excluded.granted,is_overridden=true,updated_by=v_actor,updated_at=now();
 else
  delete from public.trip_member_permissions where trip_member_id=p_trip_member_id and permission_key=p_permission_key;
 end if;
 select to_jsonb(mp) into v_new from public.trip_member_permissions mp
 where mp.trip_member_id=p_trip_member_id and mp.permission_key=p_permission_key;
 insert into public.trip_activity_logs(trip_id,actor_user_id,action,entity_type,entity_id,metadata,old_values,new_values)
 values(v_trip,v_actor,'permission.updated','trip_member',p_trip_member_id,
  jsonb_build_object('permission',p_permission_key,'override',p_is_overridden,'granted',p_granted),v_old,v_new);
end; $$;

create or replace function public.update_trip_role_default(p_trip_id uuid,p_role text,p_permission_key text,p_granted boolean)
returns void language plpgsql security definer set search_path='' as $$
declare v_old jsonb; v_new jsonb;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 perform public.require_active_trip(p_trip_id);
 if not public.is_trip_owner(p_trip_id) then raise exception 'Only the owner can change role defaults'; end if;
 if p_role is null or p_role not in ('admin','member') or p_permission_key is null or p_granted is null
  or not exists(select 1 from public.trip_permissions where permission_key=p_permission_key) then
  raise exception 'Invalid role or permission';
 end if;
 select to_jsonb(rp) into v_old from public.trip_role_permissions rp
 where rp.trip_id=p_trip_id and rp.role=p_role and rp.permission_key=p_permission_key;
 update public.trip_role_permissions set granted=p_granted,updated_by=auth.uid(),updated_at=now() where trip_id=p_trip_id and role=p_role and permission_key=p_permission_key;
 select to_jsonb(rp) into v_new from public.trip_role_permissions rp
 where rp.trip_id=p_trip_id and rp.role=p_role and rp.permission_key=p_permission_key;
 insert into public.trip_activity_logs(trip_id,actor_user_id,action,entity_type,entity_id,metadata,old_values,new_values)
 values(p_trip_id,auth.uid(),'role_permission.updated','trip',p_trip_id,
  jsonb_build_object('role',p_role,'permission',p_permission_key,'granted',p_granted),v_old,v_new);
end; $$;

create or replace function public.transfer_trip_ownership(p_trip_id uuid,p_new_owner_user_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=auth.uid(); v_old jsonb; v_new jsonb;
begin
 if v_actor is null then raise exception 'Authentication required'; end if;
 perform public.require_active_trip(p_trip_id);
 if not public.is_trip_owner(p_trip_id) then raise exception 'Only the current owner can transfer ownership'; end if;
 if p_new_owner_user_id is null or p_new_owner_user_id=v_actor then raise exception 'Choose another active member'; end if;
 if not exists(select 1 from public.trip_members where trip_id=p_trip_id and user_id=p_new_owner_user_id and status='active') then raise exception 'New owner must be an active member'; end if;
 select jsonb_build_object(
  'members',coalesce((select jsonb_agg(to_jsonb(m)) from public.trip_members m where m.trip_id=p_trip_id and m.user_id in (v_actor,p_new_owner_user_id)),'[]'::jsonb),
  'overrides',coalesce((select jsonb_agg(to_jsonb(mp)) from public.trip_member_permissions mp
   join public.trip_members m on m.id=mp.trip_member_id
   where m.trip_id=p_trip_id and m.user_id in (v_actor,p_new_owner_user_id)),'[]'::jsonb)
 ) into v_old;
 update public.trip_members set role='admin' where trip_id=p_trip_id and user_id=v_actor and status='active';
 update public.trip_members set role='owner' where trip_id=p_trip_id and user_id=p_new_owner_user_id and status='active';
 delete from public.trip_member_permissions where trip_member_id in (
  select id from public.trip_members where trip_id=p_trip_id and user_id in (v_actor,p_new_owner_user_id));
 select jsonb_build_object(
  'members',coalesce((select jsonb_agg(to_jsonb(m)) from public.trip_members m where m.trip_id=p_trip_id and m.user_id in (v_actor,p_new_owner_user_id)),'[]'::jsonb),
  'overrides',coalesce((select jsonb_agg(to_jsonb(mp)) from public.trip_member_permissions mp
   join public.trip_members m on m.id=mp.trip_member_id
   where m.trip_id=p_trip_id and m.user_id in (v_actor,p_new_owner_user_id)),'[]'::jsonb)
 ) into v_new;
 insert into public.trip_activity_logs(trip_id,actor_user_id,action,entity_type,entity_id,metadata,old_values,new_values)
 values(p_trip_id,v_actor,'ownership.transferred','trip',p_trip_id,jsonb_build_object('new_owner_user_id',p_new_owner_user_id),v_old,v_new);
end; $$;

create or replace function public.create_trip_invitation(p_trip_id uuid,p_email text default null,p_offered_role text default 'member',p_expires_in_days integer default 7)
returns table(invitation_id uuid,invite_token text,invite_code text,expires_at timestamptz)
language plpgsql security definer set search_path='' as $$
declare v_token text; v_code text; v_id uuid; v_exp timestamptz;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 perform public.require_active_trip(p_trip_id);
 if auth.uid() is null or not public.has_trip_permission(p_trip_id,'invite_members') then raise exception 'Not authorized to invite members'; end if;
 if p_offered_role is null or p_offered_role not in ('admin','member')
  or (p_offered_role='admin' and not public.is_trip_owner(p_trip_id)) then raise exception 'Only the owner may invite an admin'; end if;
 if p_expires_in_days is null or p_expires_in_days not between 1 and 30 then raise exception 'Invalid invitation expiry'; end if;
 if p_email is not null and length(trim(p_email))>320 then raise exception 'Invalid invitation email'; end if;
 with expired as (
  update public.trip_invitations as i set status='expired'
  where i.trip_id=p_trip_id and i.status='pending' and i.expires_at<=now()
  returning i.id
 )
 insert into public.trip_activity_logs(trip_id,actor_user_id,action,entity_type,entity_id)
 select p_trip_id,auth.uid(),'invitation.expired','invitation',id from expired;
 v_token:=encode(extensions.gen_random_bytes(32),'hex');
 v_code:=upper(encode(extensions.gen_random_bytes(12),'hex'));
 v_exp:=now()+make_interval(days=>p_expires_in_days);
 insert into public.trip_invitations(trip_id,invited_by,email,token_hash,invitation_code_hash,offered_role,expires_at)
 values(p_trip_id,auth.uid(),nullif(lower(trim(p_email)),''),encode(extensions.digest(v_token,'sha256'),'hex'),encode(extensions.digest(v_code,'sha256'),'hex'),p_offered_role,v_exp)
 returning id into v_id;
 insert into public.trip_activity_logs(trip_id,actor_user_id,action,entity_type,entity_id) values(p_trip_id,auth.uid(),'invitation.created','invitation',v_id);
 return query select v_id,v_token,v_code,v_exp;
end; $$;

create or replace function public.accept_trip_invitation(p_token_or_code text)
returns table(accepted boolean,outcome text,trip_id uuid)
language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_inv public.trip_invitations%rowtype; v_trip uuid; v_role text; v_hash text;
 v_status text; v_member public.trip_members%rowtype; v_attempt_count integer; v_has_member boolean;
 v_old_values jsonb; v_new_values jsonb;
begin
 if v_user is null then raise exception 'Authentication required'; end if;
 perform public.ensure_my_profile();
 perform 1 from public.profiles where id=v_user for update;
 delete from public.invitation_attempts where attempted_at < now()-interval '1 hour';
 insert into public.invitation_attempts(user_id) values(v_user);
 select count(*) into v_attempt_count from public.invitation_attempts
 where user_id=v_user and attempted_at>now()-interval '15 minutes';
 if v_attempt_count>10 then return query select false,'rate_limited',null::uuid; return; end if;
 if p_token_or_code is null or length(trim(p_token_or_code)) not between 1 and 256 then
  return query select false,'invalid_or_expired',null::uuid; return;
 end if;
 v_hash:=encode(extensions.digest(trim(p_token_or_code),'sha256'),'hex');
 select i.trip_id into v_trip from public.trip_invitations i
 where i.token_hash=v_hash or i.invitation_code_hash=v_hash limit 1;
 if not found then return query select false,'invalid_or_expired',null::uuid; return; end if;
 select status into v_status from public.trips where id=v_trip for update;
 if not found or v_status='archived' then return query select false,'invalid_or_expired',null::uuid; return; end if;
 select * into v_inv from public.trip_invitations where id=(
  select i.id from public.trip_invitations i where (i.token_hash=v_hash or i.invitation_code_hash=v_hash)
   and i.trip_id=v_trip limit 1
 ) for update;
 if not found then return query select false,'invalid_or_expired',null::uuid; return; end if;
 if v_inv.status='pending' and v_inv.expires_at<=now() then
  update public.trip_invitations set status='expired' where id=v_inv.id;
  insert into public.trip_activity_logs(trip_id,actor_user_id,action,entity_type,entity_id)
  values(v_trip,v_user,'invitation.expired','invitation',v_inv.id);
  return query select false,'invalid_or_expired',null::uuid; return;
 end if;
 if v_inv.status<>'pending' then return query select false,'invalid_or_expired',null::uuid; return; end if;
 if v_inv.email is not null and lower(v_inv.email) is distinct from (select lower(email) from auth.users where id=v_user) then
  return query select false,'invalid_or_expired',null::uuid; return;
 end if;
 select m.* into v_member from public.trip_members m where m.trip_id=v_trip and m.user_id=v_user;
 v_has_member:=found;
 if v_has_member and v_member.status='active' then return query select false,'already_member',v_trip; return; end if;
 if v_has_member and v_member.removed_at is not null and v_inv.created_at<=v_member.removed_at then
  return query select false,'invalid_or_expired',null::uuid; return;
 end if;
 v_trip:=v_inv.trip_id; v_role:=v_inv.offered_role;
 if v_has_member then
  v_old_values:=jsonb_build_object(
   'member',to_jsonb(v_member),
   'overrides',coalesce((select jsonb_agg(to_jsonb(mp)) from public.trip_member_permissions mp where mp.trip_member_id=v_member.id),'[]'::jsonb)
  );
  delete from public.trip_member_permissions where trip_member_id=v_member.id;
  update public.trip_members set role=v_role,status='active',joined_at=now(),removed_at=null,added_by=v_inv.invited_by where id=v_member.id;
 else
  insert into public.trip_members(trip_id,user_id,role,status,added_by)
  values(v_trip,v_user,v_role,'active',v_inv.invited_by);
 end if;
 select jsonb_build_object(
  'member',to_jsonb(m),
  'overrides',coalesce((select jsonb_agg(to_jsonb(mp)) from public.trip_member_permissions mp where mp.trip_member_id=m.id),'[]'::jsonb)
 ) into v_new_values from public.trip_members m where m.trip_id=v_trip and m.user_id=v_user;
 update public.trip_invitations set status='accepted',accepted_by=v_user,accepted_at=now() where id=v_inv.id;
 insert into public.trip_activity_logs(trip_id,actor_user_id,action,entity_type,entity_id,old_values,new_values)
 values(v_trip,v_user,'member.joined','trip_member',(select m.id from public.trip_members m where m.trip_id=v_trip and m.user_id=v_user),v_old_values,v_new_values);
 return query select true,'accepted',v_trip;
end; $$;

create or replace function public.revoke_trip_invitation(p_invitation_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare v_trip uuid;
begin
 select trip_id into v_trip from public.trip_invitations where id=p_invitation_id and status='pending';
 if v_trip is null then raise exception 'Invitation not found or not authorized'; end if;
 perform public.require_active_trip(v_trip);
 if not public.has_trip_permission(v_trip,'invite_members') then raise exception 'Invitation not found or not authorized'; end if;
 perform 1 from public.trip_invitations where id=p_invitation_id and status='pending' for update;
 if not found then raise exception 'Invitation not found or not authorized'; end if;
 update public.trip_invitations set status='revoked' where id=p_invitation_id;
 insert into public.trip_activity_logs(trip_id,actor_user_id,action,entity_type,entity_id) values(v_trip,auth.uid(),'invitation.revoked','invitation',p_invitation_id);
end; $$;

create or replace function public.remove_trip_member(p_trip_member_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare v_trip uuid; v_user uuid; v_role text; v_old jsonb; v_new jsonb;
begin
 select trip_id into v_trip from public.trip_members where id=p_trip_member_id;
 if v_trip is null then raise exception 'Member not found'; end if;
 perform public.require_active_trip(v_trip);
 select trip_id,user_id,role into v_trip,v_user,v_role from public.trip_members where id=p_trip_member_id and status='active' for update;
 if v_trip is null or v_role='owner' or v_user=auth.uid() then raise exception 'Member cannot be removed'; end if;
 if not public.has_trip_permission(v_trip,'remove_members') or (v_role='admin' and not public.is_trip_owner(v_trip)) then raise exception 'Not authorized to remove this member'; end if;
 select to_jsonb(m) into v_old from public.trip_members m where m.id=p_trip_member_id;
 update public.trip_members set status='removed',removed_at=now() where id=p_trip_member_id;
 select to_jsonb(m) into v_new from public.trip_members m where m.id=p_trip_member_id;
 insert into public.trip_activity_logs(trip_id,actor_user_id,action,entity_type,entity_id,old_values,new_values)
 values(v_trip,auth.uid(),'member.removed','trip_member',p_trip_member_id,v_old,v_new);
end; $$;

create or replace function public.leave_trip(p_trip_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare v_member public.trip_members%rowtype; v_old jsonb; v_new jsonb;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 perform public.require_active_trip(p_trip_id);
 select * into v_member from public.trip_members where trip_id=p_trip_id and user_id=auth.uid() and status='active' for update;
 if not found or v_member.role='owner' then raise exception 'Owner must transfer ownership before leaving'; end if;
 v_old:=to_jsonb(v_member);
 update public.trip_members set status='removed',removed_at=now() where id=v_member.id;
 select to_jsonb(m) into v_new from public.trip_members m where m.id=v_member.id;
 insert into public.trip_activity_logs(trip_id,actor_user_id,action,entity_type,entity_id,old_values,new_values)
 values(p_trip_id,auth.uid(),'member.left','trip_member',v_member.id,v_old,v_new);
end; $$;

create or replace function public.calculate_expense_splits(p_trip_id uuid,p_amount numeric,p_method text,p_splits jsonb)
returns table(user_id uuid,share_amount numeric,percentage numeric,shares numeric)
language plpgsql security definer set search_path='' as $$
declare v_count integer; v_total numeric; v_item jsonb; v_numeric numeric;
begin
 if p_amount is null then raise exception 'Expense amount is required'; end if;
 if lower(p_amount::text) in ('nan','infinity','-infinity') then raise exception 'Expense amount must be finite'; end if;
 if p_amount<=0 or p_amount>9999999999.99 or p_amount<>round(p_amount,2) then
  raise exception 'Expense amount must be positive, within range, and precise to cents';
 end if;
 if p_method is null or p_method not in ('equal','custom','percentage','shares')
  or p_splits is null or jsonb_typeof(p_splits) is distinct from 'array' then raise exception 'Invalid split details'; end if;
 v_count:=jsonb_array_length(p_splits);
 if v_count=0 or exists(select 1 from jsonb_array_elements(p_splits) as items(value)
  where jsonb_typeof(value)<>'object' or not (value ? 'user_id')) then
  raise exception 'Every split must identify a participant';
 end if;
 if (select count(distinct value->>'user_id') from jsonb_array_elements(p_splits) as items(value))<>v_count then
  raise exception 'A participant may appear only once in an expense split';
 end if;
 if exists(select 1 from jsonb_array_elements(p_splits) as items(value)
  where not exists(select 1 from public.trip_members m where m.trip_id=p_trip_id and m.user_id=(value->>'user_id')::uuid and m.status='active')) then
  raise exception 'Every split participant must be an active trip member';
 end if;

 for v_item in select value from jsonb_array_elements(p_splits) as items(value) loop
  if v_item ? 'share_amount' then
   if jsonb_typeof(v_item->'share_amount') not in ('number','string') or nullif(v_item->>'share_amount','') is null then
    raise exception 'Invalid share amount in split details';
   end if;
   v_numeric:=(v_item->>'share_amount')::numeric;
   if lower(v_numeric::text) in ('nan','infinity','-infinity') then raise exception 'Share amounts must be finite'; end if;
   if v_numeric<0 or v_numeric>9999999999.99 or v_numeric<>round(v_numeric,2) then
    raise exception 'Share amounts must be non-negative, within range, and precise to cents';
   end if;
  end if;
  if v_item ? 'percentage' then
   if jsonb_typeof(v_item->'percentage') not in ('number','string') or nullif(v_item->>'percentage','') is null then
    raise exception 'Invalid percentage in split details';
   end if;
   v_numeric:=(v_item->>'percentage')::numeric;
   if lower(v_numeric::text) in ('nan','infinity','-infinity') then raise exception 'Percentages must be finite'; end if;
   if v_numeric<0 or v_numeric>100 or v_numeric<>round(v_numeric,4) then
    raise exception 'Percentages must be between zero and one hundred with at most four decimals';
   end if;
  end if;
  if v_item ? 'shares' then
   if jsonb_typeof(v_item->'shares') not in ('number','string') or nullif(v_item->>'shares','') is null then
    raise exception 'Invalid share units in split details';
   end if;
   v_numeric:=(v_item->>'shares')::numeric;
   if lower(v_numeric::text) in ('nan','infinity','-infinity') then raise exception 'Share units must be finite'; end if;
   if v_numeric<0 or v_numeric>99999999.9999 or v_numeric<>round(v_numeric,4) then
    raise exception 'Share units must be non-negative, within range, and precise to four decimals';
   end if;
  end if;
 end loop;

 if p_method='equal' then
  return query
   with parts as (select (value->>'user_id')::uuid as uid from jsonb_array_elements(p_splits) as items(value)),
   calc as (
    select uid,floor(p_amount*100/count(*) over()) as base_cents,
     p_amount*100-floor(p_amount*100/count(*) over())*count(*) over() as extra_cents,
     row_number() over(order by uid) as rn
    from parts
   )
   select uid,((base_cents+case when rn<=extra_cents then 1 else 0 end)/100)::numeric(12,2),null::numeric,null::numeric
   from calc;
  return;
 elsif p_method='custom' then
  if exists(select 1 from jsonb_array_elements(p_splits) as items(value) where nullif(value->>'share_amount','') is null) then
   raise exception 'Custom splits require share amounts';
  end if;
  select sum(round((value->>'share_amount')::numeric,2)) into v_total
   from jsonb_array_elements(p_splits) as items(value);
  if v_total<>p_amount or exists(select 1 from jsonb_array_elements(p_splits) as items(value) where round((value->>'share_amount')::numeric,2)<0) then
   raise exception 'Custom split amounts must equal the expense total';
  end if;
  return query select (value->>'user_id')::uuid,round((value->>'share_amount')::numeric,2),null::numeric,null::numeric
   from jsonb_array_elements(p_splits) as items(value);
  return;
 elsif p_method='percentage' then
  if exists(select 1 from jsonb_array_elements(p_splits) as items(value) where nullif(value->>'percentage','') is null
   or (value->>'percentage')::numeric<0 or (value->>'percentage')::numeric>100
   or round((value->>'percentage')::numeric,4)<>(value->>'percentage')::numeric) then
   raise exception 'Percentages must be between zero and one hundred with at most four decimals';
  end if;
  select sum((value->>'percentage')::numeric) into v_total
   from jsonb_array_elements(p_splits) as items(value);
  if v_total<>100 then raise exception 'Percentage splits must total exactly 100'; end if;
  return query
   with parts as (select (value->>'user_id')::uuid as uid,(value->>'percentage')::numeric as pct
    from jsonb_array_elements(p_splits) as items(value)),
   calc as (
    select uid,pct,p_amount*100*pct/100 as exact_cents,floor(p_amount*100*pct/100) as base_cents from parts
   ), ranked as (
    select *,row_number() over(order by exact_cents-base_cents desc,uid) as rn,
     floor(p_amount*100)-sum(base_cents) over() as extra_cents from calc
   )
   select uid,((base_cents+case when rn<=extra_cents then 1 else 0 end)/100)::numeric(12,2),pct,null::numeric from ranked;
  return;
 else
  if exists(select 1 from jsonb_array_elements(p_splits) as items(value) where nullif(value->>'shares','') is null
   or (value->>'shares')::numeric<=0 or round((value->>'shares')::numeric,4)<>(value->>'shares')::numeric) then
   raise exception 'Share units must be positive with at most four decimals';
  end if;
  select sum((value->>'shares')::numeric) into v_total
   from jsonb_array_elements(p_splits) as items(value);
  return query
   with parts as (select (value->>'user_id')::uuid as uid,(value->>'shares')::numeric as units
    from jsonb_array_elements(p_splits) as items(value)),
   calc as (
    select uid,units,p_amount*100*units/v_total as exact_cents,floor(p_amount*100*units/v_total) as base_cents from parts
   ), ranked as (
    select *,row_number() over(order by exact_cents-base_cents desc,uid) as rn,
     floor(p_amount*100)-sum(base_cents) over() as extra_cents from calc
   )
   select uid,((base_cents+case when rn<=extra_cents then 1 else 0 end)/100)::numeric(12,2),null::numeric,units from ranked;
  return;
 end if;
end; $$;

create or replace function public.get_trip_user_balance(p_trip_id uuid,p_user_id uuid)
returns numeric language sql stable security definer set search_path='' as $$
 select coalesce(sum(x.amount),0) from (
  select e.amount as amount from public.expenses e where e.trip_id=p_trip_id and e.status='active' and e.paid_by=p_user_id
  union all
  select -s.share_amount from public.expense_splits s join public.expenses e on e.id=s.expense_id
   where e.trip_id=p_trip_id and e.status='active' and s.user_id=p_user_id
  union all
  select s.amount from public.expense_settlements s where s.trip_id=p_trip_id and s.status in ('pending','settled') and s.from_user_id=p_user_id
  union all
  select -s.amount from public.expense_settlements s where s.trip_id=p_trip_id and s.status in ('pending','settled') and s.to_user_id=p_user_id
 ) x; $$;

create or replace function public.assert_pending_settlements_valid(p_trip_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare v_settlement record;
begin
 for v_settlement in select from_user_id,to_user_id from public.expense_settlements
  where trip_id=p_trip_id and status='pending'
 loop
  if public.get_trip_user_balance(p_trip_id,v_settlement.from_user_id)>0
   or public.get_trip_user_balance(p_trip_id,v_settlement.to_user_id)<0 then
   raise exception 'Expense change would invalidate a pending settlement';
  end if;
 end loop;
end; $$;

create or replace function public.create_expense_with_splits(
 p_trip_id uuid,p_title text,p_description text,p_amount numeric,p_currency_code text,p_paid_by uuid,
 p_category text,p_expense_date date,p_split_method text,p_splits jsonb,p_notes text default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_currency text; v_new jsonb;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_amount is null then raise exception 'Expense amount is required'; end if;
 if lower(p_amount::text) in ('nan','infinity','-infinity') then raise exception 'Expense amount must be finite'; end if;
 if p_amount<=0 or p_amount>9999999999.99 or p_amount<>round(p_amount,2) then
  raise exception 'Expense amount must be positive, within range, and precise to cents';
 end if;
 perform public.require_active_trip(p_trip_id);
 if not public.has_trip_permission(p_trip_id,'add_expenses') then raise exception 'Not authorized to add expenses'; end if;
 if p_title is null or length(trim(p_title)) not between 1 and 180
  or p_description is null or p_currency_code is null or p_currency_code !~ '^[A-Z]{3}$'
  or p_category is null or p_category not in ('TRAVEL','FOOD','SIGHTSEEING','STAY','SHOPPING','TRANSPORT','OTHER') then
  raise exception 'Invalid expense';
 end if;
 select currency into v_currency from public.trips where id=p_trip_id;
 if p_currency_code<>v_currency then raise exception 'Expense currency must match trip currency'; end if;
 if not exists(select 1 from public.trip_members where trip_id=p_trip_id and user_id=p_paid_by and status='active') then
  raise exception 'Payer must be an active trip member';
 end if;
 insert into public.expenses(trip_id,title,description,notes,amount,currency_code,paid_by,created_by,category,expense_date,split_method)
 values(p_trip_id,trim(p_title),p_description,coalesce(p_notes,''),p_amount,p_currency_code,p_paid_by,auth.uid(),p_category,coalesce(p_expense_date,current_date),p_split_method)
 returning id into v_id;
 insert into public.expense_splits(expense_id,user_id,share_amount,percentage,shares)
 select v_id,s.user_id,s.share_amount,s.percentage,s.shares
 from public.calculate_expense_splits(p_trip_id,p_amount,p_split_method,p_splits) s;
 perform public.assert_pending_settlements_valid(p_trip_id);
 select jsonb_build_object('expense',to_jsonb(e),'splits',coalesce(jsonb_agg(to_jsonb(s)) filter(where s.id is not null),'[]'::jsonb))
 into v_new from public.expenses e left join public.expense_splits s on s.expense_id=e.id where e.id=v_id group by e.id;
 insert into public.trip_activity_logs(trip_id,actor_user_id,action,entity_type,entity_id,new_values)
 values(p_trip_id,auth.uid(),'expense.created','expense',v_id,v_new);
 return v_id;
end; $$;

create or replace function public.edit_expense(
 p_expense_id uuid,p_title text,p_description text,p_amount numeric,p_currency_code text,p_paid_by uuid,
 p_category text,p_expense_date date,p_notes text,p_split_method text,p_splits jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare v_trip uuid; v_currency text; v_old jsonb; v_new jsonb;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_amount is null then raise exception 'Expense amount is required'; end if;
 if lower(p_amount::text) in ('nan','infinity','-infinity') then raise exception 'Expense amount must be finite'; end if;
 if p_amount<=0 or p_amount>9999999999.99 or p_amount<>round(p_amount,2) then
  raise exception 'Expense amount must be positive, within range, and precise to cents';
 end if;
 select trip_id into v_trip from public.expenses where id=p_expense_id;
 if v_trip is null then raise exception 'Expense not found or not authorized'; end if;
 perform public.require_active_trip(v_trip);
 perform 1 from public.expenses where id=p_expense_id and status='active' for update;
 if not found or not public.has_trip_permission(v_trip,'edit_expenses') then raise exception 'Expense not found or not authorized'; end if;
 if p_title is null or length(trim(p_title)) not between 1 and 180
  or p_description is null or p_currency_code is null or p_currency_code !~ '^[A-Z]{3}$'
  or p_category is null or p_category not in ('TRAVEL','FOOD','SIGHTSEEING','STAY','SHOPPING','TRANSPORT','OTHER') then
  raise exception 'Invalid expense';
 end if;
 select currency into v_currency from public.trips where id=v_trip;
 if p_currency_code<>v_currency then raise exception 'Expense currency must match trip currency'; end if;
 if not exists(select 1 from public.trip_members where trip_id=v_trip and user_id=p_paid_by and status='active') then
  raise exception 'Payer must be an active trip member';
 end if;
 select jsonb_build_object('expense',to_jsonb(e),'splits',coalesce(jsonb_agg(to_jsonb(s)) filter(where s.id is not null),'[]'::jsonb))
 into v_old from public.expenses e left join public.expense_splits s on s.expense_id=e.id where e.id=p_expense_id group by e.id;
 update public.expenses set title=trim(p_title),description=p_description,notes=coalesce(p_notes,''),amount=p_amount,
  currency_code=p_currency_code,paid_by=p_paid_by,category=p_category,
  expense_date=coalesce(p_expense_date,current_date),split_method=p_split_method where id=p_expense_id;
 delete from public.expense_splits where expense_id=p_expense_id;
 insert into public.expense_splits(expense_id,user_id,share_amount,percentage,shares)
 select p_expense_id,s.user_id,s.share_amount,s.percentage,s.shares
 from public.calculate_expense_splits(v_trip,p_amount,p_split_method,p_splits) s;
 perform public.assert_pending_settlements_valid(v_trip);
 select jsonb_build_object('expense',to_jsonb(e),'splits',coalesce(jsonb_agg(to_jsonb(s)) filter(where s.id is not null),'[]'::jsonb))
 into v_new from public.expenses e left join public.expense_splits s on s.expense_id=e.id where e.id=p_expense_id group by e.id;
 insert into public.trip_activity_logs(trip_id,actor_user_id,action,entity_type,entity_id,old_values,new_values)
 values(v_trip,auth.uid(),'expense.updated','expense',p_expense_id,v_old,v_new);
end; $$;

create or replace function public.void_expense(p_expense_id uuid,p_reason text default null)
returns void language plpgsql security definer set search_path='' as $$
declare v_trip uuid; v_old jsonb; v_new jsonb;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select trip_id into v_trip from public.expenses where id=p_expense_id;
 if v_trip is null then raise exception 'Expense not found or not authorized'; end if;
 perform public.require_active_trip(v_trip);
 perform 1 from public.expenses where id=p_expense_id and status='active' for update;
 if not found or not public.has_trip_permission(v_trip,'delete_expenses') then raise exception 'Expense not found or not authorized'; end if;
 select jsonb_build_object('expense',to_jsonb(e),'splits',coalesce(jsonb_agg(to_jsonb(s)) filter(where s.id is not null),'[]'::jsonb))
 into v_old from public.expenses e left join public.expense_splits s on s.expense_id=e.id where e.id=p_expense_id group by e.id;
 update public.expenses set status='voided',voided_by=auth.uid(),voided_at=now(),void_reason=nullif(trim(p_reason),'') where id=p_expense_id;
 perform public.assert_pending_settlements_valid(v_trip);
 select jsonb_build_object('expense',to_jsonb(e),'splits',coalesce(jsonb_agg(to_jsonb(s)) filter(where s.id is not null),'[]'::jsonb))
 into v_new from public.expenses e left join public.expense_splits s on s.expense_id=e.id where e.id=p_expense_id group by e.id;
 insert into public.trip_activity_logs(trip_id,actor_user_id,action,entity_type,entity_id,old_values,new_values)
 values(v_trip,auth.uid(),'expense.voided','expense',p_expense_id,v_old,v_new);
end; $$;

create or replace function public.create_expense_settlement(p_trip_id uuid,p_from_user_id uuid,p_to_user_id uuid,p_amount numeric,p_currency_code text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_currency text; v_from_balance numeric; v_to_balance numeric; v_new jsonb;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_amount is null then raise exception 'Settlement amount is required'; end if;
 if lower(p_amount::text) in ('nan','infinity','-infinity') then raise exception 'Settlement amount must be finite'; end if;
 if p_amount<=0 or p_amount>9999999999.99 or p_amount<>round(p_amount,2) then
  raise exception 'Settlement amount must be positive, within range, and precise to cents';
 end if;
 perform public.require_active_trip(p_trip_id);
 if not public.has_trip_permission(p_trip_id,'manage_settlements') or p_from_user_id=p_to_user_id
  or p_currency_code is null or p_currency_code !~ '^[A-Z]{3}$' then
  raise exception 'Invalid or unauthorized settlement';
 end if;
 select currency into v_currency from public.trips where id=p_trip_id;
 if p_currency_code<>v_currency then raise exception 'Settlement currency must match trip currency'; end if;
 if not exists(select 1 from public.trip_members where trip_id=p_trip_id and user_id=p_from_user_id and status='active') or not exists(select 1 from public.trip_members where trip_id=p_trip_id and user_id=p_to_user_id and status='active') then raise exception 'Both participants must be active members'; end if;
 v_from_balance:=public.get_trip_user_balance(p_trip_id,p_from_user_id);
 v_to_balance:=public.get_trip_user_balance(p_trip_id,p_to_user_id);
 if v_from_balance>=0 or v_to_balance<=0 or p_amount>least(-v_from_balance,v_to_balance) then
  raise exception 'Settlement exceeds the current trip balance';
 end if;
 insert into public.expense_settlements(trip_id,from_user_id,to_user_id,amount,currency_code,created_by) values(p_trip_id,p_from_user_id,p_to_user_id,p_amount,p_currency_code,auth.uid()) returning id into v_id;
 select to_jsonb(s) into v_new from public.expense_settlements s where s.id=v_id;
 perform public.assert_pending_settlements_valid(p_trip_id);
 insert into public.trip_activity_logs(trip_id,actor_user_id,action,entity_type,entity_id,new_values)
 values(p_trip_id,auth.uid(),'settlement.created','settlement',v_id,v_new);
 return v_id;
end; $$;
create or replace function public.settle_expense_settlement(p_settlement_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare v_trip uuid; v_old jsonb; v_new jsonb;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select trip_id into v_trip from public.expense_settlements where id=p_settlement_id;
 if v_trip is null then raise exception 'Settlement not found or not authorized'; end if;
 perform public.require_active_trip(v_trip);
 if not public.has_trip_permission(v_trip,'manage_settlements') then raise exception 'Settlement not found or not authorized'; end if;
 select to_jsonb(s) into v_old from public.expense_settlements s where s.id=p_settlement_id and s.status='pending' for update;
 if not found then raise exception 'Settlement not found or not authorized'; end if;
 perform public.assert_pending_settlements_valid(v_trip);
 update public.expense_settlements set status='settled',settled_at=now() where id=p_settlement_id;
 select to_jsonb(s) into v_new from public.expense_settlements s where s.id=p_settlement_id;
 insert into public.trip_activity_logs(trip_id,actor_user_id,action,entity_type,entity_id,old_values,new_values)
 values(v_trip,auth.uid(),'settlement.completed','settlement',p_settlement_id,v_old,v_new);
end; $$;
create or replace function public.cancel_expense_settlement(p_settlement_id uuid,p_reason text default null)
returns void language plpgsql security definer set search_path='' as $$
declare v_trip uuid; v_old jsonb; v_new jsonb;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select trip_id into v_trip from public.expense_settlements where id=p_settlement_id;
 if v_trip is null then raise exception 'Settlement not found or not authorized'; end if;
 perform public.require_active_trip(v_trip);
 if not public.has_trip_permission(v_trip,'manage_settlements') then raise exception 'Settlement not found or not authorized'; end if;
 select to_jsonb(s) into v_old from public.expense_settlements s where s.id=p_settlement_id and s.status='pending' for update;
 if not found then raise exception 'Settlement not found or not authorized'; end if;
 update public.expense_settlements set status='cancelled',cancelled_at=now() where id=p_settlement_id;
 perform public.assert_pending_settlements_valid(v_trip);
 select to_jsonb(s) into v_new from public.expense_settlements s where s.id=p_settlement_id;
 insert into public.trip_activity_logs(trip_id,actor_user_id,action,entity_type,entity_id,metadata,old_values,new_values)
 values(v_trip,auth.uid(),'settlement.cancelled','settlement',p_settlement_id,jsonb_build_object('reason',p_reason),v_old,v_new);
end; $$;

-- Prevent client mutation of immutable attribution, membership, permissions, invites, logs and finance.
create or replace function public.guard_trip_immutable_fields()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.created_by is distinct from old.created_by or new.user_id is distinct from old.user_id then raise exception 'Trip creator attribution is immutable'; end if;
 if old.status='archived' and new.status<>'archived' then raise exception 'Archived trips cannot be unarchived'; end if;
 if new.status is distinct from old.status and not public.is_trip_owner(old.id) then raise exception 'Only the owner can change trip status'; end if;
 return new;
end; $$;
create trigger trips_guard_immutable before update on public.trips for each row execute function public.guard_trip_immutable_fields();

-- Capture direct legacy CRUD mutations in the append-only trip activity stream.
create or replace function public.audit_trip_row_change()
returns trigger language plpgsql security definer set search_path='' as $$
declare v_row jsonb; v_trip uuid; v_trip_ids uuid[]:=array[]::uuid[]; v_place_id uuid;
 v_id uuid; v_action text; v_old jsonb; v_new jsonb;
begin
 if tg_op='DELETE' then v_old:=to_jsonb(old); v_row:=v_old;
 elsif tg_op='INSERT' then v_new:=to_jsonb(new); v_row:=v_new;
 else v_old:=to_jsonb(old); v_new:=to_jsonb(new); v_row:=v_new;
 end if;
 v_id:=nullif(v_row->>'id','')::uuid;
 v_action:=case when tg_table_name='trips' then 'trip.updated' else lower(tg_table_name)||'.'||lower(tg_op) end;
 if tg_table_name='trips' then
  v_trip_ids:=array_append(v_trip_ids,v_id);
 elsif tg_table_name='places' then
  if v_old is not null then
   v_trip_ids:=array_append(v_trip_ids,nullif(v_old->>'trip_id','')::uuid);
   v_place_id:=nullif(v_old->>'id','')::uuid;
   select v_trip_ids||coalesce(array_agg(tp.trip_id),array[]::uuid[]) into v_trip_ids
   from public.trip_places tp where tp.place_id=v_place_id;
  end if;
  if v_new is not null then
   v_trip_ids:=array_append(v_trip_ids,nullif(v_new->>'trip_id','')::uuid);
   v_place_id:=nullif(v_new->>'id','')::uuid;
   select v_trip_ids||coalesce(array_agg(tp.trip_id),array[]::uuid[]) into v_trip_ids
   from public.trip_places tp where tp.place_id=v_place_id;
  end if;
 else
  v_trip_ids:=array_append(v_trip_ids,nullif(v_row->>'trip_id','')::uuid);
 end if;
 for v_trip in select distinct x from unnest(v_trip_ids) as ids(x) where x is not null order by x loop
  insert into public.trip_activity_logs(trip_id,actor_user_id,action,entity_type,entity_id,old_values,new_values)
  values(v_trip,auth.uid(),v_action,tg_table_name,v_id,v_old,v_new);
 end loop;
 if tg_op='DELETE' then return old; else return new; end if;
end; $$;
create trigger trips_audit after update on public.trips
for each row execute function public.audit_trip_row_change();
create trigger itinerary_days_audit after insert or update or delete on public.itinerary_days
for each row execute function public.audit_trip_row_change();
create trigger activities_audit after insert or update or delete on public.activities
for each row execute function public.audit_trip_row_change();
create trigger places_audit after insert or update or delete on public.places
for each row execute function public.audit_trip_row_change();
create trigger trip_places_audit after insert or update or delete on public.trip_places
for each row execute function public.audit_trip_row_change();

-- Internal helpers are not callable by clients. Public RPCs are explicitly granted below.
revoke all on function public.set_updated_at(),public.normalize_profile_fields(),public.handle_new_auth_user(),public.prepare_trip_insert(),public.bootstrap_trip_owner(),
 public.assert_trip_owner_invariant(),public.prepare_activity_insert(),public.prevent_activity_log_mutation(),
 public.sync_notification_read_state(),public.require_active_trip(uuid),public.guard_trip_content_mutation(),
 public.calculate_expense_splits(uuid,numeric,text,jsonb),public.get_trip_user_balance(uuid,uuid),
 public.assert_pending_settlements_valid(uuid),public.guard_trip_immutable_fields(),public.audit_trip_row_change()
 from public,anon,authenticated;
revoke all on function public.is_trip_member(uuid),public.is_trip_owner(uuid),public.has_trip_permission(uuid,text),public.can_view_profile_photo(text),
 public.can_manage_all_place_links(uuid)
 from public,anon,authenticated;
grant execute on function public.has_trip_permission(uuid,text),public.can_view_profile_photo(text),public.can_manage_all_place_links(uuid) to authenticated;
revoke all on function public.ensure_my_profile(text),public.link_personal_place_to_trip(uuid,uuid,text),public.unlink_place_from_trip(uuid),
 public.unlink_legacy_trip_place(uuid),
 public.archive_trip(uuid),public.update_member_permission(uuid,text,boolean,boolean),public.update_trip_role_default(uuid,text,text,boolean),
 public.transfer_trip_ownership(uuid,uuid),public.create_trip_invitation(uuid,text,text,integer),public.accept_trip_invitation(text),
 public.revoke_trip_invitation(uuid),public.remove_trip_member(uuid),public.leave_trip(uuid),
 public.create_expense_with_splits(uuid,text,text,numeric,text,uuid,text,date,text,jsonb,text),
 public.edit_expense(uuid,text,text,numeric,text,uuid,text,date,text,text,jsonb),public.void_expense(uuid,text),
 public.create_expense_settlement(uuid,uuid,uuid,numeric,text),public.settle_expense_settlement(uuid),
 public.cancel_expense_settlement(uuid,text) from public,anon,authenticated;
grant execute on function public.ensure_my_profile(text),public.link_personal_place_to_trip(uuid,uuid,text),public.unlink_place_from_trip(uuid),
 public.unlink_legacy_trip_place(uuid),
 public.archive_trip(uuid),public.update_member_permission(uuid,text,boolean,boolean),public.update_trip_role_default(uuid,text,text,boolean),
 public.transfer_trip_ownership(uuid,uuid),public.create_trip_invitation(uuid,text,text,integer),public.accept_trip_invitation(text),
 public.revoke_trip_invitation(uuid),public.remove_trip_member(uuid),public.leave_trip(uuid),
 public.create_expense_with_splits(uuid,text,text,numeric,text,uuid,text,date,text,jsonb,text),
 public.edit_expense(uuid,text,text,numeric,text,uuid,text,date,text,text,jsonb),public.void_expense(uuid,text),
 public.create_expense_settlement(uuid,uuid,uuid,numeric,text),public.settle_expense_settlement(uuid),
 public.cancel_expense_settlement(uuid,text) to authenticated;
