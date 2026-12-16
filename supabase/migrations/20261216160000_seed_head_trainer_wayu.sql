-- Seed Head Trainer "Wayu" covering all club coaching specialties for every active organization.

insert into gym.trainers (organization_id, full_name, phone, specialty, active)
select
  o.id,
  'Wayu',
  '',
  'Strength & Conditioning · Fat Loss & Body Recomposition · Muscle Gain & Hypertrophy · Powerlifting & Barbell Form · Indian Nutrition & Diet Coaching · Cardio, Walking & Mobility · Personal Training & Rehab',
  true
from gym.organizations o
where not exists (
  select 1
  from gym.trainers t
  where t.organization_id = o.id
    and lower(trim(t.full_name)) = 'wayu'
);
