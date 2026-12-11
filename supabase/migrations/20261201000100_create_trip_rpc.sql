-- Return the inserted trip while existing triggers initialize its owner state.
create or replace function public.create_trip(
  p_title text,
  p_destination text,
  p_country text default null,
  p_start_date date default null,
  p_end_date date default null,
  p_travelers integer default 1,
  p_estimated_budget numeric default 0,
  p_currency text default 'INR',
  p_description text default '',
  p_cover_image_url text default null
)
returns setof public.trips
language plpgsql
security definer
set search_path=''
as $$
declare
  v_user_id uuid:=auth.uid();
  v_title text;
  v_destination text;
begin
  if v_user_id is null then
    raise exception using errcode='42501',message='Authentication required';
  end if;

  v_title:=btrim(p_title);
  if v_title is null or v_title='' then
    raise exception using errcode='22023',message='Title is required';
  end if;
  if length(v_title)>120 then
    raise exception using errcode='22023',message='Title must be at most 120 characters';
  end if;

  v_destination:=btrim(p_destination);
  if v_destination is null or v_destination='' then
    raise exception using errcode='22023',message='Destination is required';
  end if;

  return query
  insert into public.trips(
    user_id,title,destination,country,start_date,end_date,travelers,
    estimated_budget,currency,description,cover_image_url
  )
  values(
    v_user_id,v_title,v_destination,nullif(btrim(p_country),''),p_start_date,
    p_end_date,p_travelers,p_estimated_budget,p_currency,
    coalesce(btrim(p_description),''),p_cover_image_url
  )
  returning *;
end;
$$;

alter function public.create_trip(text,text,text,date,date,integer,numeric,text,text,text)
  owner to postgres;

revoke all on function public.create_trip(text,text,text,date,date,integer,numeric,text,text,text)
  from public,anon,authenticated;
do $revoke_unintended_trip_rpc_grants$
declare
  v_role name;
begin
  for v_role in
    select rolname
    from pg_catalog.pg_roles
    where rolname not in ('postgres','anon','authenticated')
  loop
    execute pg_catalog.format(
      'revoke all on function public.create_trip(text,text,text,date,date,integer,numeric,text,text,text) from %I',
      v_role
    );
  end loop;
end
$revoke_unintended_trip_rpc_grants$;
grant execute on function public.create_trip(text,text,text,date,date,integer,numeric,text,text,text)
  to authenticated;

notify pgrst,'reload schema';
