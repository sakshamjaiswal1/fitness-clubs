-- Aggregates for charts (the Data API caps responses at 1000 rows).
create or replace view gym.daily_visits with (security_invoker = true) as
select (check_in at time zone 'Asia/Kolkata')::date as day,
       count(*)::int as visits,
       count(distinct member_id)::int as members
from gym.attendance
group by 1;

create or replace view gym.monthly_collections with (security_invoker = true) as
select date_trunc('month', paid_on)::date as month,
       sum(amount)::int as total,
       sum(case when method = 'cash' then amount else 0 end)::int as cash,
       sum(case when method = 'upi' then amount else 0 end)::int as upi,
       sum(case when method not in ('cash', 'upi') then amount else 0 end)::int as other,
       count(*)::int as payments
from gym.payments
group by 1;

grant select on gym.daily_visits, gym.monthly_collections to authenticated;
