-- Database cost-guard quotas (club templates, trainers, per-member plans, JSONB payload bounds)
-- and enriched trainer profile columns (shift, experience, certifications, PT fee, capacity, bio).

-- 1. Enrich gym.trainers with lightweight coaching & PT profile columns
alter table gym.trainers
  add column if not exists shift text not null default 'both'
    check (shift in ('morning', 'evening', 'both')),
  add column if not exists experience_years int not null default 2
    check (experience_years between 0 and 40),
  add column if not exists certifications text not null default ''
    check (length(certifications) <= 160),
  add column if not exists pt_monthly_fee int not null default 0
    check (pt_monthly_fee between 0 and 100000),
  add column if not exists max_pt_clients int not null default 15
    check (max_pt_clients between 1 and 60),
  add column if not exists bio text not null default ''
    check (length(bio) <= 280);

grant insert(shift, experience_years, certifications, pt_monthly_fee, max_pt_clients, bio),
      update(shift, experience_years, certifications, pt_monthly_fee, max_pt_clients, bio)
  on gym.trainers to authenticated;

-- Enrich seeded Head Coach Wayu with complete coaching profile metadata
update gym.trainers
set shift = 'both',
    experience_years = 6,
    certifications = 'ACE / K11 Strength & Indian Sports Nutrition',
    pt_monthly_fee = 4000,
    max_pt_clients = 20,
    bio = 'Head Coach covering strength, hypertrophy, fat loss, barbell form, Indian nutrition, walking protocols, and 1-on-1 personal training.'
where lower(trim(full_name)) = 'wayu'
  and certifications = '';

-- 2. JSONB payload size & array length bounds to prevent bloated rows
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'program_templates_schedule_bounds'
      and conrelid = 'gym.program_templates'::regclass
  ) then
    alter table gym.program_templates
      add constraint program_templates_schedule_bounds
        check (
          jsonb_array_length(schedule) <= 14
          and (octet_length(schedule::text) + octet_length(meta::text)) <= 32768
        );
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'member_programs_schedule_bounds'
      and conrelid = 'gym.member_programs'::regclass
  ) then
    alter table gym.member_programs
      add constraint member_programs_schedule_bounds
        check (
          jsonb_array_length(schedule) <= 14
          and (octet_length(schedule::text) + octet_length(meta::text)) <= 32768
        );
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'member_nutrition_logs_meals_bounds'
      and conrelid = 'gym.member_nutrition_logs'::regclass
  ) then
    alter table gym.member_nutrition_logs
      add constraint member_nutrition_logs_meals_bounds
        check (
          jsonb_array_length(meals) <= 25
          and octet_length(meals::text) <= 16384
        );
  end if;
end $$;

-- 3. Hard per-organization & per-member row quota triggers to keep DB storage predictable
create or replace function gym.enforce_program_template_quota()
returns trigger
language plpgsql
security definer
set search_path = gym, pg_catalog
as $$
declare
  v_limit int := 15;
  v_count int;
begin
  select count(*) into v_count
  from gym.program_templates
  where organization_id = new.organization_id
    and kind = new.kind;

  if v_count >= v_limit then
    if new.kind = 'diet' then
      raise exception 'Diet plan template limit reached (% per club). Edit or delete an existing diet plan to keep database costs low.', v_limit
        using errcode = 'P0001';
    else
      raise exception 'Workout template limit reached (% per club). Edit or delete an existing workout plan to keep database costs low.', v_limit
        using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

create or replace trigger trg_program_template_quota
  before insert on gym.program_templates
  for each row execute function gym.enforce_program_template_quota();

create or replace function gym.enforce_trainer_quota()
returns trigger
language plpgsql
security definer
set search_path = gym, pg_catalog
as $$
declare
  v_limit int := 10;
  v_count int;
begin
  select count(*) into v_count
  from gym.trainers
  where organization_id = new.organization_id;

  if v_count >= v_limit then
    raise exception 'Trainer limit reached (% per club). Edit or remove an inactive trainer first.', v_limit
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create or replace trigger trg_trainer_quota
  before insert on gym.trainers
  for each row execute function gym.enforce_trainer_quota();

create or replace function gym.enforce_member_program_quota()
returns trigger
language plpgsql
security definer
set search_path = gym, pg_catalog
as $$
declare
  v_limit int := 3;
  v_count int;
begin
  select count(*) into v_count
  from gym.member_programs
  where organization_id = new.organization_id
    and member_id = new.member_id
    and kind = new.kind;

  if v_count >= v_limit then
    if new.kind = 'diet' then
      raise exception 'Member diet plan limit reached (% per member). Replace or remove an older diet plan first.', v_limit
        using errcode = 'P0001';
    else
      raise exception 'Member workout plan limit reached (% per member). Replace or remove an older workout plan first.', v_limit
        using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

create or replace trigger trg_member_program_quota
  before insert on gym.member_programs
  for each row execute function gym.enforce_member_program_quota();

-- Index for fast trainer workload & assigned client roster queries
create index if not exists member_programs_trainer_idx
  on gym.member_programs(organization_id, trainer_id)
  where trainer_id is not null;
