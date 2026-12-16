-- Shift-based auto check-out (Morning < 11:00 IST -> 12:00 IST, Evening -> 22:30 IST)
-- plus tenant- and branch-scoped bulk check-in / bulk check-out RPCs.

-- 1. Configurable shift rules on gym.settings
alter table gym.settings
  add column if not exists morning_cutoff time not null default '11:00',
  add column if not exists morning_checkout time not null default '12:00';

do $$
begin
  if not exists (
    select 1
      from pg_constraint
     where conname = 'settings_shift_order'
       and conrelid = 'gym.settings'::regclass
  ) then
    alter table gym.settings
      add constraint settings_shift_order
      check (morning_cutoff < morning_checkout and morning_checkout < close_time);
  end if;
end $$;

grant update(morning_cutoff, morning_checkout) on gym.settings to authenticated;

-- 2. Track whether a visit was closed automatically by shift auto check-out
alter table gym.attendance
  add column if not exists auto_checked_out boolean not null default false;

create index if not exists attendance_open_idx
  on gym.attendance(organization_id, check_in)
  where check_out is null;

-- 3. Deterministic shift auto check-out timestamp in Asia/Kolkata (IST)
--    - Check-ins strictly before morning_cutoff (default 11:00 AM) -> same-day morning_checkout (default 12:00 PM)
--    - Check-ins at/after morning_cutoff and before close_time (default 10:30 PM) -> same-day close_time (default 10:30 PM)
--    - Late check-ins at/after close_time -> same-day 23:59:59 IST (never earlier than check_in)
create or replace function club_private.shift_checkout_at(
  p_check_in timestamptz,
  p_morning_cutoff time default '11:00',
  p_morning_checkout time default '12:00',
  p_close_time time default '22:30'
) returns timestamptz
language sql immutable set search_path = '' as $$
  with local_in as (
    select
      (p_check_in at time zone 'Asia/Kolkata')::date as d,
      (p_check_in at time zone 'Asia/Kolkata')::time as t
  )
  select greatest(
    p_check_in,
    (
      case
        when t < coalesce(p_morning_cutoff, time '11:00')
          then (d + coalesce(p_morning_checkout, time '12:00'))
        when t < coalesce(p_close_time, time '22:30')
          then (d + coalesce(p_close_time, time '22:30'))
        else (d + time '23:59:59')
      end
    ) at time zone 'Asia/Kolkata'
  )
  from local_in
$$;

-- 4. BEFORE INSERT trigger on gym.attendance:
--    If a member forgot to check out from an earlier shift whose auto check-out time has passed
--    (for example, checked in at 08:30 AM and returns at 05:30 PM), close the expired shift at
--    its scheduled checkout time first so single_open_visit does not block the new shift check-in.
create or replace function club_private.close_expired_before_checkin()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_cutoff time;
  v_morning_out time;
  v_close time;
  v_ref timestamptz := coalesce(new.check_in, now());
begin
  if new.organization_id is null or new.branch_id is null or new.member_id is null then
    return new;
  end if;

  select s.morning_cutoff, s.morning_checkout, s.close_time
    into v_cutoff, v_morning_out, v_close
    from gym.settings s
   where s.organization_id = new.organization_id;

  update gym.attendance a
     set check_out = club_private.shift_checkout_at(a.check_in, v_cutoff, v_morning_out, v_close),
         auto_checked_out = true
   where a.organization_id = new.organization_id
     and a.branch_id = new.branch_id
     and a.member_id = new.member_id
     and a.check_out is null
     and club_private.shift_checkout_at(a.check_in, v_cutoff, v_morning_out, v_close) <= v_ref;

  return new;
end $$;

drop trigger if exists attendance_close_expired on gym.attendance;
create trigger attendance_close_expired
  before insert on gym.attendance
  for each row
  execute function club_private.close_expired_before_checkin();

-- 5. Org- and branch-scoped auto check-out for authenticated callers
create or replace function club_private.auto_checkout_org()
returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := club_private.org();
  v_branches uuid[];
  v_count int := 0;
begin
  if v_org is null then
    return 0;
  end if;
  v_branches := club_private.allowed_branches();

  update gym.attendance a
     set check_out = club_private.shift_checkout_at(a.check_in, s.morning_cutoff, s.morning_checkout, s.close_time),
         auto_checked_out = true
    from gym.settings s
   where a.organization_id = s.organization_id
     and a.organization_id = v_org
     and a.branch_id = any(v_branches)
     and a.check_out is null
     and club_private.shift_checkout_at(a.check_in, s.morning_cutoff, s.morning_checkout, s.close_time) <= now();

  get diagnostics v_count = row_count;
  return v_count;
end $$;

create or replace function gym.auto_checkout()
returns int
language sql security invoker set search_path = '' as $$
  select club_private.auto_checkout_org()
$$;

-- 6. Server-side sweep for pg_cron / service_role across all active organizations
create or replace function club_private.auto_checkout_all(p_now timestamptz default now())
returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_ref timestamptz := coalesce(p_now, now());
  v_count int := 0;
begin
  update gym.attendance a
     set check_out = club_private.shift_checkout_at(a.check_in, s.morning_cutoff, s.morning_checkout, s.close_time),
         auto_checked_out = true
    from gym.settings s
    join gym.organizations o
      on o.id = s.organization_id
     and o.active
   where a.organization_id = s.organization_id
     and a.check_out is null
     and club_private.shift_checkout_at(a.check_in, s.morning_cutoff, s.morning_checkout, s.close_time) <= v_ref;

  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- 7. Atomic tenant- and branch-scoped Bulk Check-In RPC
create or replace function club_private.bulk_check_in(p_member_ids uuid[])
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := club_private.org();
  v_branches uuid[];
  v_requested int;
  v_eligible int;
  v_checked_in int;
  v_ids jsonb;
  v_member_ids jsonb;
begin
  if v_org is null then
    raise exception 'Access denied';
  end if;

  select count(distinct id)
    into v_requested
    from unnest(coalesce(p_member_ids, array[]::uuid[])) as u(id)
   where id is not null;

  if v_requested = 0 then
    raise exception 'Select at least one member';
  end if;
  if v_requested > 200 then
    raise exception 'Bulk check-in is limited to 200 members per batch';
  end if;

  -- Close any expired shift visits in caller's scope before inserting new check-ins
  perform club_private.auto_checkout_org();

  v_branches := club_private.allowed_branches();

  with req as (
    select distinct id
      from unnest(p_member_ids) as u(id)
     where id is not null
  ),
  eligible as (
    select m.id, m.branch_id
      from gym.members m
      join req r on r.id = m.id
     where m.organization_id = v_org
       and m.branch_id = any(v_branches)
       and not m.archived
  ),
  open_existing as (
    select a.member_id
      from gym.attendance a
      join eligible e on e.id = a.member_id
     where a.organization_id = v_org
       and a.check_out is null
  ),
  inserted as (
    insert into gym.attendance (organization_id, branch_id, member_id, check_in, auto_checked_out)
    select v_org, e.branch_id, e.id, now(), false
      from eligible e
     where not exists (select 1 from open_existing oe where oe.member_id = e.id)
    on conflict (member_id) where check_out is null do nothing
    returning id, member_id
  )
  select
    (select count(*) from eligible),
    (select count(*) from inserted),
    coalesce((select jsonb_agg(id) from inserted), '[]'::jsonb),
    coalesce((select jsonb_agg(member_id) from inserted), '[]'::jsonb)
  into v_eligible, v_checked_in, v_ids, v_member_ids;

  return jsonb_build_object(
    'checked_in', v_checked_in,
    'already_in', greatest(v_eligible - v_checked_in, 0),
    'skipped', greatest(v_requested - v_eligible, 0),
    'ids', v_ids,
    'member_ids', v_member_ids
  );
end $$;

create or replace function gym.bulk_check_in(p_member_ids uuid[])
returns jsonb
language sql security invoker set search_path = '' as $$
  select club_private.bulk_check_in($1)
$$;

-- 8. Atomic tenant- and branch-scoped Bulk Check-Out RPC
create or replace function club_private.bulk_check_out(p_attendance_ids uuid[])
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := club_private.org();
  v_branches uuid[];
  v_requested int;
  v_checked_out int;
  v_ids jsonb;
begin
  if v_org is null then
    raise exception 'Access denied';
  end if;

  select count(distinct id)
    into v_requested
    from unnest(coalesce(p_attendance_ids, array[]::uuid[])) as u(id)
   where id is not null;

  if v_requested = 0 then
    raise exception 'Select at least one open check-in';
  end if;
  if v_requested > 200 then
    raise exception 'Bulk check-out is limited to 200 visits per batch';
  end if;

  v_branches := club_private.allowed_branches();

  with req as (
    select distinct id
      from unnest(p_attendance_ids) as u(id)
     where id is not null
  ),
  updated as (
    update gym.attendance a
       set check_out = greatest(a.check_in, now()),
           auto_checked_out = false
      from req r
     where a.id = r.id
       and a.organization_id = v_org
       and a.branch_id = any(v_branches)
       and a.check_out is null
    returning a.id
  )
  select
    count(*),
    coalesce(jsonb_agg(id), '[]'::jsonb)
  into v_checked_out, v_ids
  from updated;

  return jsonb_build_object(
    'checked_out', v_checked_out,
    'skipped', greatest(v_requested - v_checked_out, 0),
    'ids', v_ids
  );
end $$;

create or replace function gym.bulk_check_out(p_attendance_ids uuid[])
returns jsonb
language sql security invoker set search_path = '' as $$
  select club_private.bulk_check_out($1)
$$;

-- 9. Explicit function permissions
revoke all on function
  club_private.shift_checkout_at(timestamptz, time, time, time),
  club_private.close_expired_before_checkin(),
  club_private.auto_checkout_org(),
  club_private.auto_checkout_all(timestamptz),
  club_private.bulk_check_in(uuid[]),
  club_private.bulk_check_out(uuid[]),
  gym.auto_checkout(),
  gym.bulk_check_in(uuid[]),
  gym.bulk_check_out(uuid[])
from public, anon, authenticated;

grant execute on function
  club_private.auto_checkout_org(),
  club_private.bulk_check_in(uuid[]),
  club_private.bulk_check_out(uuid[]),
  gym.auto_checkout(),
  gym.bulk_check_in(uuid[]),
  gym.bulk_check_out(uuid[])
to authenticated;

grant execute on function
  club_private.auto_checkout_all(timestamptz)
to service_role;

notify pgrst, 'reload schema';
