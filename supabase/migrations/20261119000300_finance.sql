-- TravelMate baseline v3.2 finance: finite, bounded numeric values and preserved void history.
create table public.expenses (
 id uuid primary key default gen_random_uuid(),
 trip_id uuid not null references public.trips(id) on delete restrict,
 title text not null check(length(trim(title)) between 1 and 180),
 description text not null default '',
 amount numeric not null,
 currency_code text not null default 'INR' check(currency_code ~ '^[A-Z]{3}$'),
 paid_by uuid not null references public.profiles(id) on delete restrict,
 created_by uuid not null references public.profiles(id) on delete restrict,
 category text not null check(category in ('TRAVEL','FOOD','SIGHTSEEING','STAY','SHOPPING','TRANSPORT','OTHER')),
 expense_date date not null default current_date,
 notes text not null default '',
 split_method text not null default 'equal' check(split_method in ('equal','custom','percentage','shares')),
 status text not null default 'active' check(status in ('active','voided')),
 voided_by uuid references public.profiles(id) on delete restrict,
 voided_at timestamptz,
 void_reason text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check((status='voided' and voided_by is not null and voided_at is not null) or (status='active' and voided_by is null and voided_at is null)),
 foreign key(trip_id,currency_code) references public.trips(id,currency) on delete restrict,
 constraint expenses_amount_valid check(
  lower(amount::text) not in ('nan','infinity','-infinity')
  and amount > 0
  and amount <= 9999999999.99
  and amount = round(amount,2)
 )
);
create index expenses_trip_date_idx on public.expenses(trip_id,expense_date desc);
create trigger expenses_set_updated_at before update on public.expenses
for each row execute function public.set_updated_at();

create table public.expense_splits (
 id uuid primary key default gen_random_uuid(),
 expense_id uuid not null references public.expenses(id) on delete restrict,
 user_id uuid not null references public.profiles(id) on delete restrict,
 share_amount numeric not null,
 percentage numeric,
 shares numeric,
 created_at timestamptz not null default now(),
 unique(expense_id,user_id),
 constraint expense_splits_share_amount_valid check(
  lower(share_amount::text) not in ('nan','infinity','-infinity')
  and share_amount >= 0
  and share_amount <= 9999999999.99
  and share_amount = round(share_amount,2)
 ),
 constraint expense_splits_percentage_valid check(
  percentage is null or (
   lower(percentage::text) not in ('nan','infinity','-infinity')
   and percentage >= 0
   and percentage <= 100
   and percentage = round(percentage,4)
  )
 ),
 constraint expense_splits_shares_valid check(
  shares is null or (
   lower(shares::text) not in ('nan','infinity','-infinity')
   and shares >= 0
   and shares <= 99999999.9999
   and shares = round(shares,4)
  )
 )
);
create index expense_splits_user_idx on public.expense_splits(user_id);

create table public.expense_settlements (
 id uuid primary key default gen_random_uuid(),
 trip_id uuid not null references public.trips(id) on delete restrict,
 from_user_id uuid not null references public.profiles(id) on delete restrict,
 to_user_id uuid not null references public.profiles(id) on delete restrict,
 amount numeric not null,
 currency_code text not null default 'INR' check(currency_code ~ '^[A-Z]{3}$'),
 status text not null default 'pending' check(status in ('pending','settled','cancelled')),
 created_by uuid not null references public.profiles(id) on delete restrict,
 settled_at timestamptz,
 cancelled_at timestamptz,
 created_at timestamptz not null default now(),
 check(from_user_id<>to_user_id),
 check((status='settled' and settled_at is not null) or (status<>'settled' and settled_at is null)),
 check((status='cancelled' and cancelled_at is not null) or (status<>'cancelled' and cancelled_at is null)),
 foreign key(trip_id,currency_code) references public.trips(id,currency) on delete restrict,
 constraint expense_settlements_amount_valid check(
  lower(amount::text) not in ('nan','infinity','-infinity')
  and amount > 0
  and amount <= 9999999999.99
  and amount = round(amount,2)
 )
);
create index settlements_trip_status_idx on public.expense_settlements(trip_id,status);

alter table public.expenses enable row level security;
alter table public.expense_splits enable row level security;
alter table public.expense_settlements enable row level security;
revoke all on public.expenses,public.expense_splits,public.expense_settlements from public,anon,authenticated;
