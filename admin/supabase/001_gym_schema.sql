-- All Fitness admin: everything lives in its own "gym" schema,
-- separate from the other app's tables in "public".
create schema if not exists gym;

-- Only users whose app_metadata.gym_role = 'admin' may touch gym data.
create or replace function gym.is_admin() returns boolean
language sql stable as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'gym_role') = 'admin', false)
$$;

create table if not exists gym.settings (
  id int primary key default 1 check (id = 1),
  gym_name text not null default 'All Fitness Health Club',
  phone text not null default '+91 93557 71777',
  address text not null default 'Shaktifarm, Udham Singh Nagar, Uttarakhand 263151',
  admission_fee int not null default 500 check (admission_fee >= 0),
  close_time time not null default '22:30',
  upi_id text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists gym.plans (
  id text primary key,
  name text not null,
  tag text not null,
  monthly_price int not null check (monthly_price >= 0),
  sort int not null default 0,
  active boolean not null default true
);

create table if not exists gym.members (
  id uuid primary key default gen_random_uuid(),
  member_no int generated always as identity unique,
  full_name text not null,
  phone text not null,
  gender text not null default 'male' check (gender in ('male', 'female', 'other')),
  dob date,
  address text,
  joined_on date not null default current_date,
  notes text,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists gym.memberships (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references gym.members(id) on delete cascade,
  plan_id text not null references gym.plans(id),
  months int not null check (months in (1, 3, 6)),
  start_date date not null,
  end_date date not null,
  due_date date not null,
  monthly_price int not null check (monthly_price >= 0),
  base_amount int not null check (base_amount >= 0),
  discount int not null default 0 check (discount >= 0),
  admission_fee int not null default 0 check (admission_fee >= 0),
  total int generated always as (greatest(base_amount - discount + admission_fee, 0)) stored,
  note text,
  created_at timestamptz not null default now(),
  check (end_date > start_date)
);
create index if not exists memberships_member_idx on gym.memberships(member_id, end_date desc);

create table if not exists gym.payments (
  id uuid primary key default gen_random_uuid(),
  receipt_no int generated always as identity (start with 1001) unique,
  membership_id uuid not null references gym.memberships(id) on delete cascade,
  member_id uuid not null references gym.members(id) on delete cascade,
  amount int not null check (amount > 0),
  paid_on date not null default current_date,
  method text not null default 'cash' check (method in ('cash', 'upi', 'card', 'other')),
  note text,
  created_at timestamptz not null default now()
);
create index if not exists payments_membership_idx on gym.payments(membership_id);
create index if not exists payments_paid_on_idx on gym.payments(paid_on desc);

create table if not exists gym.attendance (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references gym.members(id) on delete cascade,
  check_in timestamptz not null default now(),
  check_out timestamptz,
  check (check_out is null or check_out >= check_in)
);
create index if not exists attendance_member_idx on gym.attendance(member_id, check_in desc);
create index if not exists attendance_day_idx on gym.attendance(check_in desc);

-- Membership with money + validity status (dates are IST).
create or replace view gym.membership_status with (security_invoker = true) as
with today as (select (now() at time zone 'Asia/Kolkata')::date as d)
select
  ms.*,
  p.name as plan_name,
  coalesce(pay.paid, 0)::int as paid,
  greatest(ms.total - coalesce(pay.paid, 0), 0)::int as balance,
  case
    when ms.total - coalesce(pay.paid, 0) <= 0 then 'paid'
    when (select d from today) > ms.due_date then 'overdue'
    else 'due'
  end as fee_status,
  case
    when (select d from today) < ms.start_date then 'upcoming'
    when (select d from today) >= ms.end_date then 'expired'
    else 'active'
  end as validity,
  (ms.end_date - (select d from today))::int as days_left
from gym.memberships ms
join gym.plans p on p.id = ms.plan_id
left join (
  select membership_id, sum(amount) as paid from gym.payments group by membership_id
) pay on pay.membership_id = ms.id;

-- One row per member: latest membership + total outstanding + last visit.
create or replace view gym.member_overview with (security_invoker = true) as
select
  m.*,
  cur.id as membership_id,
  cur.plan_id,
  cur.plan_name,
  cur.months,
  cur.start_date,
  cur.end_date,
  cur.validity,
  cur.days_left,
  cur.fee_status as current_fee_status,
  coalesce(owed.balance, 0)::int as outstanding,
  coalesce(owed.overdue, 0)::int as overdue_amount,
  case
    when m.archived then 'archived'
    when cur.id is null then 'new'
    when cur.validity = 'expired' then 'expired'
    when cur.validity = 'active' and cur.days_left <= 7 then 'expiring'
    else 'active'
  end as status,
  last.check_in as last_check_in
from gym.members m
left join lateral (
  select * from gym.membership_status s
  where s.member_id = m.id
  order by s.start_date desc
  limit 1
) cur on true
left join lateral (
  select sum(balance) as balance,
         sum(case when fee_status = 'overdue' then balance else 0 end) as overdue
  from gym.membership_status s where s.member_id = m.id
) owed on true
left join lateral (
  select check_in from gym.attendance a where a.member_id = m.id
  order by check_in desc limit 1
) last on true;

-- Close any check-ins left open from earlier days at closing time.
create or replace function gym.auto_checkout() returns int
language plpgsql security invoker as $$
declare n int;
begin
  if not gym.is_admin() then return 0; end if;
  update gym.attendance a
     set check_out = (((a.check_in at time zone 'Asia/Kolkata')::date + s.close_time)
                      at time zone 'Asia/Kolkata')
    from gym.settings s
   where a.check_out is null
     and (a.check_in at time zone 'Asia/Kolkata')::date < (now() at time zone 'Asia/Kolkata')::date;
  get diagnostics n = row_count;
  return n;
end $$;

-- Row level security: admin only.
do $$
declare t text;
begin
  foreach t in array array['settings','plans','members','memberships','payments','attendance'] loop
    execute format('alter table gym.%I enable row level security', t);
    execute format('drop policy if exists gym_admin_all on gym.%I', t);
    execute format('create policy gym_admin_all on gym.%I for all to authenticated using (gym.is_admin()) with check (gym.is_admin())', t);
  end loop;
end $$;

revoke all on schema gym from anon;
grant usage on schema gym to authenticated, service_role;
grant select, insert, update, delete on all tables in schema gym to authenticated;
grant all on all tables in schema gym to service_role;
grant usage, select on all sequences in schema gym to authenticated, service_role;
grant execute on all functions in schema gym to authenticated, service_role;

insert into gym.settings (id) values (1) on conflict do nothing;
insert into gym.plans (id, name, tag, monthly_price, sort) values
  ('strength', 'Strength', 'Gym Equipment', 500, 1),
  ('complete', 'Complete', 'Gym + Cardio', 800, 2)
on conflict (id) do nothing;
