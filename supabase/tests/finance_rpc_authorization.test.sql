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
    raise exception 'Test fixture required: the five dedicated Auth users and matching public.profiles rows must exist';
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
  v_split_trip uuid;
  v_settle_trip uuid;
  v_cancel_trip uuid;
  v_edit_guard_trip uuid;
  v_void_guard_trip uuid;
  v_other_trip uuid;
  v_trip uuid;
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
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);

  insert into public.trips(user_id,title,destination,currency)
  values(v_owner,'Finance RPC split test','Disposable','USD')
  returning id into v_split_trip;
  insert into public.trips(user_id,title,destination,currency)
  values(v_owner,'Finance RPC settlement test','Disposable','USD')
  returning id into v_settle_trip;
  insert into public.trips(user_id,title,destination,currency)
  values(v_owner,'Finance RPC cancellation test','Disposable','USD')
  returning id into v_cancel_trip;
  insert into public.trips(user_id,title,destination,currency)
  values(v_owner,'Finance RPC edit guard test','Disposable','USD')
  returning id into v_edit_guard_trip;
  insert into public.trips(user_id,title,destination,currency)
  values(v_owner,'Finance RPC void guard test','Disposable','USD')
  returning id into v_void_guard_trip;

  perform set_config('request.jwt.claim.sub',v_unrelated::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_unrelated::text,'role','authenticated')::text,true);
  insert into public.trips(user_id,title,destination,currency)
  values(v_unrelated,'Finance RPC unrelated trip','Disposable','USD')
  returning id into v_other_trip;

  foreach v_trip in array array[
    v_split_trip,v_settle_trip,v_cancel_trip,v_edit_guard_trip,v_void_guard_trip
  ] loop
    insert into public.trip_members(trip_id,user_id,role,status,added_by,removed_at)
    values
      (v_trip,v_admin,'admin','active',v_owner,null),
      (v_trip,v_member,'member','active',v_owner,null),
      (v_trip,v_removed,'member','removed',v_owner,now()-interval '1 second');
  end loop;

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);
  perform set_config('travelmate.finance_owner',v_owner::text,true);
  perform set_config('travelmate.finance_admin',v_admin::text,true);
  perform set_config('travelmate.finance_member',v_member::text,true);
  perform set_config('travelmate.finance_removed',v_removed::text,true);
  perform set_config('travelmate.finance_unrelated',v_unrelated::text,true);
  perform set_config('travelmate.finance_split_trip',v_split_trip::text,true);
  perform set_config('travelmate.finance_settle_trip',v_settle_trip::text,true);
  perform set_config('travelmate.finance_cancel_trip',v_cancel_trip::text,true);
  perform set_config('travelmate.finance_edit_guard_trip',v_edit_guard_trip::text,true);
  perform set_config('travelmate.finance_void_guard_trip',v_void_guard_trip::text,true);
  perform set_config('travelmate.finance_other_trip',v_other_trip::text,true);
end
$fixture_setup$;

set local role authenticated;

do $rpc_acl$
declare
  v_signature text;
  v_function oid;
  v_public_execute boolean;
begin
  for v_signature in
    select signature
    from (values
      ('public.create_expense_with_splits(uuid,text,text,numeric,text,uuid,text,date,text,jsonb,text)'),
      ('public.edit_expense(uuid,text,text,numeric,text,uuid,text,date,text,text,jsonb)'),
      ('public.void_expense(uuid,text)'),
      ('public.create_expense_settlement(uuid,uuid,uuid,numeric,text)'),
      ('public.settle_expense_settlement(uuid)'),
      ('public.cancel_expense_settlement(uuid,text)')
    ) as public_rpcs(signature)
  loop
    v_function:=to_regprocedure(v_signature);
    if v_function is null then
      raise exception 'TEST FAILED: expected finance RPC signature is missing: %',v_signature;
    end if;
    if not has_function_privilege('authenticated',v_function,'EXECUTE') then
      raise exception 'TEST FAILED: authenticated lacks EXECUTE on %',v_signature;
    end if;
    if has_function_privilege('anon',v_function,'EXECUTE') then
      raise exception 'TEST FAILED: anon unexpectedly has EXECUTE on %',v_signature;
    end if;
    select exists(
      select 1
      from pg_proc p
      cross join lateral aclexplode(
        coalesce(p.proacl,acldefault('f',p.proowner))
      ) acl
      where p.oid=v_function
        and acl.grantee=0
        and acl.privilege_type='EXECUTE'
    ) into v_public_execute;
    if v_public_execute then
      raise exception 'TEST FAILED: PUBLIC unexpectedly has EXECUTE on %',v_signature;
    end if;
  end loop;

  for v_signature in
    select signature
    from (values
      ('public.calculate_expense_splits(uuid,numeric,text,jsonb)'),
      ('public.get_trip_user_balance(uuid,uuid)'),
      ('public.assert_pending_settlements_valid(uuid)')
    ) as internal_helpers(signature)
  loop
    v_function:=to_regprocedure(v_signature);
    if v_function is null then
      raise exception 'TEST FAILED: expected finance helper signature is missing: %',v_signature;
    end if;
    if has_function_privilege('authenticated',v_function,'EXECUTE')
      or has_function_privilege('anon',v_function,'EXECUTE') then
      raise exception 'TEST FAILED: client role unexpectedly has EXECUTE on internal helper %',v_signature;
    end if;
    select exists(
      select 1
      from pg_proc p
      cross join lateral aclexplode(
        coalesce(p.proacl,acldefault('f',p.proowner))
      ) acl
      where p.oid=v_function
        and acl.grantee=0
        and acl.privilege_type='EXECUTE'
    ) into v_public_execute;
    if v_public_execute then
      raise exception 'TEST FAILED: PUBLIC unexpectedly has EXECUTE on internal helper %',v_signature;
    end if;
  end loop;
end
$rpc_acl$;

do $split_and_create_tests$
declare
  v_owner uuid:=current_setting('travelmate.finance_owner')::uuid;
  v_admin uuid:=current_setting('travelmate.finance_admin')::uuid;
  v_member uuid:=current_setting('travelmate.finance_member')::uuid;
  v_removed uuid:=current_setting('travelmate.finance_removed')::uuid;
  v_unrelated uuid:=current_setting('travelmate.finance_unrelated')::uuid;
  v_trip uuid:=current_setting('travelmate.finance_split_trip')::uuid;
  v_equal_expense uuid;
  v_custom_expense uuid;
  v_percentage_expense uuid;
  v_shares_expense uuid;
  v_shares_tie_expense uuid;
  v_rows integer;
  v_bad_rows integer;
  v_expense_count integer;
  v_split_count integer;
  v_create_log_count integer;
  v_share_total numeric;
  v_sqlstate text;
begin
  perform set_config('request.jwt.claim.sub',v_member::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_member::text,'role','authenticated')::text,true);
  v_equal_expense:=public.create_expense_with_splits(
    v_trip,'Equal rounding','equal split',10.01,'USD',v_member,'FOOD',current_date,'equal',
    jsonb_build_array(
      jsonb_build_object('user_id',v_owner),
      jsonb_build_object('user_id',v_admin),
      jsonb_build_object('user_id',v_member)
    ),null
  );
  if v_equal_expense is null then
    raise exception 'TEST FAILED: member did not receive an expense ID for a valid equal split';
  end if;
  select count(*),sum(share_amount) into v_rows,v_share_total
  from public.expense_splits where expense_id=v_equal_expense;
  if v_rows<>3 or v_share_total<>10.01 then
    raise exception 'TEST FAILED: equal split did not persist three shares totaling 10.01';
  end if;
  if exists(
    with ordered as (
      select user_id,share_amount,row_number() over(order by user_id) as rn
      from public.expense_splits where expense_id=v_equal_expense
    )
    select 1 from ordered
    where share_amount<>case when rn<=2 then 3.34 else 3.33 end
  ) then
    raise exception 'TEST FAILED: equal split cents were not assigned deterministically by participant UUID';
  end if;

  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_admin::text,'role','authenticated')::text,true);
  v_custom_expense:=public.create_expense_with_splits(
    v_trip,'Custom split','custom split',10.00,'USD',v_admin,'TRAVEL',current_date,'custom',
    jsonb_build_array(
      jsonb_build_object('user_id',v_owner,'share_amount',2.25),
      jsonb_build_object('user_id',v_admin,'share_amount',3.25),
      jsonb_build_object('user_id',v_member,'share_amount',4.50)
    ),'custom values'
  );
  if v_custom_expense is null then
    raise exception 'TEST FAILED: admin did not receive an expense ID for a valid custom split';
  end if;
  select count(*),sum(share_amount) into v_rows,v_share_total
  from public.expense_splits where expense_id=v_custom_expense;
  if v_rows<>3 or v_share_total<>10.00
    or not exists(select 1 from public.expense_splits where expense_id=v_custom_expense and user_id=v_owner and share_amount=2.25)
    or not exists(select 1 from public.expense_splits where expense_id=v_custom_expense and user_id=v_admin and share_amount=3.25)
    or not exists(select 1 from public.expense_splits where expense_id=v_custom_expense and user_id=v_member and share_amount=4.50) then
    raise exception 'TEST FAILED: custom split shares did not match their specified amounts';
  end if;

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);
  v_percentage_expense:=public.create_expense_with_splits(
    v_trip,'Percentage rounding','percentage split',10.01,'USD',v_owner,'STAY',current_date,'percentage',
    jsonb_build_array(
      jsonb_build_object('user_id',v_owner,'percentage',50),
      jsonb_build_object('user_id',v_admin,'percentage',50)
    ),null
  );
  if v_percentage_expense is null then
    raise exception 'TEST FAILED: owner did not receive an expense ID for a valid percentage split';
  end if;
  select count(*),sum(share_amount) into v_rows,v_share_total
  from public.expense_splits where expense_id=v_percentage_expense;
  if v_rows<>2 or v_share_total<>10.01 then
    raise exception 'TEST FAILED: percentage split did not persist two shares totaling 10.01';
  end if;
  if exists(
    with ordered as (
      select user_id,share_amount,percentage,row_number() over(order by user_id) as rn
      from public.expense_splits where expense_id=v_percentage_expense
    )
    select 1 from ordered
    where share_amount<>case when rn=1 then 5.01 else 5.00 end
      or percentage<>50
  ) then
    raise exception 'TEST FAILED: percentage split remainder was not assigned deterministically';
  end if;

  perform set_config('request.jwt.claim.sub',v_member::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_member::text,'role','authenticated')::text,true);
  v_shares_expense:=public.create_expense_with_splits(
    v_trip,'Shares rounding','shares split',10.00,'USD',v_member,'TRANSPORT',current_date,'shares',
    jsonb_build_array(
      jsonb_build_object('user_id',v_owner,'shares',1),
      jsonb_build_object('user_id',v_admin,'shares',2),
      jsonb_build_object('user_id',v_member,'shares',3)
    ),null
  );
  if v_shares_expense is null then
    raise exception 'TEST FAILED: member did not receive an expense ID for a valid shares split';
  end if;
  select count(*),sum(share_amount) into v_rows,v_share_total
  from public.expense_splits where expense_id=v_shares_expense;
  if v_rows<>3 or v_share_total<>10.00 then
    raise exception 'TEST FAILED: shares split did not persist three shares totaling 10.00';
  end if;
  if (select count(*) from public.expense_splits
      where expense_id=v_shares_expense)<>3
    or not exists(
    select 1 from public.expense_splits
    where expense_id=v_shares_expense and shares=1 and share_amount=1.67
  ) or not exists(
    select 1 from public.expense_splits
    where expense_id=v_shares_expense and shares=2 and share_amount=3.33
  ) or not exists(
    select 1 from public.expense_splits
    where expense_id=v_shares_expense and shares=3 and share_amount=5.00
  ) then
    raise exception 'TEST FAILED: shares split values or deterministic rounding were incorrect';
  end if;

  v_shares_tie_expense:=public.create_expense_with_splits(
    v_trip,'Shares tie rounding','tied shares remainder',10.01,'USD',v_member,'TRANSPORT',current_date,'shares',
    jsonb_build_array(
      jsonb_build_object('user_id',v_owner,'shares',1),
      jsonb_build_object('user_id',v_admin,'shares',1)
    ),null
  );
  select count(*),sum(share_amount) into v_rows,v_share_total
  from public.expense_splits where expense_id=v_shares_tie_expense;
  if v_shares_tie_expense is null or v_rows<>2 or v_share_total<>10.01
    or exists(
      with ordered as (
        select user_id,share_amount,row_number() over(order by user_id) as rn
        from public.expense_splits where expense_id=v_shares_tie_expense
      )
      select 1 from ordered
      where share_amount<>case when rn=1 then 5.01 else 5.00 end
    ) then
    raise exception 'TEST FAILED: tied shares remainders were not assigned by participant UUID';
  end if;

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);
  select count(*) into v_expense_count from public.expenses where trip_id=v_trip;
  select count(*) into v_split_count from public.expense_splits s
    join public.expenses e on e.id=s.expense_id where e.trip_id=v_trip;
  select count(*) into v_create_log_count from public.trip_activity_logs
  where trip_id=v_trip and action='expense.created';

  begin
    perform public.create_expense_with_splits(
      v_trip,'Bad zero amount','invalid amount',0,'USD',v_owner,'OTHER',current_date,'equal',
      jsonb_build_array(jsonb_build_object('user_id',v_owner)),null
    );
    raise exception 'TEST FAILED: zero amount was accepted';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Expense amount must be positive, within range, and precise to cents' then raise; end if;
  end;
  begin
    perform public.create_expense_with_splits(
      v_trip,'Missing amount','invalid amount',null,'USD',v_owner,'OTHER',current_date,'equal',
      jsonb_build_array(jsonb_build_object('user_id',v_owner)),null
    );
    raise exception 'TEST FAILED: null expense amount was accepted';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Expense amount is required' then raise; end if;
  end;
  begin
    perform public.create_expense_with_splits(
      v_trip,'Excessive amount','invalid amount',10000000000,'USD',v_owner,'OTHER',current_date,'equal',
      jsonb_build_array(jsonb_build_object('user_id',v_owner)),null
    );
    raise exception 'TEST FAILED: expense amount above the allowed maximum was accepted';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Expense amount must be positive, within range, and precise to cents' then raise; end if;
  end;
  begin
    perform public.create_expense_with_splits(
      v_trip,'Bad precision','invalid amount',1.001,'USD',v_owner,'OTHER',current_date,'equal',
      jsonb_build_array(jsonb_build_object('user_id',v_owner)),null
    );
    raise exception 'TEST FAILED: amount with sub-cent precision was accepted';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Expense amount must be positive, within range, and precise to cents' then raise; end if;
  end;
  begin
    perform public.create_expense_with_splits(
      v_trip,'Bad currency','wrong currency',1,'INR',v_owner,'OTHER',current_date,'equal',
      jsonb_build_array(jsonb_build_object('user_id',v_owner)),null
    );
    raise exception 'TEST FAILED: mismatched trip currency was accepted';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Expense currency must match trip currency' then raise; end if;
  end;
  begin
    perform public.create_expense_with_splits(
      v_trip,'Malformed currency','invalid currency',1,'US',v_owner,'OTHER',current_date,'equal',
      jsonb_build_array(jsonb_build_object('user_id',v_owner)),null
    );
    raise exception 'TEST FAILED: malformed expense currency was accepted';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Invalid expense' then raise; end if;
  end;
  begin
    perform public.create_expense_with_splits(
      v_trip,'Bad category','invalid category',1,'USD',v_owner,'INVALID',current_date,'equal',
      jsonb_build_array(jsonb_build_object('user_id',v_owner)),null
    );
    raise exception 'TEST FAILED: invalid expense category was accepted';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Invalid expense' then raise; end if;
  end;
  begin
    perform public.create_expense_with_splits(
      v_trip,'Inactive payer','removed payer',1,'USD',v_removed,'OTHER',current_date,'equal',
      jsonb_build_array(jsonb_build_object('user_id',v_owner)),null
    );
    raise exception 'TEST FAILED: removed member was accepted as an expense payer';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Payer must be an active trip member' then raise; end if;
  end;
  begin
    perform public.create_expense_with_splits(
      v_trip,'Duplicate split','duplicate participant',1,'USD',v_owner,'OTHER',current_date,'equal',
      jsonb_build_array(
        jsonb_build_object('user_id',v_owner),
        jsonb_build_object('user_id',v_owner)
      ),null
    );
    raise exception 'TEST FAILED: duplicate split participants were accepted';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'A participant may appear only once in an expense split' then raise; end if;
  end;
  begin
    perform public.create_expense_with_splits(
      v_trip,'Inactive split','removed participant',1,'USD',v_owner,'OTHER',current_date,'equal',
      jsonb_build_array(jsonb_build_object('user_id',v_removed)),null
    );
    raise exception 'TEST FAILED: removed member was accepted as a split participant';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Every split participant must be an active trip member' then raise; end if;
  end;
  begin
    perform public.create_expense_with_splits(
      v_trip,'Bad custom total','custom total mismatch',10,'USD',v_owner,'OTHER',current_date,'custom',
      jsonb_build_array(
        jsonb_build_object('user_id',v_owner,'share_amount',2),
        jsonb_build_object('user_id',v_admin,'share_amount',2)
      ),null
    );
    raise exception 'TEST FAILED: custom splits whose sum differs from the expense were accepted';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Custom split amounts must equal the expense total' then raise; end if;
  end;
  begin
    perform public.create_expense_with_splits(
      v_trip,'Bad percentage total','percentage total mismatch',10,'USD',v_owner,'OTHER',current_date,'percentage',
      jsonb_build_array(
        jsonb_build_object('user_id',v_owner,'percentage',40),
        jsonb_build_object('user_id',v_admin,'percentage',50)
      ),null
    );
    raise exception 'TEST FAILED: percentages that do not total 100 were accepted';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Percentage splits must total exactly 100' then raise; end if;
  end;
  begin
    perform public.create_expense_with_splits(
      v_trip,'Bad shares','zero share units',10,'USD',v_owner,'OTHER',current_date,'shares',
      jsonb_build_array(
        jsonb_build_object('user_id',v_owner,'shares',0),
        jsonb_build_object('user_id',v_admin,'shares',1)
      ),null
    );
    raise exception 'TEST FAILED: zero share units were accepted';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Share units must be positive with at most four decimals' then raise; end if;
  end;

  select count(*) into v_bad_rows from public.expenses where trip_id=v_trip;
  if v_bad_rows<>v_expense_count then
    raise exception 'TEST FAILED: rejected expense creations left expense rows behind';
  end if;
  if (select count(*) from public.expense_splits s join public.expenses e on e.id=s.expense_id where e.trip_id=v_trip)<>v_split_count then
    raise exception 'TEST FAILED: rejected expense creations left split rows behind';
  end if;
  if (select count(*) from public.trip_activity_logs where trip_id=v_trip and action='expense.created')<>v_create_log_count then
    raise exception 'TEST FAILED: rejected expense creations left audit records behind';
  end if;

  perform set_config('request.jwt.claim.sub',v_removed::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_removed::text,'role','authenticated')::text,true);
  begin
    perform public.create_expense_with_splits(
      v_trip,'Removed caller','unauthorized',1,'USD',v_owner,'OTHER',current_date,'equal',
      jsonb_build_array(jsonb_build_object('user_id',v_owner)),null
    );
    raise exception 'TEST FAILED: removed member created an expense';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Not authorized to add expenses' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub',v_unrelated::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_unrelated::text,'role','authenticated')::text,true);
  begin
    perform public.create_expense_with_splits(
      v_trip,'Unrelated caller','unauthorized',1,'USD',v_owner,'OTHER',current_date,'equal',
      jsonb_build_array(jsonb_build_object('user_id',v_owner)),null
    );
    raise exception 'TEST FAILED: unrelated user created an expense for another trip';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Not authorized to add expenses' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);
  if (select count(*) from public.expenses where trip_id=v_trip)<>v_expense_count
    or (select count(*) from public.expense_splits s join public.expenses e on e.id=s.expense_id where e.trip_id=v_trip)<>v_split_count
    or (select count(*) from public.trip_activity_logs where trip_id=v_trip and action='expense.created')<>v_create_log_count then
    raise exception 'TEST FAILED: unauthorized expense creation changed data or audit history';
  end if;

  perform set_config('travelmate.finance_equal_expense',v_equal_expense::text,true);
  perform set_config('travelmate.finance_custom_expense',v_custom_expense::text,true);
  perform set_config('travelmate.finance_percentage_expense',v_percentage_expense::text,true);
  perform set_config('travelmate.finance_shares_expense',v_shares_expense::text,true);
end
$split_and_create_tests$;

do $edit_and_void_tests$
declare
  v_owner uuid:=current_setting('travelmate.finance_owner')::uuid;
  v_admin uuid:=current_setting('travelmate.finance_admin')::uuid;
  v_member uuid:=current_setting('travelmate.finance_member')::uuid;
  v_removed uuid:=current_setting('travelmate.finance_removed')::uuid;
  v_unrelated uuid:=current_setting('travelmate.finance_unrelated')::uuid;
  v_trip uuid:=current_setting('travelmate.finance_split_trip')::uuid;
  v_expense uuid:=current_setting('travelmate.finance_equal_expense')::uuid;
  v_owner_edit_expense uuid:=current_setting('travelmate.finance_custom_expense')::uuid;
  v_owner_void_expense uuid:=current_setting('travelmate.finance_percentage_expense')::uuid;
  v_before jsonb;
  v_after jsonb;
  v_sqlstate text;
  v_rows integer;
  v_edit_logs_before integer;
  v_edit_logs_after integer;
  v_void_logs_before integer;
  v_void_logs_after integer;
  v_missing_expense uuid;
begin
  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);
  select jsonb_build_object(
    'expense',to_jsonb(e),
    'splits',coalesce((
      select jsonb_agg(to_jsonb(s) order by s.user_id)
      from public.expense_splits s where s.expense_id=e.id
    ),'[]'::jsonb)
  ) into v_before
  from public.expenses e where e.id=v_expense;
  if v_before is null then
    raise exception 'TEST FAILED: edit fixture expense is missing';
  end if;
  select count(*) into v_edit_logs_before
  from public.trip_activity_logs
  where trip_id=v_trip and action='expense.updated' and entity_id=v_expense;

  perform set_config('request.jwt.claim.sub',v_member::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_member::text,'role','authenticated')::text,true);
  begin
    perform public.edit_expense(
      v_expense,'Denied member edit','must remain unchanged',12,'USD',v_member,'FOOD',current_date,
      null,'custom',jsonb_build_array(
        jsonb_build_object('user_id',v_owner,'share_amount',4),
        jsonb_build_object('user_id',v_admin,'share_amount',4),
        jsonb_build_object('user_id',v_member,'share_amount',4)
      )
    );
    raise exception 'TEST FAILED: member edited an expense without edit_expenses permission';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Expense not found or not authorized' then raise; end if;
  end;

  perform set_config('request.jwt.claim.sub',v_removed::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_removed::text,'role','authenticated')::text,true);
  begin
    perform public.edit_expense(
      v_expense,'Denied removed edit','must remain unchanged',12,'USD',v_owner,'FOOD',current_date,
      null,'custom',jsonb_build_array(
        jsonb_build_object('user_id',v_owner,'share_amount',4),
        jsonb_build_object('user_id',v_admin,'share_amount',4),
        jsonb_build_object('user_id',v_member,'share_amount',4)
      )
    );
    raise exception 'TEST FAILED: removed member edited an expense';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Expense not found or not authorized' then raise; end if;
  end;

  perform set_config('request.jwt.claim.sub',v_unrelated::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_unrelated::text,'role','authenticated')::text,true);
  begin
    perform public.edit_expense(
      v_expense,'Denied unrelated edit','must remain unchanged',12,'USD',v_owner,'FOOD',current_date,
      null,'custom',jsonb_build_array(
        jsonb_build_object('user_id',v_owner,'share_amount',4),
        jsonb_build_object('user_id',v_admin,'share_amount',4),
        jsonb_build_object('user_id',v_member,'share_amount',4)
      )
    );
    raise exception 'TEST FAILED: unrelated user edited another trip expense';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Expense not found or not authorized' then raise; end if;
  end;

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);
  select jsonb_build_object(
    'expense',to_jsonb(e),
    'splits',coalesce((
      select jsonb_agg(to_jsonb(s) order by s.user_id)
      from public.expense_splits s where s.expense_id=e.id
    ),'[]'::jsonb)
  ) into v_after
  from public.expenses e where e.id=v_expense;
  if v_after is distinct from v_before then
    raise exception 'TEST FAILED: denied expense edits changed the expense or its splits';
  end if;
  select count(*) into v_edit_logs_after
  from public.trip_activity_logs
  where trip_id=v_trip and action='expense.updated' and entity_id=v_expense;
  if v_edit_logs_after<>v_edit_logs_before then
    raise exception 'TEST FAILED: denied expense edits wrote audit records';
  end if;

  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_admin::text,'role','authenticated')::text,true);
  begin
    perform public.edit_expense(
      v_expense,'Invalid split replacement','must roll back',12.00,'USD',v_admin,'FOOD',current_date,
      'invalid replacement','custom',jsonb_build_array(
        jsonb_build_object('user_id',v_owner,'share_amount',1.00),
        jsonb_build_object('user_id',v_admin,'share_amount',2.00),
        jsonb_build_object('user_id',v_member,'share_amount',3.00)
      )
    );
    raise exception 'TEST FAILED: custom split replacement with a mismatched total was accepted';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Custom split amounts must equal the expense total' then raise; end if;
  end;
  select jsonb_build_object(
    'expense',to_jsonb(e),
    'splits',coalesce((
      select jsonb_agg(to_jsonb(s) order by s.user_id)
      from public.expense_splits s where s.expense_id=e.id
    ),'[]'::jsonb)
  ) into v_after
  from public.expenses e where e.id=v_expense;
  if v_after is distinct from v_before then
    raise exception 'TEST FAILED: invalid split replacement changed the expense or its splits';
  end if;
  select count(*) into v_edit_logs_after
  from public.trip_activity_logs
  where trip_id=v_trip and action='expense.updated' and entity_id=v_expense;
  if v_edit_logs_after<>v_edit_logs_before then
    raise exception 'TEST FAILED: invalid split replacement wrote an expense.updated audit row';
  end if;

  perform public.edit_expense(
    v_expense,'Edited expense','split replacement',12.00,'USD',v_admin,'FOOD',current_date,
    'updated notes','custom',jsonb_build_array(
      jsonb_build_object('user_id',v_owner,'share_amount',4.00),
      jsonb_build_object('user_id',v_admin,'share_amount',4.00),
      jsonb_build_object('user_id',v_member,'share_amount',4.00)
    )
  );
  select count(*) into v_rows from public.expenses
  where id=v_expense and title='Edited expense' and amount=12.00
    and paid_by=v_admin and created_by=v_member and status='active';
  if v_rows<>1 then
    raise exception 'TEST FAILED: authorized edit did not update the expense while preserving its creator';
  end if;
  select count(*) into v_rows from public.expense_splits
  where expense_id=v_expense and share_amount=4.00
    and user_id in (v_owner,v_admin,v_member);
  if v_rows<>3 then
    raise exception 'TEST FAILED: authorized edit did not replace the expense splits';
  end if;
  select count(*) into v_rows from public.trip_activity_logs
  where trip_id=v_trip and actor_user_id=v_admin
    and action='expense.updated' and entity_id=v_expense;
  if v_rows<>1 then
    raise exception 'TEST FAILED: successful expense edit audit record is missing';
  end if;

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);
  perform public.edit_expense(
    v_owner_edit_expense,'Owner edited expense','owner edit',11.00,'USD',v_owner,'STAY',current_date,
    null,'custom',jsonb_build_array(
      jsonb_build_object('user_id',v_owner,'share_amount',3.00),
      jsonb_build_object('user_id',v_admin,'share_amount',4.00),
      jsonb_build_object('user_id',v_member,'share_amount',4.00)
    )
  );
  select count(*) into v_rows from public.expenses
  where id=v_owner_edit_expense and title='Owner edited expense'
    and amount=11.00 and created_by=v_admin and paid_by=v_owner;
  if v_rows<>1 then
    raise exception 'TEST FAILED: owner could not edit an expense while preserving its creator';
  end if;
  select count(*) into v_rows from public.trip_activity_logs
  where trip_id=v_trip and actor_user_id=v_owner
    and action='expense.updated' and entity_id=v_owner_edit_expense;
  if v_rows<>1 then
    raise exception 'TEST FAILED: successful owner expense edit audit record is missing';
  end if;

  select jsonb_build_object(
    'expense',to_jsonb(e),
    'splits',coalesce((
      select jsonb_agg(to_jsonb(s) order by s.user_id)
      from public.expense_splits s where s.expense_id=e.id
    ),'[]'::jsonb)
  ) into v_before
  from public.expenses e where e.id=v_expense;
  select count(*) into v_void_logs_before
  from public.trip_activity_logs
  where trip_id=v_trip and action='expense.voided' and entity_id=v_expense;
  perform set_config('request.jwt.claim.sub',v_member::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_member::text,'role','authenticated')::text,true);
  begin
    perform public.void_expense(v_expense,'member is not permitted');
    raise exception 'TEST FAILED: member voided an expense without delete_expenses permission';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Expense not found or not authorized' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub',v_removed::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_removed::text,'role','authenticated')::text,true);
  begin
    perform public.void_expense(v_expense,'removed member');
    raise exception 'TEST FAILED: removed member voided an expense';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Expense not found or not authorized' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub',v_unrelated::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_unrelated::text,'role','authenticated')::text,true);
  begin
    perform public.void_expense(v_expense,'unrelated user');
    raise exception 'TEST FAILED: unrelated user voided another trip expense';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Expense not found or not authorized' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);
  select count(*) into v_void_logs_after
  from public.trip_activity_logs
  where trip_id=v_trip and action='expense.voided' and entity_id=v_expense;
  if v_void_logs_after<>v_void_logs_before then
    raise exception 'TEST FAILED: denied expense void attempts wrote audit records';
  end if;
  select jsonb_build_object(
    'expense',to_jsonb(e),
    'splits',coalesce((
      select jsonb_agg(to_jsonb(s) order by s.user_id)
      from public.expense_splits s where s.expense_id=e.id
    ),'[]'::jsonb)
  ) into v_after
  from public.expenses e where e.id=v_expense;
  if v_after is distinct from v_before then
    raise exception 'TEST FAILED: denied expense void attempts changed the expense or its splits';
  end if;

  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_admin::text,'role','authenticated')::text,true);
  perform public.void_expense(v_expense,'  preserved history  ');
  select count(*) into v_rows from public.expenses
  where id=v_expense and status='voided' and voided_by=v_admin
    and voided_at is not null and void_reason='preserved history';
  if v_rows<>1 then
    raise exception 'TEST FAILED: void did not preserve the expense history and normalized reason';
  end if;
  select count(*) into v_rows from public.expense_splits where expense_id=v_expense;
  if v_rows<>3 then
    raise exception 'TEST FAILED: void deleted historical expense splits';
  end if;
  select count(*) into v_rows from public.trip_activity_logs
  where trip_id=v_trip and actor_user_id=v_admin
    and action='expense.voided' and entity_id=v_expense;
  if v_rows<>1 then
    raise exception 'TEST FAILED: successful expense void audit record is missing';
  end if;
  select jsonb_build_object(
    'expense',to_jsonb(e),
    'splits',coalesce((
      select jsonb_agg(to_jsonb(s) order by s.user_id)
      from public.expense_splits s where s.expense_id=e.id
    ),'[]'::jsonb)
  ) into v_before
  from public.expenses e where e.id=v_expense;
  select count(*) into v_void_logs_before
  from public.trip_activity_logs
  where trip_id=v_trip and action='expense.voided' and entity_id=v_expense;
  begin
    perform public.void_expense(v_expense,'repeat');
    raise exception 'TEST FAILED: already voided expense was voided a second time';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Expense not found or not authorized' then raise; end if;
  end;
  begin
    perform public.edit_expense(
      v_expense,'Edit voided expense','should fail',12,'USD',v_admin,'FOOD',current_date,
      null,'custom',jsonb_build_array(
        jsonb_build_object('user_id',v_owner,'share_amount',4),
        jsonb_build_object('user_id',v_admin,'share_amount',4),
        jsonb_build_object('user_id',v_member,'share_amount',4)
      )
    );
    raise exception 'TEST FAILED: voided expense was edited';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Expense not found or not authorized' then raise; end if;
  end;
  select jsonb_build_object(
    'expense',to_jsonb(e),
    'splits',coalesce((
      select jsonb_agg(to_jsonb(s) order by s.user_id)
      from public.expense_splits s where s.expense_id=e.id
    ),'[]'::jsonb)
  ) into v_after
  from public.expenses e where e.id=v_expense;
  select count(*) into v_void_logs_after
  from public.trip_activity_logs
  where trip_id=v_trip and action='expense.voided' and entity_id=v_expense;
  if v_after is distinct from v_before or v_void_logs_after<>v_void_logs_before then
    raise exception 'TEST FAILED: rejected repeated void or voided-expense edit changed data or audit history';
  end if;

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);
  perform public.void_expense(v_owner_void_expense,null);
  select count(*) into v_rows from public.expenses
  where id=v_owner_void_expense and status='voided' and voided_by=v_owner
    and voided_at is not null and void_reason is null;
  if v_rows<>1 then
    raise exception 'TEST FAILED: owner could not void an expense or void metadata was incorrect';
  end if;

  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_admin::text,'role','authenticated')::text,true);
  v_missing_expense:=gen_random_uuid();
  if exists(select 1 from public.expenses where id=v_missing_expense) then
    raise exception 'TEST FAILED: generated nonexistent expense ID already exists';
  end if;
  select jsonb_build_object(
    'expenses',coalesce((
      select jsonb_agg(to_jsonb(e) order by e.id)
      from public.expenses e where e.trip_id=v_trip
    ),'[]'::jsonb),
    'splits',coalesce((
      select jsonb_agg(to_jsonb(s) order by s.id)
      from public.expense_splits s join public.expenses e on e.id=s.expense_id
      where e.trip_id=v_trip
    ),'[]'::jsonb),
    'audit',coalesce((
      select jsonb_agg(to_jsonb(l) order by l.id)
      from public.trip_activity_logs l where l.trip_id=v_trip
    ),'[]'::jsonb)
  ) into v_before;
  begin
    perform public.edit_expense(
      v_missing_expense,'Missing expense','no row',1.00,'USD',v_admin,'FOOD',current_date,
      null,'custom',jsonb_build_array(
        jsonb_build_object('user_id',v_owner,'share_amount',0.50),
        jsonb_build_object('user_id',v_admin,'share_amount',0.50)
      )
    );
    raise exception 'TEST FAILED: edit_expense accepted a nonexistent expense ID';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Expense not found or not authorized' then raise; end if;
  end;
  begin
    perform public.void_expense(v_missing_expense,'missing expense');
    raise exception 'TEST FAILED: void_expense accepted a nonexistent expense ID';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Expense not found or not authorized' then raise; end if;
  end;
  select jsonb_build_object(
    'expenses',coalesce((
      select jsonb_agg(to_jsonb(e) order by e.id)
      from public.expenses e where e.trip_id=v_trip
    ),'[]'::jsonb),
    'splits',coalesce((
      select jsonb_agg(to_jsonb(s) order by s.id)
      from public.expense_splits s join public.expenses e on e.id=s.expense_id
      where e.trip_id=v_trip
    ),'[]'::jsonb),
    'audit',coalesce((
      select jsonb_agg(to_jsonb(l) order by l.id)
      from public.trip_activity_logs l where l.trip_id=v_trip
    ),'[]'::jsonb)
  ) into v_after;
  if v_after is distinct from v_before then
    raise exception 'TEST FAILED: nonexistent expense operations changed expenses, splits, or audit rows';
  end if;
end
$edit_and_void_tests$;

do $settlement_lifecycle_tests$
declare
  v_owner uuid:=current_setting('travelmate.finance_owner')::uuid;
  v_admin uuid:=current_setting('travelmate.finance_admin')::uuid;
  v_member uuid:=current_setting('travelmate.finance_member')::uuid;
  v_removed uuid:=current_setting('travelmate.finance_removed')::uuid;
  v_unrelated uuid:=current_setting('travelmate.finance_unrelated')::uuid;
  v_trip uuid:=current_setting('travelmate.finance_settle_trip')::uuid;
  v_expense uuid;
  v_settlement uuid;
  v_actor uuid;
  v_rows integer;
  v_sqlstate text;
  v_status text;
  v_settled_at timestamptz;
  v_before jsonb;
  v_after jsonb;
  v_missing_snapshot_before jsonb;
  v_missing_snapshot_after jsonb;
  v_missing_settlement uuid;
begin
  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);
  v_expense:=public.create_expense_with_splits(
    v_trip,'Settlement balance','member owes owner',100,'USD',v_owner,'TRAVEL',current_date,'custom',
    jsonb_build_array(
      jsonb_build_object('user_id',v_owner,'share_amount',0),
      jsonb_build_object('user_id',v_member,'share_amount',100)
    ),null
  );

  foreach v_actor in array array[v_member,v_removed,v_unrelated] loop
    perform set_config('request.jwt.claim.sub',v_actor::text,true);
    perform set_config('request.jwt.claims',
      jsonb_build_object('sub',v_actor::text,'role','authenticated')::text,true);
    begin
      perform public.create_expense_settlement(v_trip,v_member,v_owner,10,'USD');
      raise exception 'TEST FAILED: unauthorized caller created a settlement';
    exception when raise_exception then
      get stacked diagnostics v_sqlstate=returned_sqlstate;
      if v_sqlstate<>'P0001' or sqlerrm<>'Invalid or unauthorized settlement' then raise; end if;
    end;
  end loop;

  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_admin::text,'role','authenticated')::text,true);
  begin
    perform public.create_expense_settlement(v_trip,v_member,v_member,10,'USD');
    raise exception 'TEST FAILED: same-user settlement was accepted';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Invalid or unauthorized settlement' then raise; end if;
  end;
  begin
    perform public.create_expense_settlement(v_trip,v_member,v_owner,10,'US');
    raise exception 'TEST FAILED: malformed settlement currency was accepted';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Invalid or unauthorized settlement' then raise; end if;
  end;
  begin
    perform public.create_expense_settlement(v_trip,v_member,v_owner,10,'INR');
    raise exception 'TEST FAILED: mismatched settlement currency was accepted';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Settlement currency must match trip currency' then raise; end if;
  end;
  begin
    perform public.create_expense_settlement(v_trip,v_member,v_removed,10,'USD');
    raise exception 'TEST FAILED: removed user was accepted as a settlement participant';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Both participants must be active members' then raise; end if;
  end;
  begin
    perform public.create_expense_settlement(v_trip,v_member,v_owner,101,'USD');
    raise exception 'TEST FAILED: settlement exceeded the available balance';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Settlement exceeds the current trip balance' then raise; end if;
  end;
  begin
    perform public.create_expense_settlement(v_trip,v_member,v_owner,0,'USD');
    raise exception 'TEST FAILED: zero settlement amount was accepted';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Settlement amount must be positive, within range, and precise to cents' then raise; end if;
  end;

  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_admin::text,'role','authenticated')::text,true);
  select count(*) into v_rows from public.expense_settlements where trip_id=v_trip;
  if v_rows<>0 then
    raise exception 'TEST FAILED: rejected settlement creation left settlement rows behind';
  end if;
  select count(*) into v_rows from public.trip_activity_logs
  where trip_id=v_trip and action='settlement.created';
  if v_rows<>0 then
    raise exception 'TEST FAILED: rejected settlement creation left audit records behind';
  end if;

  v_settlement:=public.create_expense_settlement(v_trip,v_member,v_owner,100,'USD');
  if v_settlement is null then
    raise exception 'TEST FAILED: authorized admin did not create a valid settlement at the available balance';
  end if;
  select count(*) into v_rows from public.expense_settlements
  where id=v_settlement and trip_id=v_trip and status='pending'
    and from_user_id=v_member and to_user_id=v_owner and amount=100
    and currency_code='USD' and created_by=v_admin;
  if v_rows<>1 then
    raise exception 'TEST FAILED: created settlement did not persist its participants, amount, currency, and actor';
  end if;

  select jsonb_build_object(
    'settlements',coalesce((
      select jsonb_agg(to_jsonb(s) order by s.id)
      from public.expense_settlements s where s.trip_id=v_trip
    ),'[]'::jsonb),
    'audit',coalesce((
      select jsonb_agg(to_jsonb(l) order by l.id)
      from public.trip_activity_logs l where l.trip_id=v_trip
    ),'[]'::jsonb)
  ) into v_missing_snapshot_before;
  begin
    perform public.create_expense_settlement(v_trip,v_member,v_owner,null,'USD');
    raise exception 'TEST FAILED: null settlement amount was accepted';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Settlement amount is required' then raise; end if;
  end;
  begin
    perform public.create_expense_settlement(v_trip,v_member,v_owner,10.001,'USD');
    raise exception 'TEST FAILED: sub-cent settlement amount was accepted';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Settlement amount must be positive, within range, and precise to cents' then raise; end if;
  end;
  begin
    perform public.create_expense_settlement(v_trip,v_member,v_owner,10000000000,'USD');
    raise exception 'TEST FAILED: out-of-range settlement amount was accepted';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Settlement amount must be positive, within range, and precise to cents' then raise; end if;
  end;
  select jsonb_build_object(
    'settlements',coalesce((
      select jsonb_agg(to_jsonb(s) order by s.id)
      from public.expense_settlements s where s.trip_id=v_trip
    ),'[]'::jsonb),
    'audit',coalesce((
      select jsonb_agg(to_jsonb(l) order by l.id)
      from public.trip_activity_logs l where l.trip_id=v_trip
    ),'[]'::jsonb)
  ) into v_missing_snapshot_after;
  if v_missing_snapshot_after is distinct from v_missing_snapshot_before then
    raise exception 'TEST FAILED: invalid settlement amounts changed settlement or audit rows';
  end if;

  foreach v_actor in array array[v_member,v_removed,v_unrelated] loop
    perform set_config('request.jwt.claim.sub',v_actor::text,true);
    perform set_config('request.jwt.claims',
      jsonb_build_object('sub',v_actor::text,'role','authenticated')::text,true);
    begin
      perform public.settle_expense_settlement(v_settlement);
      raise exception 'TEST FAILED: unauthorized caller settled a settlement';
    exception when raise_exception then
      get stacked diagnostics v_sqlstate=returned_sqlstate;
      if v_sqlstate<>'P0001' or sqlerrm<>'Settlement not found or not authorized' then raise; end if;
    end;
    begin
      perform public.cancel_expense_settlement(v_settlement,'unauthorized caller');
      raise exception 'TEST FAILED: unauthorized caller cancelled a settlement';
    exception when raise_exception then
      get stacked diagnostics v_sqlstate=returned_sqlstate;
      if v_sqlstate<>'P0001' or sqlerrm<>'Settlement not found or not authorized' then raise; end if;
    end;
  end loop;
  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_admin::text,'role','authenticated')::text,true);
  select count(*) into v_rows from public.expense_settlements
  where id=v_settlement and status='pending';
  if v_rows<>1 then
    raise exception 'TEST FAILED: unauthorized settlement transitions changed the pending row';
  end if;
  if (select count(*) from public.trip_activity_logs
      where trip_id=v_trip and entity_id=v_settlement
        and action in ('settlement.completed','settlement.cancelled'))<>0 then
    raise exception 'TEST FAILED: unauthorized settlement transitions wrote audit records';
  end if;

  v_missing_settlement:=gen_random_uuid();
  if exists(select 1 from public.expense_settlements where id=v_missing_settlement) then
    raise exception 'TEST FAILED: generated nonexistent settlement ID already exists';
  end if;
  select jsonb_build_object(
    'settlements',coalesce((
      select jsonb_agg(to_jsonb(s) order by s.id)
      from public.expense_settlements s where s.trip_id=v_trip
    ),'[]'::jsonb),
    'audit',coalesce((
      select jsonb_agg(to_jsonb(l) order by l.id)
      from public.trip_activity_logs l where l.trip_id=v_trip
    ),'[]'::jsonb)
  ) into v_missing_snapshot_before;
  begin
    perform public.settle_expense_settlement(v_missing_settlement);
    raise exception 'TEST FAILED: settle_expense_settlement accepted a nonexistent settlement ID';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Settlement not found or not authorized' then raise; end if;
  end;
  begin
    perform public.cancel_expense_settlement(v_missing_settlement,'missing settlement');
    raise exception 'TEST FAILED: cancel_expense_settlement accepted a nonexistent settlement ID';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Settlement not found or not authorized' then raise; end if;
  end;
  select jsonb_build_object(
    'settlements',coalesce((
      select jsonb_agg(to_jsonb(s) order by s.id)
      from public.expense_settlements s where s.trip_id=v_trip
    ),'[]'::jsonb),
    'audit',coalesce((
      select jsonb_agg(to_jsonb(l) order by l.id)
      from public.trip_activity_logs l where l.trip_id=v_trip
    ),'[]'::jsonb)
  ) into v_missing_snapshot_after;
  if v_missing_snapshot_after is distinct from v_missing_snapshot_before then
    raise exception 'TEST FAILED: nonexistent settlement operations changed settlements or audit rows';
  end if;

  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_admin::text,'role','authenticated')::text,true);
  perform public.settle_expense_settlement(v_settlement);
  select status,settled_at into v_status,v_settled_at
  from public.expense_settlements where id=v_settlement;
  if v_status is distinct from 'settled' or v_settled_at is null then
    raise exception 'TEST FAILED: settlement was not marked settled with a timestamp';
  end if;
  select to_jsonb(s) into v_before
  from public.expense_settlements s where s.id=v_settlement;
  select count(*) into v_rows from public.trip_activity_logs
  where trip_id=v_trip and actor_user_id=v_admin
    and action='settlement.completed' and entity_id=v_settlement;
  if v_rows<>1 then
    raise exception 'TEST FAILED: successful settlement audit record is missing';
  end if;
  begin
    perform public.settle_expense_settlement(v_settlement);
    raise exception 'TEST FAILED: settled settlement was settled a second time';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Settlement not found or not authorized' then raise; end if;
  end;
  begin
    perform public.cancel_expense_settlement(v_settlement,'too late');
    raise exception 'TEST FAILED: settled settlement was cancelled';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Settlement not found or not authorized' then raise; end if;
  end;
  select to_jsonb(s) into v_after
  from public.expense_settlements s where s.id=v_settlement;
  if v_after is distinct from v_before then
    raise exception 'TEST FAILED: rejected repeated settlement transitions changed the settlement row';
  end if;
  if (select count(*) from public.trip_activity_logs
      where trip_id=v_trip and entity_id=v_settlement
        and action in ('settlement.completed','settlement.cancelled'))<>1 then
    raise exception 'TEST FAILED: rejected settlement transitions changed audit history';
  end if;
end
$settlement_lifecycle_tests$;

do $settlement_cancel_tests$
declare
  v_owner uuid:=current_setting('travelmate.finance_owner')::uuid;
  v_admin uuid:=current_setting('travelmate.finance_admin')::uuid;
  v_member uuid:=current_setting('travelmate.finance_member')::uuid;
  v_trip uuid:=current_setting('travelmate.finance_cancel_trip')::uuid;
  v_expense uuid;
  v_settlement uuid;
  v_rows integer;
  v_status text;
  v_cancelled_at timestamptz;
  v_sqlstate text;
  v_before jsonb;
  v_after jsonb;
begin
  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);
  v_expense:=public.create_expense_with_splits(
    v_trip,'Cancellation balance','member owes owner',100,'USD',v_owner,'TRAVEL',current_date,'custom',
    jsonb_build_array(
      jsonb_build_object('user_id',v_owner,'share_amount',0),
      jsonb_build_object('user_id',v_member,'share_amount',100)
    ),null
  );
  v_settlement:=public.create_expense_settlement(v_trip,v_member,v_owner,100,'USD');

  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_admin::text,'role','authenticated')::text,true);
  perform public.cancel_expense_settlement(v_settlement,'  cancelled in test  ');
  select status,cancelled_at into v_status,v_cancelled_at
  from public.expense_settlements where id=v_settlement;
  if v_status is distinct from 'cancelled' or v_cancelled_at is null then
    raise exception 'TEST FAILED: settlement was not cancelled with a timestamp';
  end if;
  select count(*) into v_rows from public.expense_settlements
  where id=v_settlement and status='cancelled' and cancelled_at is not null;
  if v_rows<>1 then
    raise exception 'TEST FAILED: cancelled settlement state was not persisted';
  end if;
  select count(*) into v_rows from public.trip_activity_logs
  where trip_id=v_trip and actor_user_id=v_admin
    and action='settlement.cancelled' and entity_id=v_settlement
    and metadata->>'reason'='  cancelled in test  ';
  if v_rows<>1 then
    raise exception 'TEST FAILED: settlement cancellation audit record or reason is incorrect';
  end if;
  select to_jsonb(s) into v_before
  from public.expense_settlements s where s.id=v_settlement;
  begin
    perform public.cancel_expense_settlement(v_settlement,'repeat');
    raise exception 'TEST FAILED: cancelled settlement was cancelled a second time';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Settlement not found or not authorized' then raise; end if;
  end;
  begin
    perform public.settle_expense_settlement(v_settlement);
    raise exception 'TEST FAILED: cancelled settlement was settled';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Settlement not found or not authorized' then raise; end if;
  end;
  select to_jsonb(s) into v_after
  from public.expense_settlements s where s.id=v_settlement;
  if v_after is distinct from v_before then
    raise exception 'TEST FAILED: rejected cancelled-settlement transitions changed the settlement row';
  end if;
  if (select count(*) from public.trip_activity_logs
      where trip_id=v_trip and entity_id=v_settlement
        and action in ('settlement.completed','settlement.cancelled'))<>1 then
    raise exception 'TEST FAILED: rejected cancelled-settlement transition changed audit history';
  end if;
  if (select count(*) from public.expenses where id=v_expense and status='active')<>1 then
    raise exception 'TEST FAILED: settlement cancellation changed its underlying expense';
  end if;
end
$settlement_cancel_tests$;

do $pending_edit_guard_tests$
declare
  v_owner uuid:=current_setting('travelmate.finance_owner')::uuid;
  v_admin uuid:=current_setting('travelmate.finance_admin')::uuid;
  v_member uuid:=current_setting('travelmate.finance_member')::uuid;
  v_trip uuid:=current_setting('travelmate.finance_edit_guard_trip')::uuid;
  v_expense uuid;
  v_settlement uuid;
  v_before jsonb;
  v_after jsonb;
  v_sqlstate text;
begin
  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);
  v_expense:=public.create_expense_with_splits(
    v_trip,'Edit guard balance','member owes owner',100,'USD',v_owner,'TRAVEL',current_date,'custom',
    jsonb_build_array(
      jsonb_build_object('user_id',v_owner,'share_amount',0),
      jsonb_build_object('user_id',v_member,'share_amount',100)
    ),null
  );
  v_settlement:=public.create_expense_settlement(v_trip,v_member,v_owner,100,'USD');
  select jsonb_build_object(
    'expense',to_jsonb(e),
    'splits',coalesce((
      select jsonb_agg(to_jsonb(s) order by s.user_id)
      from public.expense_splits s where s.expense_id=e.id
    ),'[]'::jsonb),
    'settlement',to_jsonb(st)
  ) into v_before
  from public.expenses e
  join public.expense_settlements st on st.id=v_settlement
  where e.id=v_expense;

  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_admin::text,'role','authenticated')::text,true);
  begin
    perform public.edit_expense(
      v_expense,'Would break settlement','must roll back',50,'USD',v_owner,'TRAVEL',current_date,
      null,'custom',jsonb_build_array(
        jsonb_build_object('user_id',v_owner,'share_amount',0),
        jsonb_build_object('user_id',v_member,'share_amount',50)
      )
    );
    raise exception 'TEST FAILED: edit that invalidates a pending settlement was accepted';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Expense change would invalidate a pending settlement' then raise; end if;
  end;
  select jsonb_build_object(
    'expense',to_jsonb(e),
    'splits',coalesce((
      select jsonb_agg(to_jsonb(s) order by s.user_id)
      from public.expense_splits s where s.expense_id=e.id
    ),'[]'::jsonb),
    'settlement',to_jsonb(st)
  ) into v_after
  from public.expenses e
  join public.expense_settlements st on st.id=v_settlement
  where e.id=v_expense;
  if v_after is distinct from v_before then
    raise exception 'TEST FAILED: failed settlement-protecting edit left partial expense, split, or settlement changes';
  end if;
  if (select count(*) from public.trip_activity_logs
      where trip_id=v_trip and entity_id=v_expense and action='expense.updated')<>0 then
    raise exception 'TEST FAILED: failed settlement-protecting edit wrote an audit record';
  end if;
end
$pending_edit_guard_tests$;

do $pending_void_guard_tests$
declare
  v_owner uuid:=current_setting('travelmate.finance_owner')::uuid;
  v_admin uuid:=current_setting('travelmate.finance_admin')::uuid;
  v_member uuid:=current_setting('travelmate.finance_member')::uuid;
  v_trip uuid:=current_setting('travelmate.finance_void_guard_trip')::uuid;
  v_expense uuid;
  v_settlement uuid;
  v_before jsonb;
  v_after jsonb;
  v_sqlstate text;
begin
  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_owner::text,'role','authenticated')::text,true);
  v_expense:=public.create_expense_with_splits(
    v_trip,'Void guard balance','member owes owner',100,'USD',v_owner,'TRAVEL',current_date,'custom',
    jsonb_build_array(
      jsonb_build_object('user_id',v_owner,'share_amount',0),
      jsonb_build_object('user_id',v_member,'share_amount',100)
    ),null
  );
  v_settlement:=public.create_expense_settlement(v_trip,v_member,v_owner,100,'USD');
  select jsonb_build_object(
    'expense',to_jsonb(e),
    'splits',coalesce((
      select jsonb_agg(to_jsonb(s) order by s.user_id)
      from public.expense_splits s where s.expense_id=e.id
    ),'[]'::jsonb),
    'settlement',to_jsonb(st)
  ) into v_before
  from public.expenses e
  join public.expense_settlements st on st.id=v_settlement
  where e.id=v_expense;

  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_admin::text,'role','authenticated')::text,true);
  begin
    perform public.void_expense(v_expense,'would invalidate settlement');
    raise exception 'TEST FAILED: void that invalidates a pending settlement was accepted';
  exception when raise_exception then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'P0001' or sqlerrm<>'Expense change would invalidate a pending settlement' then raise; end if;
  end;
  select jsonb_build_object(
    'expense',to_jsonb(e),
    'splits',coalesce((
      select jsonb_agg(to_jsonb(s) order by s.user_id)
      from public.expense_splits s where s.expense_id=e.id
    ),'[]'::jsonb),
    'settlement',to_jsonb(st)
  ) into v_after
  from public.expenses e
  join public.expense_settlements st on st.id=v_settlement
  where e.id=v_expense;
  if v_after is distinct from v_before then
    raise exception 'TEST FAILED: failed settlement-protecting void left partial expense, split, or settlement changes';
  end if;
  if (select count(*) from public.trip_activity_logs
      where trip_id=v_trip and entity_id=v_expense and action='expense.voided')<>0 then
    raise exception 'TEST FAILED: failed settlement-protecting void wrote an audit record';
  end if;
end
$pending_void_guard_tests$;

do $direct_dml_denial_tests$
declare
  v_owner uuid:=current_setting('travelmate.finance_owner')::uuid;
  v_member uuid:=current_setting('travelmate.finance_member')::uuid;
  v_removed uuid:=current_setting('travelmate.finance_removed')::uuid;
  v_trip uuid:=current_setting('travelmate.finance_split_trip')::uuid;
  v_expense uuid:=current_setting('travelmate.finance_custom_expense')::uuid;
  v_settlement_trip uuid:=current_setting('travelmate.finance_settle_trip')::uuid;
  v_settlement_id uuid;
  v_split_id uuid;
  v_expense_count integer;
  v_split_count integer;
  v_settlement_count integer;
  v_audit_count integer;
  v_table text;
  v_operation text;
  v_sqlstate text;
begin
  perform set_config('request.jwt.claim.sub',v_member::text,true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub',v_member::text,'role','authenticated')::text,true);

  for v_table in select name from (values
    ('public.expenses'),('public.expense_splits'),('public.expense_settlements')
  ) as finance_tables(name)
  loop
    foreach v_operation in array array['INSERT','UPDATE','DELETE'] loop
      if has_table_privilege('authenticated',v_table,v_operation) then
        raise exception 'TEST FAILED: authenticated unexpectedly has % privilege on %',v_operation,v_table;
      end if;
    end loop;
  end loop;

  select id into v_split_id from public.expense_splits
  where expense_id=v_expense order by user_id limit 1;
  select id into v_settlement_id from public.expense_settlements
  where trip_id=v_settlement_trip order by created_at limit 1;
  if v_split_id is null or v_settlement_id is null then
    raise exception 'TEST FAILED: direct-DML denial fixture rows are missing';
  end if;
  select count(*) into v_expense_count from public.expenses where trip_id=v_trip;
  select count(*) into v_split_count from public.expense_splits s
  join public.expenses e on e.id=s.expense_id where e.trip_id=v_trip;
  select count(*) into v_settlement_count
  from public.expense_settlements where trip_id=v_settlement_trip;
  select count(*) into v_audit_count from public.trip_activity_logs
  where trip_id in (v_trip,v_settlement_trip);

  begin
    insert into public.expenses(trip_id,title,amount,currency_code,paid_by,created_by,category)
    values(v_trip,'Direct table insert',1,'USD',v_owner,v_member,'OTHER');
    raise exception 'TEST FAILED: authenticated directly inserted an expense';
  exception when insufficient_privilege then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'42501' then raise; end if;
  end;
  begin
    update public.expenses set title='Direct table update' where id=v_expense;
    raise exception 'TEST FAILED: authenticated directly updated an expense';
  exception when insufficient_privilege then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'42501' then raise; end if;
  end;
  begin
    delete from public.expenses where id=v_expense;
    raise exception 'TEST FAILED: authenticated directly deleted an expense';
  exception when insufficient_privilege then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'42501' then raise; end if;
  end;

  begin
    insert into public.expense_splits(expense_id,user_id,share_amount)
    values(v_expense,v_removed,0);
    raise exception 'TEST FAILED: authenticated directly inserted an expense split';
  exception when insufficient_privilege then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'42501' then raise; end if;
  end;
  begin
    update public.expense_splits set share_amount=0 where id=v_split_id;
    raise exception 'TEST FAILED: authenticated directly updated an expense split';
  exception when insufficient_privilege then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'42501' then raise; end if;
  end;
  begin
    delete from public.expense_splits where id=v_split_id;
    raise exception 'TEST FAILED: authenticated directly deleted an expense split';
  exception when insufficient_privilege then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'42501' then raise; end if;
  end;

  begin
    insert into public.expense_settlements(
      trip_id,from_user_id,to_user_id,amount,currency_code,created_by
    ) values(v_settlement_trip,v_member,v_owner,1,'USD',v_member);
    raise exception 'TEST FAILED: authenticated directly inserted a settlement';
  exception when insufficient_privilege then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'42501' then raise; end if;
  end;
  begin
    update public.expense_settlements set amount=1 where id=v_settlement_id;
    raise exception 'TEST FAILED: authenticated directly updated a settlement';
  exception when insufficient_privilege then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'42501' then raise; end if;
  end;
  begin
    delete from public.expense_settlements where id=v_settlement_id;
    raise exception 'TEST FAILED: authenticated directly deleted a settlement';
  exception when insufficient_privilege then
    get stacked diagnostics v_sqlstate=returned_sqlstate;
    if v_sqlstate<>'42501' then raise; end if;
  end;
  if (select count(*) from public.expenses where trip_id=v_trip)<>v_expense_count
    or (select count(*) from public.expense_splits s
        join public.expenses e on e.id=s.expense_id where e.trip_id=v_trip)<>v_split_count
    or (select count(*) from public.expense_settlements where trip_id=v_settlement_trip)<>v_settlement_count
    or (select count(*) from public.trip_activity_logs
        where trip_id in (v_trip,v_settlement_trip))<>v_audit_count then
    raise exception 'TEST FAILED: denied direct finance-table DML changed rows or audit history';
  end if;
end
$direct_dml_denial_tests$;

reset role;
set constraints all immediate;
rollback;
