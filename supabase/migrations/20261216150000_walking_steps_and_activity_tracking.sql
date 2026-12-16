-- Add daily steps & walking minutes tracking to gym.member_nutrition_logs
-- so coaches and members can log walking goals alongside Indian meals & hydration.

alter table gym.member_nutrition_logs
  add column if not exists target_steps int not null default 8000
    check (target_steps between 1000 and 50000),
  add column if not exists steps int not null default 0
    check (steps between 0 and 100000),
  add column if not exists walking_mins int not null default 0
    check (walking_mins between 0 and 600);

grant insert(target_steps, steps, walking_mins),
      update(target_steps, steps, walking_mins)
  on gym.member_nutrition_logs to authenticated;

notify pgrst, 'reload schema';
