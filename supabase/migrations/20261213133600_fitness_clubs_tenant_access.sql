-- Fresh destination only. Never overlay the legacy gym schema.
create schema gym;
create schema club_private;
revoke all on schema gym,club_private from public,anon,authenticated;
grant usage on schema gym to anon,authenticated,service_role;
grant usage on schema club_private to authenticated;
alter default privileges in schema gym revoke execute on functions from public;
create table gym.organizations(
 id uuid primary key default gen_random_uuid(), slug text unique not null,
 prefix text unique not null, name text not null, active boolean not null default true
);
create table gym.branches(
 organization_id uuid references gym.organizations not null,
 id uuid default gen_random_uuid() primary key, name text not null,
 unique(organization_id,id),unique(organization_id,name)
);
create table gym.organization_users(
 user_id uuid primary key references auth.users(id),
 organization_id uuid not null references gym.organizations,
 login_id text unique not null, role text not null check(role in ('owner','staff')),
 active boolean not null default false, valid_from timestamptz not null default now(),
 unique(organization_id,user_id)
);
create table gym.branch_users(
 organization_id uuid not null, branch_id uuid not null, user_id uuid not null,
 primary key(user_id,branch_id),
 foreign key(organization_id,user_id) references gym.organization_users(organization_id,user_id),
 foreign key(organization_id,branch_id) references gym.branches(organization_id,id)
);
create table gym.number_counters(
 organization_id uuid primary key references gym.organizations,
 member_no int not null default 0, receipt_no int not null default 1000
);
create table gym.audit_logs(
 id bigint generated always as identity primary key, organization_id uuid not null references gym.organizations,
 actor uuid, action text not null, subject text, details jsonb, created_at timestamptz not null default now()
);
create index audit_recent on gym.audit_logs(organization_id,created_at desc);

-- Validate membership against live account and session state on each statement.
create function club_private.org() returns uuid language sql stable security definer set search_path='' as $$
 select u.organization_id from gym.organization_users u join gym.organizations o on o.id=u.organization_id
 join auth.sessions s on s.user_id=u.user_id and s.created_at>=u.valid_from
 where u.user_id=auth.uid() and s.id=(auth.jwt()->>'session_id')::uuid and u.active and o.active
$$;
create function club_private.owner() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from gym.organization_users where user_id=auth.uid() and role='owner' and organization_id=club_private.org())
$$;
create function club_private.allowed_branches() returns uuid[] language sql stable security definer set search_path='' as $$
 select array(select b.id from gym.branches b where b.organization_id=club_private.org()
 and (club_private.owner() or exists(select from gym.branch_users a where a.user_id=auth.uid() and a.branch_id=b.id))
 order by b.name,b.id)
$$;
create function club_private.home_branch() returns uuid language sql stable as $$
 select (club_private.allowed_branches())[1]
$$;
create table if not exists gym.settings (
  organization_id uuid primary key references gym.organizations,
  gym_name text not null default '',
  phone text not null default '',
  address text not null default '',
  admission_fee int not null default 0 check (admission_fee >= 0),
  close_time time not null default '22:30',
  upi_id text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists gym.plans (
  organization_id uuid references gym.organizations, id text, primary key(organization_id,id),
  name text not null,
  tag text not null,
  monthly_price int not null check (monthly_price >= 0),
  sort int not null default 0,
  active boolean not null default true
);

create table if not exists gym.members (
  organization_id uuid not null default club_private.org(),
  branch_id uuid not null default club_private.home_branch(),
  foreign key(organization_id,branch_id) references gym.branches(organization_id,id),
  unique(organization_id,branch_id,id),
  id uuid primary key default gen_random_uuid(),
  member_no int not null, unique(organization_id,member_no),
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
  organization_id uuid not null default club_private.org(),
  branch_id uuid not null default club_private.home_branch(),
  foreign key(organization_id,branch_id) references gym.branches(organization_id,id),
  unique(organization_id,branch_id,id),
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null, foreign key(organization_id,branch_id,member_id) references gym.members(organization_id,branch_id,id) on delete cascade,
  unique(organization_id,branch_id,member_id,id), plan_id text not null, foreign key(organization_id,plan_id) references gym.plans,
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
  organization_id uuid not null default club_private.org(),
  branch_id uuid not null default club_private.home_branch(),
  foreign key(organization_id,branch_id) references gym.branches(organization_id,id),
  unique(organization_id,branch_id,id),
  id uuid primary key default gen_random_uuid(),
  receipt_no int not null, unique(organization_id,receipt_no),
  membership_id uuid not null, foreign key(organization_id,branch_id,member_id,membership_id) references gym.memberships(organization_id,branch_id,member_id,id) on delete cascade,
  member_id uuid not null, foreign key(organization_id,branch_id,member_id) references gym.members(organization_id,branch_id,id) on delete cascade,
  amount int not null check (amount > 0),
  paid_on date not null default current_date,
  method text not null default 'cash' check (method in ('cash', 'upi', 'card', 'other')),
  note text,
  created_at timestamptz not null default now()
);
create index if not exists payments_membership_idx on gym.payments(membership_id);
create index if not exists payments_paid_on_idx on gym.payments(organization_id,paid_on desc);

create table if not exists gym.attendance (
  organization_id uuid not null default club_private.org(),
  branch_id uuid not null default club_private.home_branch(),
  foreign key(organization_id,branch_id) references gym.branches(organization_id,id),
  unique(organization_id,branch_id,id),
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null, foreign key(organization_id,branch_id,member_id) references gym.members(organization_id,branch_id,id) on delete cascade,
  check_in timestamptz not null default now(),
  check_out timestamptz,
  check (check_out is null or check_out >= check_in)
);
create index if not exists attendance_member_idx on gym.attendance(member_id, check_in desc);
create index if not exists attendance_day_idx on gym.attendance(organization_id,check_in desc);


create index members_search on gym.members(organization_id,full_name,id);
create index membership_expiry on gym.memberships(organization_id,end_date);
create index membership_dues on gym.memberships(organization_id,due_date);
create index payments_recent on gym.payments(organization_id,created_at desc);
create unique index single_open_visit on gym.attendance(member_id) where check_out is null;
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
join gym.plans p on p.id = ms.plan_id and p.organization_id=ms.organization_id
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
  if club_private.org() is null then return 0; end if;
  update gym.attendance a
     set check_out = greatest(a.check_in, (((a.check_in at time zone 'Asia/Kolkata')::date + s.close_time)
                      at time zone 'Asia/Kolkata'))
    from gym.settings s
   where a.organization_id=s.organization_id and a.check_out is null
     and (a.check_in at time zone 'Asia/Kolkata')::date < (now() at time zone 'Asia/Kolkata')::date;
  get diagnostics n = row_count;
  return n;
end $$;

-- Aggregates for charts (the Data API caps responses at 1000 rows).
create or replace view gym.daily_visits with (security_invoker = true) as
select organization_id, (check_in at time zone 'Asia/Kolkata')::date as day,
       count(*)::int as visits,
       count(distinct member_id)::int as members
from gym.attendance
group by 1,2;

create or replace view gym.monthly_collections with (security_invoker = true) as
select organization_id, date_trunc('month', paid_on)::date as month,
       sum(amount)::int as total,
       sum(case when method = 'cash' then amount else 0 end)::int as cash,
       sum(case when method = 'upi' then amount else 0 end)::int as upi,
       sum(case when method not in ('cash', 'upi') then amount else 0 end)::int as other,
       count(*)::int as payments
from gym.payments
group by 1,2;

-- Explicit grants, including on projects with permissive default privileges.
revoke all on all tables in schema gym from public,anon,authenticated;
revoke all on all functions in schema gym from public,anon,authenticated;
grant all on all tables in schema gym to service_role;
grant usage,select on all sequences in schema gym to service_role;
grant execute on function gym.auto_checkout() to authenticated;
grant select on gym.organizations,gym.organization_users,gym.branches,gym.branch_users,
 gym.settings,gym.plans,gym.members,gym.memberships,gym.payments,gym.attendance,
 gym.membership_status,gym.member_overview,gym.daily_visits,gym.monthly_collections,gym.audit_logs to authenticated;
grant insert(full_name,phone,gender,dob,address,joined_on,notes),
 update(full_name,phone,gender,dob,address,joined_on,notes,archived),delete on gym.members to authenticated;
grant insert(member_id),update(check_out) on gym.attendance to authenticated;
grant update(gym_name,phone,address,admission_fee,close_time,upi_id,updated_at) on gym.settings to authenticated;
grant update(active,monthly_price) on gym.plans to authenticated;
grant delete on gym.payments to authenticated;

do $$
declare t text;
begin
 for t in select tablename from pg_tables where schemaname='gym' loop
  execute format('alter table gym.%I enable row level security',t);
 end loop;
 foreach t in array array['members','memberships','payments','attendance','branches'] loop
  execute format('create policy branch_access on gym.%I for select to authenticated using
    (organization_id=(select club_private.org()) and %I=any(array(select unnest(club_private.allowed_branches()))))',
    t,case when t='branches' then 'id' else 'branch_id' end);
 end loop;
 foreach t in array array['settings','plans'] loop
  execute format('create policy read_club on gym.%I for select to authenticated using (organization_id=(select club_private.org()))',t);
  execute format('create policy configure on gym.%I for update to authenticated using (organization_id=(select club_private.org()) and (select club_private.owner())) with check (organization_id=(select club_private.org()) and (select club_private.owner()))',t);
 end loop;
 foreach t in array array['members','attendance'] loop
  execute format('create policy register on gym.%I for insert to authenticated with check (organization_id=(select club_private.org()) and branch_id=any(club_private.allowed_branches()))',t);
  execute format('create policy edit on gym.%I for update to authenticated using (organization_id=(select club_private.org()) and branch_id=any(club_private.allowed_branches())) with check (organization_id=(select club_private.org()) and branch_id=any(club_private.allowed_branches()))',t);
 end loop;
 foreach t in array array['members','payments'] loop
  execute format('create policy remove on gym.%I for delete to authenticated using (organization_id=(select club_private.org()) and (select club_private.owner()))',t);
 end loop;
end $$;
create policy my_org on gym.organizations for select to authenticated using(id=(select club_private.org()));
create policy my_accounts on gym.organization_users for select to authenticated using
 (organization_id=(select club_private.org()) and (user_id=(select auth.uid()) or (select club_private.owner())));
create policy assignments on gym.branch_users for select to authenticated using
 (organization_id=(select club_private.org()) and (user_id=(select auth.uid()) or (select club_private.owner())));
create policy audit_owner on gym.audit_logs for select to authenticated using
 (organization_id=(select club_private.org()) and (select club_private.owner()));

create function club_private.guard_member() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' then
  if new.member_no is null then
   update gym.number_counters set member_no=member_no+1 where organization_id=new.organization_id returning member_no into new.member_no;
  end if;
 elsif new.archived is distinct from old.archived and not club_private.owner() then
  raise exception 'Owner required';
 end if;
 return new;
end $$;
create trigger member_guard before insert or update on gym.members for each row execute function club_private.guard_member();

create function club_private.audit() returns trigger language plpgsql security definer set search_path='' as $$
declare item jsonb:=case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end;
begin
 insert into gym.audit_logs(organization_id,actor,action,subject,details)
 values ((item->>'organization_id')::uuid,auth.uid(),tg_table_name||'.'||lower(tg_op),
 coalesce(item->>'login_id',item->>'receipt_no',item->>'member_no',item->>'id'),
 (select jsonb_object_agg(key,value) from jsonb_each(item)
 where key in ('discount','amount','total','monthly_price','active','archived','role','admission_fee','valid_from')));
 return null;
end $$;
do $$ declare t text; begin
 foreach t in array array['members','memberships','payments','plans','settings','organization_users'] loop
 execute format('create trigger log_change after insert or update or delete on gym.%I for each row execute function club_private.audit()',t);
 end loop;
end $$;

-- Idempotency keys serialize retries. A failed transaction leaves no reservation.
create table gym.sale_requests(
 organization_id uuid references gym.organizations, request_id uuid, user_id uuid not null,
 payload_hash text not null, result jsonb, primary key(organization_id,request_id)
);
alter table gym.sale_requests enable row level security;
revoke all on gym.sale_requests from public,anon,authenticated;
create function club_private.sale(request_id uuid, membership jsonb, payment jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 org uuid:=club_private.org(); actor uuid:=auth.uid(); req gym.sale_requests;
 mid uuid:=(coalesce(membership,payment)->>'member_id')::uuid;
 branch uuid; ms gym.memberships; p gym.payments; price int; fee int;
 months int:=(membership->>'months')::int; starts date:=(membership->>'start_date')::date;
 amount int:=(payment->>'amount')::int; receipt int; result_data jsonb;
 fingerprint text:=md5(jsonb_build_array(membership,payment)::text);
begin
 if org is null then raise exception 'Access denied'; end if;
 select branch_id into strict branch from gym.members where id=mid and organization_id=org
 and branch_id=any(club_private.allowed_branches()) and not archived for update;
 insert into gym.sale_requests values(org,request_id,actor,fingerprint,null) on conflict do nothing;
 select * into strict req from gym.sale_requests r where r.organization_id=org and r.request_id=sale.request_id for update;
 if req.user_id<>actor or req.payload_hash<>fingerprint then raise exception 'Request conflict'; end if;
 if req.result is not null then return req.result; end if;
 if membership is not null then
  select monthly_price into strict price from gym.plans where organization_id=org and id=membership->>'plan_id' and active for share;
  select admission_fee into strict fee from gym.settings where organization_id=org for share;
  if (membership->>'monthly_price')::int is distinct from price or
    (membership->>'admission_fee')::int not in (0,fee) or (membership->>'discount')::int>price*months
    then raise exception 'Check current plan and fees'; end if;
  insert into gym.memberships(organization_id,branch_id,member_id,plan_id,months,start_date,end_date,due_date,monthly_price,base_amount,discount,admission_fee,note)
  values(org,branch,mid,membership->>'plan_id',months,starts,(starts+make_interval(months=>months))::date,starts+3,
   price,price*months,(membership->>'discount')::int,(membership->>'admission_fee')::int,membership->>'note') returning * into ms;
 else
  select * into strict ms from gym.memberships where id=(payment->>'membership_id')::uuid and organization_id=org and member_id=mid for update;
 end if;
 if payment is not null then
  if (payment->>'member_id')::uuid is distinct from mid or amount<=0 or
   amount>(ms.total-(select coalesce(sum(x.amount),0) from gym.payments x where x.membership_id=ms.id))
   then raise exception 'Invalid payment or insufficient balance'; end if;
  update gym.number_counters set receipt_no=receipt_no+1 where organization_id=org returning receipt_no into receipt;
  insert into gym.payments(organization_id,branch_id,member_id,membership_id,receipt_no,amount,paid_on,method,note)
   values(org,branch,mid,ms.id,receipt,amount,(payment->>'paid_on')::date,payment->>'method',payment->>'note') returning * into p;
 end if;
 result_data:=jsonb_build_object('membershipId',ms.id,'receiptNo',receipt,'payment',to_jsonb(p));
 update gym.sale_requests r set result=result_data where r.organization_id=org and r.request_id=sale.request_id;
 return result_data;
end $$;
create function gym.record_sale(request_id uuid,membership jsonb,payment jsonb) returns jsonb
 language sql security invoker set search_path='' as $$ select club_private.sale($1,$2,$3) $$;
revoke all on function gym.record_sale from public,anon;
grant execute on function gym.record_sale to authenticated;

create function club_private.catalog(club text) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('name',s.gym_name,'phone',s.phone,'address',s.address,'plans',
 coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'tag',p.tag,'monthly',p.monthly_price) order by sort)
 from gym.plans p where p.organization_id=o.id and p.active),'[]'::jsonb))
 from gym.organizations o join gym.settings s on s.organization_id=o.id where o.active and o.slug=club
$$;
create function gym.catalog(club text) returns jsonb language sql stable security invoker set search_path=''
 as $$ select club_private.catalog($1) $$;
revoke all on all functions in schema club_private from public,anon;
grant execute on all functions in schema club_private to authenticated;
grant usage on schema club_private to anon;
grant execute on function club_private.catalog(text),gym.catalog(text) to anon,authenticated;

insert into gym.organizations(slug,prefix,name) values ('all-fitness','AF','All Fitness Health Club'),('tejaswini','TF','Tejaswini Fitness');
insert into gym.branches(organization_id,name) select id,'Main' from gym.organizations;
insert into gym.number_counters(organization_id) select id from gym.organizations;
insert into gym.settings(organization_id,gym_name) select id,name from gym.organizations;
create function club_private.set_staff_active(target_id uuid,enabled boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not club_private.owner() then raise exception 'Owner required'; end if;
 update gym.organization_users set active=enabled,valid_from=clock_timestamp()
 where organization_id=club_private.org() and user_id=target_id and role='staff';
 if not found then raise exception 'Unknown staff'; end if;
end $$;
create function gym.set_staff_active(target_id uuid,enabled boolean)
returns void language sql security invoker set search_path='' as $$
 select club_private.set_staff_active($1,$2)
$$;
revoke all on function club_private.set_staff_active,gym.set_staff_active from public,anon;
grant execute on function club_private.set_staff_active,gym.set_staff_active to authenticated;
create function gym.directory(needle text default '',category text default 'all',page_no int default 0)
returns jsonb language sql stable security invoker set search_path='' as $$
 with members as materialized (
 select m.*,case when archived then 'archived' else status end as bucket
 from gym.member_overview m
 ), matching as (
 select * from members m where
 (case category when 'all' then not archived when 'dues' then not archived and outstanding>0 else bucket=category end)
 and (strpos(lower(full_name),lower(trim(needle)))>0 or strpos(phone,trim(needle))>0 or
 strpos(lower((select prefix from gym.organizations)||'-'||lpad(member_no::text,greatest(4,length(member_no::text)),'0')),lower(trim(needle)))>0)
 ), page as (select * from matching order by full_name,id limit 50 offset greatest(0,page_no)*50)
 select jsonb_build_object('rows',coalesce((select jsonb_agg(page order by full_name,id) from page),'[]'::jsonb),
 'total',(select count(*) from matching),'counts',(select jsonb_build_object('all',count(*) filter(where not archived),
 'dues',count(*) filter(where not archived and outstanding>0),'archived',count(*) filter(where archived),
 'active',count(*) filter(where bucket='active'),'expiring',count(*) filter(where bucket='expiring'),
 'expired',count(*) filter(where bucket='expired'),'new',count(*) filter(where bucket='new')) from members))
$$;
revoke all on function gym.directory from public,anon;
grant execute on function gym.directory to authenticated;
