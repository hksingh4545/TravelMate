-- TravelMate profile feature v1.0: private photos and authenticated trip statistics.

create or replace function public.get_my_trip_stats()
returns table(trips_created bigint,trips_joined bigint,completed_trips bigint)
language plpgsql stable security definer set search_path='' as $$
declare
 v_user_id uuid:=auth.uid();
begin
 if v_user_id is null then raise exception 'Authentication required'; end if;

 return query
 select
  count(distinct t.id) filter(where t.created_by=v_user_id),
  count(distinct t.id) filter(where t.created_by<>v_user_id),
  count(distinct t.id) filter(where t.status='completed')
 from public.trip_members m
 join public.trips t on t.id=m.trip_id
 where m.user_id=v_user_id and m.status='active'
  and t.status in ('planning','active','completed');
end; $$;
alter function public.get_my_trip_stats() owner to postgres;
revoke all on function public.get_my_trip_stats() from public,anon,authenticated;
grant execute on function public.get_my_trip_stats() to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values(
 'profile-photos',
 'profile-photos',
 false,
 2097152,
 array['image/webp','image/jpeg']::text[]
)
on conflict(id) do update set
 name=excluded.name,
 public=false,
 file_size_limit=excluded.file_size_limit,
 allowed_mime_types=excluded.allowed_mime_types;

create policy profile_photos_select on storage.objects
for select to authenticated
using(
 bucket_id='profile-photos'
 and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/avatar/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](webp|jpg)$'
 and public.can_view_profile_photo(split_part(name,'/',1))
 and exists(
  select 1 from public.profiles p
  where p.id::text=split_part(name,'/',1) and p.avatar_path=name
 )
);

create policy profile_photos_insert on storage.objects
for insert to authenticated
with check(
 bucket_id='profile-photos'
 and auth.uid() is not null
 and split_part(name,'/',1)=auth.uid()::text
 and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/avatar/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](webp|jpg)$'
);

create policy profile_photos_update on storage.objects
for update to authenticated
using(
 bucket_id='profile-photos'
 and auth.uid() is not null
 and split_part(name,'/',1)=auth.uid()::text
 and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/avatar/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](webp|jpg)$'
)
with check(
 bucket_id='profile-photos'
 and auth.uid() is not null
 and split_part(name,'/',1)=auth.uid()::text
 and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/avatar/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](webp|jpg)$'
);

create policy profile_photos_delete on storage.objects
for delete to authenticated
using(
 bucket_id='profile-photos'
 and auth.uid() is not null
 and split_part(name,'/',1)=auth.uid()::text
 and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/avatar/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](webp|jpg)$'
);
