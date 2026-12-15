-- Flagship Gym OS & Interactive 3D Website Expansion
-- Additive and backward-compatible with currently deployed All Fitness and Tejaswini builds.

-- 1. Backward-compatible website design validator (accepts legacy 6 sections or expanded 8 sections + optional showTrial)
create or replace function club_private.valid_website(w jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
declare
 legacy_sections text[] := array['ticker','services','why','plans','gallery','visit'];
 all_sections text[] := array['ticker','services','why','lab','zones','plans','gallery','visit'];
 photos text[] := array['campaign','hero','training','cardio','dumbbells','deadlift','squat','equipment'];
 allowed_keys text[] := array['week','layout','headline','accent','intro','photo','loginPhoto','motion','showLogo','showChat','showTrial','order','hidden'];
 order_valid boolean;
begin
 if w = '{}'::jsonb then return true; end if;
 if jsonb_typeof(w) <> 'object' or w - allowed_keys <> '{}'::jsonb then return false; end if;
 if jsonb_typeof(w->'order') is distinct from 'array' or jsonb_typeof(w->'hidden') is distinct from 'array' then return false; end if;
 if w ? 'showTrial' and jsonb_typeof(w->'showTrial') <> 'boolean' then return false; end if;
 if w ? 'week' then
  if jsonb_typeof(w->'week') <> 'array' or jsonb_array_length(w->'week') not in (0, 7) then return false; end if;
  if exists(select from jsonb_array_elements(w->'week') slot where jsonb_typeof(slot) <> 'string') then return false; end if;
  if exists(select from jsonb_array_elements_text(w->'week') t where t <> '' and
   (t !~ '^([01][0-9]|2[0-3]):[0-5][0-9]-([01][0-9]|2[0-3]):[0-5][0-9]$' or left(t,5) >= right(t,5))) then return false; end if;
 end if;
 order_valid := (
   jsonb_array_length(w->'order') = cardinality(legacy_sections)
   and w->'order' @> to_jsonb(legacy_sections)
   and w->'order' <@ to_jsonb(legacy_sections)
 ) or (
   jsonb_array_length(w->'order') = cardinality(all_sections)
   and w->'order' @> to_jsonb(all_sections)
   and w->'order' <@ to_jsonb(all_sections)
 );
 return coalesce(
  (w->>'layout') in ('arena','studio')
  and (w->>'photo') = any(photos) and (w->>'loginPhoto') = any(photos)
  and jsonb_typeof(w->'headline') = 'string' and length(trim(w->>'headline')) between 1 and 32
  and jsonb_typeof(w->'accent') = 'string' and length(trim(w->>'accent')) between 1 and 32
  and jsonb_typeof(w->'intro') = 'string' and length(w->>'intro') <= 180
  and jsonb_typeof(w->'motion') = 'boolean' and jsonb_typeof(w->'showChat') = 'boolean' and jsonb_typeof(w->'showLogo') = 'boolean'
  and order_valid
  and w->'hidden' <@ to_jsonb(all_sections)
  and jsonb_array_length(w->'hidden') <= cardinality(all_sections), false);
end $$;

-- 2. Leads & Free Trial CRM
create table if not exists gym.leads (
 organization_id uuid not null default club_private.org(),
 branch_id uuid not null default club_private.home_branch(),
 foreign key(organization_id, branch_id) references gym.branches(organization_id, id),
 id uuid primary key default gen_random_uuid(),
 full_name text not null check (length(trim(full_name)) between 2 and 80),
 phone text not null check (length(regexp_replace(phone, '\D', '', 'g')) between 10 and 15),
 goal text not null default 'general' check (goal in ('fat_loss','muscle_gain','strength','mobility','general')),
 preferred_slot text not null default 'evening' check (preferred_slot in ('morning','midday','evening','flexible')),
 interested_plan text,
 source text not null default 'website' check (source in ('website','walk_in','phone','referral','instagram')),
 status text not null default 'new' check (status in ('new','contacted','trial_booked','visited','converted','lost')),
 follow_up_on date,
 notes text,
 converted_member_id uuid,
 foreign key(organization_id, branch_id, converted_member_id) references gym.members(organization_id, branch_id, id) on delete set null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists leads_org_status_idx on gym.leads(organization_id, status, created_at desc);
create index if not exists leads_followup_idx on gym.leads(organization_id, follow_up_on) where follow_up_on is not null;

-- 3. Member Body Metrics & Strength PRs
create table if not exists gym.member_metrics (
 organization_id uuid not null default club_private.org(),
 branch_id uuid not null default club_private.home_branch(),
 foreign key(organization_id, branch_id) references gym.branches(organization_id, id),
 id uuid primary key default gen_random_uuid(),
 member_id uuid not null,
 foreign key(organization_id, branch_id, member_id) references gym.members(organization_id, branch_id, id) on delete cascade,
 recorded_on date not null default current_date,
 weight_kg numeric(5,1) check (weight_kg is null or (weight_kg >= 25 and weight_kg <= 250)),
 height_cm numeric(5,1) check (height_cm is null or (height_cm >= 90 and height_cm <= 240)),
 body_fat_pct numeric(4,1) check (body_fat_pct is null or (body_fat_pct >= 3 and body_fat_pct <= 65)),
 chest_cm numeric(5,1) check (chest_cm is null or (chest_cm >= 40 and chest_cm <= 200)),
 waist_cm numeric(5,1) check (waist_cm is null or (waist_cm >= 40 and waist_cm <= 200)),
 arms_cm numeric(4,1) check (arms_cm is null or (arms_cm >= 15 and arms_cm <= 80)),
 thighs_cm numeric(5,1) check (thighs_cm is null or (thighs_cm >= 25 and thighs_cm <= 120)),
 bench_kg numeric(5,1) check (bench_kg is null or (bench_kg >= 0 and bench_kg <= 400)),
 squat_kg numeric(5,1) check (squat_kg is null or (squat_kg >= 0 and squat_kg <= 500)),
 deadlift_kg numeric(5,1) check (deadlift_kg is null or (deadlift_kg >= 0 and deadlift_kg <= 500)),
 notes text,
 created_at timestamptz not null default now()
);
create index if not exists member_metrics_lookup_idx on gym.member_metrics(organization_id, member_id, recorded_on desc);

-- 4. Trainers & Workout / Diet Program Templates
create table if not exists gym.trainers (
 organization_id uuid not null default club_private.org(),
 id uuid primary key default gen_random_uuid(),
 unique(organization_id, id),
 full_name text not null check (length(trim(full_name)) between 2 and 80),
 phone text not null default '',
 specialty text not null default 'Strength & Conditioning',
 active boolean not null default true,
 created_at timestamptz not null default now()
);

create table if not exists gym.program_templates (
 organization_id uuid not null default club_private.org(),
 id uuid primary key default gen_random_uuid(),
 unique(organization_id, id),
 kind text not null check (kind in ('workout','diet')),
 title text not null check (length(trim(title)) between 2 and 100),
 goal text not null default 'general' check (goal in ('fat_loss','muscle_gain','strength','mobility','general')),
 level text not null default 'beginner' check (level in ('beginner','intermediate','advanced','all')),
 summary text not null default '',
 schedule jsonb not null default '[]'::jsonb check (jsonb_typeof(schedule) = 'array'),
 active boolean not null default true,
 created_at timestamptz not null default now()
);
create index if not exists program_templates_org_idx on gym.program_templates(organization_id, kind, active);

create table if not exists gym.member_programs (
 organization_id uuid not null default club_private.org(),
 branch_id uuid not null default club_private.home_branch(),
 foreign key(organization_id, branch_id) references gym.branches(organization_id, id),
 id uuid primary key default gen_random_uuid(),
 member_id uuid not null,
 foreign key(organization_id, branch_id, member_id) references gym.members(organization_id, branch_id, id) on delete cascade,
 template_id uuid,
 foreign key(organization_id, template_id) references gym.program_templates(organization_id, id) on delete set null,
 trainer_id uuid,
 foreign key(organization_id, trainer_id) references gym.trainers(organization_id, id) on delete set null,
 kind text not null check (kind in ('workout','diet')),
 title text not null check (length(trim(title)) between 2 and 100),
 schedule jsonb not null default '[]'::jsonb check (jsonb_typeof(schedule) = 'array'),
 assigned_on date not null default current_date,
 notes text,
 active boolean not null default true,
 created_at timestamptz not null default now()
);
create index if not exists member_programs_lookup_idx on gym.member_programs(organization_id, member_id, created_at desc);

-- 5. Owner Expense & Net Profit Ledger
create table if not exists gym.expenses (
 organization_id uuid not null default club_private.org(),
 branch_id uuid not null default club_private.home_branch(),
 foreign key(organization_id, branch_id) references gym.branches(organization_id, id),
 id uuid primary key default gen_random_uuid(),
 category text not null check (category in ('rent','electricity','equipment','salary','supplements','maintenance','marketing','other')),
 title text not null check (length(trim(title)) between 2 and 120),
 amount int not null check (amount > 0),
 spent_on date not null default current_date,
 method text not null default 'upi' check (method in ('cash','upi','card','bank','other')),
 note text,
 created_at timestamptz not null default now()
);
create index if not exists expenses_org_date_idx on gym.expenses(organization_id, spent_on desc);

create or replace view gym.monthly_expenses with (security_invoker = true) as
select organization_id, date_trunc('month', spent_on)::date as month,
       sum(amount)::int as total,
       count(*)::int as entries
from gym.expenses
group by 1, 2;

-- 6. Membership Freeze / Hold Ledger
create table if not exists gym.membership_freezes (
 organization_id uuid not null default club_private.org(),
 branch_id uuid not null default club_private.home_branch(),
 foreign key(organization_id, branch_id) references gym.branches(organization_id, id),
 id uuid primary key default gen_random_uuid(),
 membership_id uuid not null,
 member_id uuid not null,
 foreign key(organization_id, branch_id, member_id, membership_id) references gym.memberships(organization_id, branch_id, member_id, id) on delete cascade,
 days int not null check (days between 1 and 90),
 old_end_date date not null,
 new_end_date date not null,
 reason text not null default '',
 created_by uuid default auth.uid(),
 created_at timestamptz not null default now()
);
create index if not exists membership_freezes_lookup_idx on gym.membership_freezes(organization_id, membership_id, created_at desc);

-- 7. Peak-Hours Attendance Density View (last 90 days IST)
create or replace view gym.hourly_attendance with (security_invoker = true) as
select organization_id,
       extract(dow from check_in at time zone 'Asia/Kolkata')::int as dow,
       extract(hour from check_in at time zone 'Asia/Kolkata')::int as hour,
       count(*)::int as visits
from gym.attendance
where check_in >= now() - interval '90 days'
group by 1, 2, 3;

-- 8. Row Level Security & Explicit Column Grants
do $$
declare t text;
begin
 foreach t in array array['leads','member_metrics','trainers','program_templates','member_programs','expenses','membership_freezes'] loop
  execute format('alter table gym.%I enable row level security', t);
  execute format('revoke all on gym.%I from public, anon, authenticated', t);
  execute format('grant all on gym.%I to service_role', t);
 end loop;
end $$;

-- Branch-scoped tables readable & writable by staff + owner in allowed branches; deletable by owner
do $$
declare t text;
begin
 foreach t in array array['leads','member_metrics','member_programs'] loop
  execute format('create policy branch_select on gym.%I for select to authenticated using (organization_id = (select club_private.org()) and branch_id = any(club_private.allowed_branches()))', t);
  execute format('create policy branch_insert on gym.%I for insert to authenticated with check (organization_id = (select club_private.org()) and branch_id = any(club_private.allowed_branches()))', t);
  execute format('create policy branch_update on gym.%I for update to authenticated using (organization_id = (select club_private.org()) and branch_id = any(club_private.allowed_branches())) with check (organization_id = (select club_private.org()) and branch_id = any(club_private.allowed_branches()))', t);
  execute format('create policy owner_delete on gym.%I for delete to authenticated using (organization_id = (select club_private.org()) and (select club_private.owner()))', t);
 end loop;
end $$;

-- Membership freezes: readable by branch staff + owner; writes go strictly through freeze_membership RPC
create policy freeze_select on gym.membership_freezes for select to authenticated
 using (organization_id = (select club_private.org()) and branch_id = any(club_private.allowed_branches()));

-- Trainers: readable by all club staff, managed by owner
create policy trainers_select on gym.trainers for select to authenticated
 using (organization_id = (select club_private.org()));
create policy trainers_insert on gym.trainers for insert to authenticated
 with check (organization_id = (select club_private.org()) and (select club_private.owner()));
create policy trainers_update on gym.trainers for update to authenticated
 using (organization_id = (select club_private.org()) and (select club_private.owner()))
 with check (organization_id = (select club_private.org()) and (select club_private.owner()));
create policy trainers_delete on gym.trainers for delete to authenticated
 using (organization_id = (select club_private.org()) and (select club_private.owner()));

-- Program templates: readable/creatable/editable by club staff, deletable by owner
create policy templates_select on gym.program_templates for select to authenticated
 using (organization_id = (select club_private.org()));
create policy templates_insert on gym.program_templates for insert to authenticated
 with check (organization_id = (select club_private.org()));
create policy templates_update on gym.program_templates for update to authenticated
 using (organization_id = (select club_private.org()))
 with check (organization_id = (select club_private.org()));
create policy templates_delete on gym.program_templates for delete to authenticated
 using (organization_id = (select club_private.org()) and (select club_private.owner()));

-- Expenses: owner-only financial governance
create policy expenses_owner_select on gym.expenses for select to authenticated
 using (organization_id = (select club_private.org()) and (select club_private.owner()));
create policy expenses_owner_insert on gym.expenses for insert to authenticated
 with check (organization_id = (select club_private.org()) and (select club_private.owner()) and branch_id = any(club_private.allowed_branches()));
create policy expenses_owner_update on gym.expenses for update to authenticated
 using (organization_id = (select club_private.org()) and (select club_private.owner()))
 with check (organization_id = (select club_private.org()) and (select club_private.owner()) and branch_id = any(club_private.allowed_branches()));
create policy expenses_owner_delete on gym.expenses for delete to authenticated
 using (organization_id = (select club_private.org()) and (select club_private.owner()));

-- Column grants
grant select on gym.leads, gym.member_metrics, gym.trainers, gym.program_templates, gym.member_programs,
 gym.expenses, gym.monthly_expenses, gym.membership_freezes, gym.hourly_attendance to authenticated;
grant insert(full_name, phone, goal, preferred_slot, interested_plan, source, status, follow_up_on, notes),
 update(full_name, phone, goal, preferred_slot, interested_plan, source, status, follow_up_on, notes, updated_at),
 delete on gym.leads to authenticated;
grant insert(member_id, recorded_on, weight_kg, height_cm, body_fat_pct, chest_cm, waist_cm, arms_cm, thighs_cm, bench_kg, squat_kg, deadlift_kg, notes),
 update(recorded_on, weight_kg, height_cm, body_fat_pct, chest_cm, waist_cm, arms_cm, thighs_cm, bench_kg, squat_kg, deadlift_kg, notes),
 delete on gym.member_metrics to authenticated;
grant insert(full_name, phone, specialty, active), update(full_name, phone, specialty, active), delete on gym.trainers to authenticated;
grant insert(kind, title, goal, level, summary, schedule, active), update(kind, title, goal, level, summary, schedule, active), delete on gym.program_templates to authenticated;
grant insert(member_id, template_id, trainer_id, kind, title, schedule, assigned_on, notes, active),
 update(template_id, trainer_id, title, schedule, notes, active), delete on gym.member_programs to authenticated;
grant insert(category, title, amount, spent_on, method, note),
 update(category, title, amount, spent_on, method, note), delete on gym.expenses to authenticated;

-- 9. Audit Triggers on New Sensitive Tables
do $$
declare t text;
begin
 foreach t in array array['leads','expenses','membership_freezes','trainers'] loop
  execute format('create trigger log_change after insert or update or delete on gym.%I for each row execute function club_private.audit()', t);
 end loop;
end $$;

-- 10. Public Tenant-Scoped Enquiry RPC (Trial Booking / Callback)
create or replace function club_private.submit_enquiry(club text, payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 org_id uuid;
 main_branch uuid;
 v_name text;
 v_phone text;
 v_goal text;
 v_slot text;
 v_plan text;
 v_notes text;
 existing_id uuid;
 new_id uuid;
begin
 if payload is null or jsonb_typeof(payload) <> 'object' then
  raise exception 'Invalid enquiry payload';
 end if;
 -- Silent honeypot discard for automated bots
 if length(trim(coalesce(payload->>'website_hp', ''))) > 0 then
  return jsonb_build_object('ok', true, 'accepted', true);
 end if;
 select o.id into org_id from gym.organizations o where o.active and o.slug = trim(coalesce(club, ''));
 if org_id is null then
  raise exception 'Unknown club';
 end if;
 select b.id into main_branch from gym.branches b where b.organization_id = org_id order by b.name, b.id limit 1;
 if main_branch is null then
  raise exception 'Club branch unavailable';
 end if;

 v_name := trim(regexp_replace(coalesce(payload->>'full_name', ''), '\s+', ' ', 'g'));
 v_phone := regexp_replace(coalesce(payload->>'phone', ''), '\D', '', 'g');
 if length(v_phone) = 12 and left(v_phone, 2) = '91' then v_phone := right(v_phone, 10); end if;
 if length(v_phone) = 11 and left(v_phone, 1) = '0' then v_phone := right(v_phone, 10); end if;

 if length(v_name) < 2 or length(v_name) > 80 then
  raise exception 'Please enter a valid name';
 end if;
 if length(v_phone) < 10 or length(v_phone) > 15 then
  raise exception 'Please enter a valid 10-digit phone number';
 end if;

 v_goal := coalesce(nullif(trim(payload->>'goal'), ''), 'general');
 if v_goal not in ('fat_loss','muscle_gain','strength','mobility','general') then v_goal := 'general'; end if;

 v_slot := coalesce(nullif(trim(payload->>'preferred_slot'), ''), 'evening');
 if v_slot not in ('morning','midday','evening','flexible') then v_slot := 'evening'; end if;

 v_plan := nullif(left(trim(coalesce(payload->>'interested_plan', '')), 80), '');
 v_notes := nullif(left(trim(coalesce(payload->>'notes', '')), 500), '');

 -- Rate/duplicate guard: same phone within 10 minutes returns existing enquiry id
 select id into existing_id from gym.leads
  where organization_id = org_id and phone = v_phone and created_at >= now() - interval '10 minutes'
  order by created_at desc limit 1;
 if existing_id is not null then
  return jsonb_build_object('ok', true, 'id', existing_id, 'duplicate', true);
 end if;

 insert into gym.leads(organization_id, branch_id, full_name, phone, goal, preferred_slot, interested_plan, source, status, notes)
 values (org_id, main_branch, v_name, v_phone, v_goal, v_slot, v_plan, 'website', 'new', v_notes)
 returning id into new_id;

 return jsonb_build_object('ok', true, 'id', new_id, 'duplicate', false);
end $$;

create or replace function gym.submit_enquiry(club text, payload jsonb)
returns jsonb language sql security invoker set search_path='' as $$
 select club_private.submit_enquiry($1, $2)
$$;

revoke all on function club_private.submit_enquiry(text, jsonb), gym.submit_enquiry(text, jsonb) from public;
grant execute on function club_private.submit_enquiry(text, jsonb), gym.submit_enquiry(text, jsonb) to anon, authenticated;

-- 11. Atomic Lead-to-Member Conversion RPC
create or replace function club_private.convert_lead(p_lead_id uuid, p_gender text default 'male')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 org uuid := club_private.org();
 l gym.leads;
 m gym.members;
 g text := coalesce(nullif(trim(p_gender), ''), 'male');
begin
 if org is null then raise exception 'Access denied'; end if;
 if g not in ('male','female','other') then g := 'male'; end if;
 select * into strict l from gym.leads
  where id = p_lead_id and organization_id = org and branch_id = any(club_private.allowed_branches())
  for update;
 if l.converted_member_id is not null then
  return jsonb_build_object('lead_id', l.id, 'member_id', l.converted_member_id, 'already_converted', true);
 end if;
 insert into gym.members(organization_id, branch_id, full_name, phone, gender, joined_on, notes)
 values (
  org, l.branch_id, l.full_name, l.phone, g,
  (now() at time zone 'Asia/Kolkata')::date,
  nullif(trim(concat_ws(' · ', case when l.goal <> 'general' then 'Goal: ' || replace(l.goal, '_', ' ') end, l.notes)), '')
 )
 returning * into m;

 update gym.leads
    set status = 'converted', converted_member_id = m.id, updated_at = now()
  where id = l.id;

 return jsonb_build_object('lead_id', l.id, 'member_id', m.id, 'member_no', m.member_no, 'already_converted', false);
end $$;

create or replace function gym.convert_lead(p_lead_id uuid, p_gender text default 'male')
returns jsonb language sql security invoker set search_path='' as $$
 select club_private.convert_lead($1, $2)
$$;

revoke all on function club_private.convert_lead(uuid, text), gym.convert_lead(uuid, text) from public, anon;
grant execute on function club_private.convert_lead(uuid, text), gym.convert_lead(uuid, text) to authenticated;

-- 12. Atomic Membership Freeze / Hold RPC
create or replace function club_private.freeze_membership(p_membership_id uuid, p_days int, p_reason text default '')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 org uuid := club_private.org();
 ms gym.memberships;
 old_end date;
 new_end date;
 clean_reason text := left(trim(coalesce(p_reason, '')), 240);
begin
 if org is null then raise exception 'Access denied'; end if;
 if p_days is null or p_days < 1 or p_days > 90 then
  raise exception 'Freeze duration must be between 1 and 90 days';
 end if;
 select ms0.* into strict ms from gym.memberships ms0
  join gym.members m on m.id = ms0.member_id and m.organization_id = ms0.organization_id and not m.archived
  where ms0.id = p_membership_id and ms0.organization_id = org and ms0.branch_id = any(club_private.allowed_branches())
  for update of ms0;

 old_end := ms.end_date;
 new_end := ms.end_date + p_days;

 update gym.memberships set end_date = new_end where id = ms.id;

 insert into gym.membership_freezes(organization_id, branch_id, membership_id, member_id, days, old_end_date, new_end_date, reason)
 values (org, ms.branch_id, ms.id, ms.member_id, p_days, old_end, new_end, clean_reason);

 return jsonb_build_object('membership_id', ms.id, 'old_end_date', old_end, 'new_end_date', new_end, 'days', p_days);
end $$;

create or replace function gym.freeze_membership(p_membership_id uuid, p_days int, p_reason text default '')
returns jsonb language sql security invoker set search_path='' as $$
 select club_private.freeze_membership($1, $2, $3)
$$;

revoke all on function club_private.freeze_membership(uuid, int, text), gym.freeze_membership(uuid, int, text) from public, anon;
grant execute on function club_private.freeze_membership(uuid, int, text), gym.freeze_membership(uuid, int, text) to authenticated;

-- 13. Seed Reusable Starter Workout & Diet Templates for Every Existing Active Club
insert into gym.program_templates(organization_id, kind, title, goal, level, summary, schedule)
select o.id, t.kind, t.title, t.goal, t.level, t.summary, t.schedule::jsonb
from gym.organizations o
cross join (
 values
  (
   'workout',
   '4-Day Lean Strength & Fat Loss',
   'fat_loss',
   'beginner',
   'Compound lifts + metabolic finishers designed for steady fat loss while keeping strength.',
   '[{"label":"Day 1 · Upper Push","items":["Incline Dumbbell Press 3x12","Overhead Press 3x10","Cable Flyes 3x15","Tricep Pushdowns 3x12","15 min incline treadmill walk"]},{"label":"Day 2 · Lower Body","items":["Goblet / Barbell Squat 4x10","Romanian Deadlift 3x12","Walking Lunges 3x12/leg","Calf Raises 3x15","Plank 3x45s"]},{"label":"Day 3 · Upper Pull","items":["Lat Pulldown 4x10","Seated Cable Row 3x12","Face Pulls 3x15","Dumbbell Bicep Curls 3x12","12 min rowing / cycling"]},{"label":"Day 4 · Full Body + Core","items":["Kettlebell Swings 4x15","Push-ups 3xMax","Leg Press 3x12","Hanging Knee Raises 3x12","15 min HIIT intervals"]}]'
  ),
  (
   'workout',
   'Push / Pull / Legs Hypertrophy',
   'muscle_gain',
   'intermediate',
   'Progressive overload 6-day or 3-day rotating split targeting balanced lean muscle growth.',
   '[{"label":"Push · Chest / Shoulders / Triceps","items":["Flat Bench Press 4x8","Incline DB Press 3x10","Lateral Raises 4x15","Overhead Tricep Extension 3x12"]},{"label":"Pull · Back / Rear Delts / Biceps","items":["Barbell / T-Bar Row 4x8","Weighted Pull-ups or Pulldown 4x10","Rear Delt Fly 3x15","Hammer & EZ Bar Curls 3x12"]},{"label":"Legs · Quads / Hamstrings / Glutes","items":["Back Squat 4x8","Leg Press 3x12","Hamstring Curls 3x12","Standing Calf Raise 4x15"]}]'
  ),
  (
   'diet',
   'High-Protein Indian Veg Meal Plan',
   'muscle_gain',
   'all',
   'Balanced 2100 kcal / ~110g protein home-friendly vegetarian chart.',
   '[{"label":"Pre-Workout (6:30 AM)","items":["1 banana + 5 soaked almonds","Black coffee / warm water"]},{"label":"Breakfast (8:30 AM)","items":["150g paneer bhurji or moong dal chilla (2) with curd","1 multigrain roti"]},{"label":"Lunch (1:30 PM)","items":["1 bowl rajma/chole/dal + 150g cooked rice or 2 rotis","100g dahi + green salad"]},{"label":"Evening Snack (5:30 PM)","items":["Roasted chana 50g + 1 scoop whey or soya chunks chaat (50g)"]},{"label":"Dinner (8:30 PM)","items":["150g grilled paneer/tofu + stir-fried veggies","1 light roti or dal soup"]}]'
  ),
  (
   'diet',
   'Clean Fat-Loss Indian Diet (~1650 kcal)',
   'fat_loss',
   'all',
   'Sustainable calorie deficit rich in fiber and protein with zero crash dieting.',
   '[{"label":"Morning (7:00 AM)","items":["Warm lemon water + 5 almonds","Black coffee before training"]},{"label":"Breakfast (9:00 AM)","items":["3 egg whites + 1 whole egg omelette OR 100g paneer + besan chilla","1 cup green tea"]},{"label":"Lunch (1:30 PM)","items":["150g grilled chicken/soya/paneer + 1 bowl dal","1 multigrain roti + large cucumber/sprout salad"]},{"label":"Evening (5:00 PM)","items":["1 seasonal fruit + roasted makhana or buttermilk"]},{"label":"Dinner (8:00 PM)","items":["Light vegetable soup + 120g paneer/tofu/chicken stir-fry"]}]'
  )
) as t(kind, title, goal, level, summary, schedule)
where not exists (
 select 1 from gym.program_templates pt where pt.organization_id = o.id and pt.title = t.title
);

notify pgrst, 'reload schema';
