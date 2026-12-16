-- Structured Indian diet & workout plans (Beginner -> Advanced) with macro metadata
-- plus tenant- and branch-scoped daily calorie, macro & hydration tracking per member.

-- 1. Enrich program_templates and member_programs with structured metadata (calories, macros, diet type, split, swaps, guidelines)
alter table gym.program_templates
  add column if not exists meta jsonb not null default '{}'::jsonb
  check (jsonb_typeof(meta) = 'object');

alter table gym.member_programs
  add column if not exists meta jsonb not null default '{}'::jsonb
  check (jsonb_typeof(meta) = 'object');

grant insert(meta), update(meta) on gym.program_templates to authenticated;
grant insert(meta), update(meta) on gym.member_programs to authenticated;

-- 2. Member Daily Calorie, Macro & Hydration Tracker
create table if not exists gym.member_nutrition_logs (
  organization_id uuid not null default club_private.org(),
  branch_id uuid not null default club_private.home_branch(),
  foreign key(organization_id, branch_id) references gym.branches(organization_id, id),
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null,
  foreign key(organization_id, branch_id, member_id) references gym.members(organization_id, branch_id, id) on delete cascade,
  logged_on date not null default (now() at time zone 'Asia/Kolkata')::date,
  target_kcal int not null default 2000 check (target_kcal between 800 and 8000),
  target_protein_g int not null default 120 check (target_protein_g between 20 and 500),
  target_carbs_g int not null default 220 check (target_carbs_g between 0 and 1200),
  target_fat_g int not null default 60 check (target_fat_g between 10 and 300),
  target_water_l numeric(3,1) not null default 3.5 check (target_water_l between 0.5 and 12.0),
  water_l numeric(3,1) not null default 0 check (water_l between 0 and 15.0),
  meals jsonb not null default '[]'::jsonb check (jsonb_typeof(meals) = 'array'),
  total_kcal int not null default 0 check (total_kcal between 0 and 20000),
  total_protein_g int not null default 0 check (total_protein_g between 0 and 1000),
  total_carbs_g int not null default 0 check (total_carbs_g between 0 and 3000),
  total_fat_g int not null default 0 check (total_fat_g between 0 and 1000),
  notes text,
  updated_at timestamptz not null default now(),
  unique(organization_id, member_id, logged_on)
);

create index if not exists member_nutrition_logs_lookup_idx
  on gym.member_nutrition_logs(organization_id, member_id, logged_on desc);

alter table gym.member_nutrition_logs enable row level security;

drop policy if exists branch_access on gym.member_nutrition_logs;
create policy branch_access on gym.member_nutrition_logs for select to authenticated
  using (organization_id = (select club_private.org()) and branch_id = any(array(select unnest(club_private.allowed_branches()))));

drop policy if exists register on gym.member_nutrition_logs;
create policy register on gym.member_nutrition_logs for insert to authenticated
  with check (organization_id = (select club_private.org()) and branch_id = any(club_private.allowed_branches()));

drop policy if exists edit on gym.member_nutrition_logs;
create policy edit on gym.member_nutrition_logs for update to authenticated
  using (organization_id = (select club_private.org()) and branch_id = any(club_private.allowed_branches()))
  with check (organization_id = (select club_private.org()) and branch_id = any(club_private.allowed_branches()));

drop policy if exists remove on gym.member_nutrition_logs;
create policy remove on gym.member_nutrition_logs for delete to authenticated
  using (organization_id = (select club_private.org()) and (select club_private.owner()));

grant select on gym.member_nutrition_logs to authenticated;
grant insert(member_id, logged_on, target_kcal, target_protein_g, target_carbs_g, target_fat_g, target_water_l, water_l, meals, total_kcal, total_protein_g, total_carbs_g, total_fat_g, notes, updated_at),
      update(target_kcal, target_protein_g, target_carbs_g, target_fat_g, target_water_l, water_l, meals, total_kcal, total_protein_g, total_carbs_g, total_fat_g, notes, updated_at),
      delete on gym.member_nutrition_logs to authenticated;

grant all on gym.member_nutrition_logs to service_role;

-- 3. Seed comprehensive Indian Local Diet Plans & Basic-to-Advanced Workout Plans for every active club
insert into gym.program_templates(organization_id, kind, title, goal, level, summary, schedule, meta)
select o.id, t.kind, t.title, t.goal, t.level, t.summary, t.schedule::jsonb, t.meta::jsonb
from gym.organizations o
cross join (
  values
    (
      'diet',
      'Desi Ghar-Ka-Khana Fat Loss (Pure Veg · 1650 kcal)',
      'fat_loss',
      'beginner',
      'Practical North-Indian home diet using roti, dal, dahi, paneer, soya chunks & roasted chana (~₹140/day). Zero fancy ingredients.',
      '[
        {"label":"Early Morning · 6:30 AM","time":"6:30 AM","kcal":95,"protein_g":3,"carbs_g":10,"fat_g":5,"tip":"Hydrate first before tea/coffee","items":["1 glass warm jeera / lemon water (no sugar)","5 soaked almonds + 2 walnuts (70 kcal · 2g P)","Black coffee or green tea (optional pre-workout)"]},
        {"label":"Breakfast · 8:30 AM","time":"8:30 AM","kcal":395,"protein_g":25,"carbs_g":44,"fat_g":12,"tip":"Cook in 1 tsp mustard oil or ghee only","items":["2 Moong Dal / Besan Chilla stuffed with 50g grated paneer (310 kcal · 20g P)","1 katori low-fat dahi / curd (85 kcal · 5g P) + mint chutney"]},
        {"label":"Mid-Morning · 11:30 AM","time":"11:30 AM","kcal":135,"protein_g":5,"carbs_g":24,"fat_g":2,"tip":"Controls lunch cravings","items":["1 seasonal fruit (apple / guava / papaya 150g · 85 kcal)","1 glass masala chaach / buttermilk (50 kcal · 3g P)"]},
        {"label":"Lunch · 1:30 PM","time":"1:30 PM","kcal":480,"protein_g":29,"carbs_g":58,"fat_g":13,"tip":"Eat cucumber-tomato kachumber salad before roti","items":["150g lightly spiced paneer bhurji OR 50g boiled soya chunks sabzi (260 kcal · 21g P)","1 katori yellow moong/toor dal (110 kcal · 6g P)","2 thin wheat phulka rotis without extra ghee (170 kcal · 6g P) + green salad"]},
        {"label":"Evening Pre-Workout · 5:00 PM","time":"5:00 PM","kcal":220,"protein_g":14,"carbs_g":28,"fat_g":5,"tip":"45 mins before training","items":["40g roasted chana (bhuna chana · 145 kcal · 9g P)","1 small banana OR 1 cup black coffee + 20g sattu water (75 kcal · 5g P)"]},
        {"label":"Dinner · 8:00 PM","time":"8:00 PM","kcal":330,"protein_g":29,"carbs_g":18,"fat_g":14,"tip":"Keep carbs light at night; finish 2h before sleep","items":["50g soya chunks stir-fry OR 120g grilled/tawa paneer tikka with capsicum & onion (250 kcal · 26g P)","1 bowl lauki / palak / mix-veg soup (80 kcal · 3g P)"]}
      ]',
      '{"diet_type":"veg","target_kcal":1655,"protein_g":105,"carbs_g":182,"fat_g":51,"fiber_g":32,"water_l":3.5,"duration_weeks":8,"budget_per_day_inr":140,"swaps":["150g paneer ↔ 50g dry boiled soya chunks OR 180g tofu","2 wheat rotis ↔ 150g cooked steamed rice OR 2 jowar/bajra rotis","40g roasted chana ↔ 1 scoop whey in water OR 100g sprouts chaat"],"guidelines":["Use max 2–3 tsp cooking oil/ghee total per day","Avoid biscuit, namkeen, sugary chai & cold drinks","Walk 8,000+ steps daily alongside gym sessions","Sleep 7–8 hours for fat-loss hormone recovery"]}'
    ),
    (
      'diet',
      'Desi Budget Muscle Gain (Veg / Student · 2450 kcal)',
      'muscle_gain',
      'beginner',
      'Affordable high-protein Indian muscle-building plan (~₹125/day) powered by sattu, soya chunks, paneer, peanuts, dahi & dal-chawal.',
      '[
        {"label":"Morning Shake · 7:00 AM","time":"7:00 AM","kcal":360,"protein_g":19,"carbs_g":52,"fat_g":8,"tip":"Desi mass-builder without expensive supplements","items":["50g Chana Sattu + 1 banana + 250ml toned milk + pinch cardamom (360 kcal · 19g P)"]},
        {"label":"Breakfast · 9:30 AM","time":"9:30 AM","kcal":490,"protein_g":22,"carbs_g":64,"fat_g":16,"tip":"Add roasted peanuts & lemon for taste","items":["1 large bowl Poha or Daliya with 25g roasted peanuts & peas (340 kcal · 10g P)","100g low-fat paneer cubes OR 150g dahi + 1 tbsp roasted flaxseed (150 kcal · 12g P)"]},
        {"label":"Lunch · 1:30 PM","time":"1:30 PM","kcal":640,"protein_g":35,"carbs_g":88,"fat_g":14,"tip":"Classic complete-protein Indian combo","items":["1.5 katori Rajma / Chole / Thick Dal (210 kcal · 11g P)","200g cooked steamed rice (260 kcal · 5g P)","50g boiled soya chunks masala stir-fry (170 kcal · 26g P) + cucumber salad"]},
        {"label":"Pre-Workout · 5:00 PM","time":"5:00 PM","kcal":330,"protein_g":14,"carbs_g":44,"fat_g":11,"tip":"Take 45–60 min before lifting","items":["2 wheat rotis / brown bread slices + 1.5 tbsp unsweetened peanut butter (240 kcal · 10g P)","1 medium banana + black coffee (90 kcal · 4g P)"]},
        {"label":"Post-Workout & Dinner · 8:30 PM","time":"8:30 PM","kcal":520,"protein_g":31,"carbs_g":56,"fat_g":17,"tip":"Prioritize protein within 90 min post-workout","items":["150g tawa paneer bhurji / matar paneer (light gravy · 310 kcal · 24g P)","2.5 wheat rotis (210 kcal · 7g P) + green sabzi"]},
        {"label":"Bedtime · 10:15 PM","time":"10:15 PM","kcal":130,"protein_g":7,"carbs_g":12,"fat_g":5,"tip":"Slow-digesting casein overnight","items":["200ml warm haldi toned milk (no sugar · 130 kcal · 7g P)"]}
      ]',
      '{"diet_type":"budget_desi","target_kcal":2470,"protein_g":128,"carbs_g":316,"fat_g":71,"fiber_g":38,"water_l":4.0,"duration_weeks":12,"budget_per_day_inr":125,"swaps":["50g soya chunks ↔ 150g paneer OR 1 scoop whey protein","50g chana sattu ↔ 60g oats + 1 scoop whey","Rajma-chawal ↔ Kala chana + 3 wheat rotis"],"guidelines":["Aim to gain 0.25–0.4 kg/week steadily (not dirty bulk)","Add 1 scoop whey post-workout if budget allows (+24g protein)","Drink 4L water daily — especially on high-soya/sattu intake","Track body weight every Sunday morning empty stomach"]}'
    ),
    (
      'diet',
      'Eggetarian Body Recomposition (Lean & Strong · 2050 kcal)',
      'strength',
      'intermediate',
      'Drop stubborn belly fat while gaining lean muscle using whole eggs, egg whites, paneer, dal-roti, curd & sattu (~₹165/day).',
      '[
        {"label":"Morning · 7:00 AM","time":"7:00 AM","kcal":95,"protein_g":2,"carbs_g":12,"fat_g":4,"tip":"Electrolytes + focus before morning batch","items":["Warm water + pinch pink salt & lemon","5 soaked almonds + black coffee"]},
        {"label":"Breakfast · 8:45 AM","time":"8:45 AM","kcal":455,"protein_g":32,"carbs_g":42,"fat_g":16,"tip":"Complete amino-acid start","items":["Desi Egg Bhurji (2 whole eggs + 4 egg whites, onion, tomato, green chilli · 270 kcal · 26g P)","2 wheat rotis OR 2 toasted multigrain slices (185 kcal · 6g P)"]},
        {"label":"Lunch · 1:30 PM","time":"1:30 PM","kcal":550,"protein_g":33,"carbs_g":64,"fat_g":16,"tip":"Balanced Indian thali","items":["120g paneer bhurji OR 40g soya chunks curry (240 kcal · 20g P)","1 katori thick toor/moong dal (115 kcal · 7g P)","150g cooked rice OR 2 rotis (195 kcal · 6g P) + 100g dahi + salad"]},
        {"label":"Pre-Workout · 5:15 PM","time":"5:15 PM","kcal":250,"protein_g":13,"carbs_g":40,"fat_g":4,"tip":"Clean energy for heavy lifts","items":["40g roasted chana + 1 banana (250 kcal · 13g P)"]},
        {"label":"Post-Workout · 7:30 PM","time":"7:30 PM","kcal":190,"protein_g":28,"carbs_g":12,"fat_g":3,"tip":"Fast protein absorption","items":["5 boiled egg whites + chaat masala OR 1 scoop whey in water (130 kcal · 24g P)","1 guava / orange (60 kcal)"]},
        {"label":"Dinner · 9:00 PM","time":"9:00 PM","kcal":500,"protein_g":35,"carbs_g":42,"fat_g":19,"tip":"High protein + light carbs","items":["Home-style Egg Curry (2 whole + 3 egg whites) OR 150g paneer tikka (330 kcal · 29g P)","2 wheat rotis (170 kcal · 6g P) + cucumber kachumber"]}
      ]',
      '{"diet_type":"eggetarian","target_kcal":2040,"protein_g":143,"carbs_g":212,"fat_g":62,"fiber_g":30,"water_l":3.8,"duration_weeks":10,"budget_per_day_inr":165,"swaps":["4 egg whites ↔ 100g paneer OR 35g soya chunks","2 wheat rotis ↔ 150g jeera rice OR 60g oats","40g roasted chana ↔ 35g sattu lemon drink"],"guidelines":["Hit 1.8–2.0g protein per kg body weight daily","Keep egg yolks to 2–4/day; use whites to scale protein cleanly","Measure cooking oil with a teaspoon — avoid deep-fried snacks","Re-measure waist & strength lifts every 2 weeks"]}'
    ),
    (
      'diet',
      'Non-Veg Indian Strength & Muscle (2600 kcal)',
      'muscle_gain',
      'intermediate',
      'High-protein Desi non-veg plan with tawa chicken, eggs, dal-chawal, curd & oats (~₹230/day) for serious strength & size.',
      '[
        {"label":"Breakfast · 8:00 AM","time":"8:00 AM","kcal":545,"protein_g":34,"carbs_g":56,"fat_g":19,"tip":"Heavy protein + slow-release oats/roti","items":["Masala Omelette (3 whole eggs + 3 egg whites · 305 kcal · 29g P)","60g oats cooked with 200ml toned milk OR 2 parathas light ghee (240 kcal · 5g P)"]},
        {"label":"Mid-Morning · 11:30 AM","time":"11:30 AM","kcal":245,"protein_g":11,"carbs_g":32,"fat_g":8,"tip":"Easy desk snack","items":["150g dahi + 1 banana + 15g roasted peanuts (245 kcal · 11g P)"]},
        {"label":"Lunch · 2:00 PM","time":"2:00 PM","kcal":680,"protein_g":54,"carbs_g":80,"fat_g":14,"tip":"Main anabolic meal of the day","items":["200g tawa/tandoori chicken breast (marinated in dahi, haldi, jeera · 320 kcal · 46g P)","200g cooked rice + 1 katori dal (360 kcal · 8g P) + onion-lemon salad"]},
        {"label":"Pre-Workout · 5:30 PM","time":"5:30 PM","kcal":270,"protein_g":12,"carbs_g":46,"fat_g":4,"tip":"Fuel compound lifts","items":["45g sattu nimbu paani OR 2 slices bread + jam/honey + black coffee + 1 banana (270 kcal)"]},
        {"label":"Post-Workout · 7:45 PM","time":"7:45 PM","kcal":140,"protein_g":26,"carbs_g":5,"fat_g":2,"tip":"Immediate recovery","items":["1 scoop whey protein in cold water OR 6 boiled egg whites (140 kcal · 26g P)"]},
        {"label":"Dinner · 9:15 PM","time":"9:15 PM","kcal":690,"protein_g":49,"carbs_g":72,"fat_g":20,"tip":"Home-style chicken curry + roti","items":["180g home-style chicken curry / bhuna chicken (minimal oil · 340 kcal · 40g P)","3 wheat rotis (260 kcal · 9g P) + 1 katori palak/bhindi sabzi (90 kcal)"]}
      ]',
      '{"diet_type":"non_veg","target_kcal":2570,"protein_g":186,"carbs_g":291,"fat_g":67,"fiber_g":32,"water_l":4.2,"duration_weeks":12,"budget_per_day_inr":230,"swaps":["200g chicken breast ↔ 220g rohu/surmai fish OR 180g paneer + 30g soya","3 wheat rotis ↔ 220g steamed rice","1 scoop whey ↔ 6 boiled egg whites OR 50g soya chunks"],"guidelines":["Marinate chicken in curd, ginger-garlic & tandoori masala — grill/tawa cook in 1 tsp oil","Never skip carbs before heavy leg/back days","Add 5g creatine monohydrate daily with 4L+ water (optional)","Deload calories by 200 kcal on complete rest days"]}'
    ),
    (
      'diet',
      'Advanced Shred & Competition Cut (1750 kcal)',
      'fat_loss',
      'advanced',
      'High-protein, high-satiety Indian cutting protocol (165g+ protein) designed to strip final fat while preserving muscle & lift strength.',
      '[
        {"label":"Fasted Walk & Hydration · 6:30 AM","time":"6:30 AM","kcal":15,"protein_g":0,"carbs_g":2,"fat_g":0,"tip":"30-min brisk walk optional","items":["500ml warm water + 1/4 tsp pink salt + lemon","1 cup black coffee (0 sugar, 0 milk)"]},
        {"label":"Meal 1 · 9:30 AM","time":"9:30 AM","kcal":380,"protein_g":42,"carbs_g":28,"fat_g":10,"tip":"High-leucine first meal","items":["6 boiled egg whites + 1 whole egg scramble (210 kcal · 28g P) OR 160g tofu/paneer bhurji","40g oats / 1.5 multigrain roti + cucumber (170 kcal · 14g P with curd)"]},
        {"label":"Meal 2 · 1:30 PM","time":"1:30 PM","kcal":485,"protein_g":52,"carbs_g":48,"fat_g":9,"tip":"Lean protein + measured rice","items":["200g grilled chicken breast OR 75g boiled soya chunks + 80g paneer (310 kcal · 48g P)","120g cooked rice (155 kcal · 3g P) + large green salad + 1 glass chaach (20 kcal)"]},
        {"label":"Pre-Workout · 5:00 PM","time":"5:00 PM","kcal":190,"protein_g":8,"carbs_g":36,"fat_g":2,"tip":"Timed carbs around training only","items":["1 medium banana + 25g roasted chana + black coffee (190 kcal · 8g P)"]},
        {"label":"Post-Workout · 7:30 PM","time":"7:30 PM","kcal":130,"protein_g":25,"carbs_g":3,"fat_g":2,"tip":"Zero-sugar protein hit","items":["1 scoop whey isolate/concentrate in water OR 6 egg whites (130 kcal · 25g P)"]},
        {"label":"Meal 3 · 8:45 PM","time":"8:45 PM","kcal":540,"protein_g":44,"carbs_g":34,"fat_g":22,"tip":"High-volume veggies keep hunger away","items":["180g tawa chicken / fish OR 160g low-fat paneer tikka (340 kcal · 38g P)","1 wheat roti + big bowl palak/lauki/beans stir-fry + 100g dahi (200 kcal · 6g P)"]}
      ]',
      '{"diet_type":"non_veg","target_kcal":1740,"protein_g":171,"carbs_g":151,"fat_g":45,"fiber_g":34,"water_l":4.5,"duration_weeks":8,"budget_per_day_inr":240,"swaps":["200g chicken breast ↔ 75g soya chunks + 100g low-fat paneer (Pure Veg cut)","120g rice ↔ 1.5 wheat phulka rotis","6 egg whites ↔ 1 scoop whey isolate"],"guidelines":["Weigh raw rice/oats/chicken for accuracy during final 8 weeks","Target 10,000–12,000 daily steps + 4–5 resistance workouts","Include 1 controlled refeed meal (+400 kcal carbs) every 14 days if energy drops","Zero liquid calories — switch to black coffee, nimbu paani with salt, or plain chaach"]}'
    ),
    (
      'workout',
      'Beginner 3-Day Full-Body Foundation (Basic)',
      'general',
      'beginner',
      'Zero-injury starter gym routine (Weeks 1–8) to master form, build stamina, and strengthen every major muscle group in 45 mins.',
      '[
        {"label":"Day 1 · Full Body A (Mon)","focus":"Squat, Push & Pull Basics","est_mins":45,"warmup":"5 min brisk walk + arm circles + 15 bodyweight squats","cardio":"10 min incline treadmill walk (speed 5, incline 6)","items":["Goblet Squat (Dumbbell) — 3 × 10–12 · Rest 75s · Keep chest tall","Machine Chest Press or Incline Push-Up — 3 × 10–12 · Rest 60s","Lat Pulldown (Wide Grip) — 3 × 12 · Rest 60s · Pull to upper chest","Seated Dumbbell Shoulder Press — 3 × 10 · Rest 60s","Plank Hold — 3 × 30–45 sec · Rest 45s"]},
        {"label":"Day 2 · Full Body B (Wed)","focus":"Hinge, Back & Arms","est_mins":45,"warmup":"5 min cycling + hip hinges + band pull-aparts","cardio":"10 min brisk walk or elliptical","items":["Leg Press Machine — 3 × 12 · Rest 75s · Feet shoulder-width","Dumbbell Romanian Deadlift (RDL) — 3 × 10 · Rest 75s · Soft knees, flat back","Seated Cable Row — 3 × 12 · Rest 60s · Squeeze shoulder blades","Dumbbell Bicep Curls — 2 × 12 · Rest 45s","Cable Rope Tricep Pushdowns — 2 × 12 · Rest 45s","Dead Bug / Lying Leg Raises — 3 × 10 · Rest 45s"]},
        {"label":"Day 3 · Full Body C (Fri)","focus":"Unilateral Balance & Conditioning","est_mins":45,"warmup":"5 min treadmill + lunges + shoulder mobility","cardio":"12 min steady cardio zone 2","items":["Static Dumbbell Lunges — 3 × 10/leg · Rest 75s","Incline Dumbbell Press — 3 × 10–12 · Rest 60s","One-Arm Dumbbell Row — 3 × 10/side · Rest 60s","Dumbbell Lateral Raises — 3 × 12–15 · Rest 45s","Standing Calf Raises — 3 × 15 · Rest 45s","Side Plank — 2 × 25 sec/side · Rest 30s"]}
      ]',
      '{"split":"Full Body","days_per_week":3,"session_mins":45,"duration_weeks":8,"est_burn_kcal":320,"progression_rule":"Once you complete all 3 sets at top reps with clean form, increase weight by 2.5 kg next week.","guidelines":["Never ego-lift in weeks 1–4 — control 2 sec lowering on every rep","Rest 1 day between sessions (Mon/Wed/Fri or Tue/Thu/Sat)","Sip 750ml water during workout + stretch 5 mins after"]}'
    ),
    (
      'workout',
      'Upper / Lower 4-Day Strength & Tone',
      'strength',
      'beginner',
      'Structured 4-day split ideal for beginners graduating to intermediate weights — builds real strength and balanced physique.',
      '[
        {"label":"Day 1 · Upper Strength (Mon)","focus":"Chest, Back & Shoulders","est_mins":55,"warmup":"5 min cardio + 2 warm-up sets of bench","cardio":"10 min incline walk","items":["Flat Barbell / DB Bench Press — 4 × 8 · Rest 90s · RPE 8","Lat Pulldown / Assisted Pull-Up — 4 × 8–10 · Rest 90s","Overhead Dumbbell Press — 3 × 10 · Rest 75s","Chest-Supported / Seated Row — 3 × 10 · Rest 75s","Face Pulls — 3 × 15 · Rest 45s · Rear delts & posture","EZ-Bar Curl + Rope Pushdown Superset — 3 × 12 · Rest 60s"]},
        {"label":"Day 2 · Lower Strength (Tue)","focus":"Quads, Hamstrings & Glutes","est_mins":55,"warmup":"5 min bike + hip openers + glute bridges","cardio":"None — prioritize leg recovery","items":["Barbell Back Squat / Hack Squat — 4 × 8 · Rest 2 min · RPE 8","Romanian Deadlift (Barbell/DB) — 3 × 10 · Rest 90s","Bulgarian Split Squat / Walking Lunges — 3 × 10/leg · Rest 75s","Seated / Lying Leg Curl — 3 × 12 · Rest 60s","Standing Calf Raise — 4 × 15 · Rest 45s","Hanging Knee Raises — 3 × 12 · Rest 45s"]},
        {"label":"Day 3 · Upper Hypertrophy (Thu)","focus":"Volume & Aesthetics","est_mins":55,"warmup":"Shoulder dislocates + light incline DB press","cardio":"12 min rowing or cycling","items":["Incline Dumbbell Press — 4 × 10 · Rest 75s","Single-Arm Dumbbell Row — 4 × 10/side · Rest 75s","Cable Flyes / Pec Deck — 3 × 12–15 · Rest 60s","Dumbbell Lateral Raises — 4 × 15 · Rest 45s","Hammer Curls — 3 × 12 · Rest 45s","Overhead Cable Tricep Extension — 3 × 12 · Rest 45s"]},
        {"label":"Day 4 · Lower & Core Conditioning (Fri)","focus":"Posterior Chain & Abs","est_mins":55,"warmup":"5 min walk + kettlebell swings light","cardio":"10 min HIIT bike (30s hard / 60s easy)","items":["Deadlift / Trap-Bar Deadlift — 3 × 6 · Rest 2.5 min · Perfect neutral spine","Leg Press — 3 × 12 · Rest 90s","Leg Extension — 3 × 15 · Rest 60s","Hip Thrust / Glute Bridge — 3 × 12 · Rest 75s","Cable Woodchoppers — 3 × 12/side · Rest 45s","Weighted Plank — 3 × 45 sec · Rest 45s"]}
      ]',
      '{"split":"Upper / Lower","days_per_week":4,"session_mins":55,"duration_weeks":10,"est_burn_kcal":420,"progression_rule":"Log weights every week; add 2.5 kg on upper lifts and 5 kg on lower lifts whenever all target reps feel solid.","guidelines":["Wednesday, Saturday & Sunday are active recovery (8,000 steps)","Keep rest strict with a timer — avoid long phone scrolling","Deload 15% weight on Week 6 if joints feel fatigued"]}'
    ),
    (
      'workout',
      '5-Day Fat-Loss Shred & Metabolic Conditioning',
      'fat_loss',
      'intermediate',
      'High-calorie-burn resistance supersets + athletic conditioning designed for fast inch-loss while keeping muscle full.',
      '[
        {"label":"Day 1 · Upper Push + Metabolic Finisher","focus":"Chest, Shoulders & Triceps","est_mins":60,"warmup":"5 min jump rope / brisk walk + shoulder warm-up","cardio":"12 min treadmill sprints (30s run / 60s walk)","items":["Incline DB Press — 4 × 10 · Rest 60s","Flat Machine Press + Push-Up Superset — 3 × 12 + Max · Rest 60s","DB Arnold Press — 3 × 12 · Rest 60s","Cable Lateral Raises — 4 × 15 · Rest 45s","Tricep Dips + Rope Pushdown — 3 × 12 · Rest 45s"]},
        {"label":"Day 2 · Lower Body Burn","focus":"Quads, Glutes & Calves","est_mins":60,"warmup":"5 min cycling + bodyweight squats & lunges","cardio":"10 min stairmaster / steep incline walk","items":["Barbell Squat / Smith Squat — 4 × 10 · Rest 90s","Dumbbell Walking Lunges — 3 × 24 steps · Rest 60s","Leg Press (High Foot Placement) — 3 × 15 · Rest 60s","Lying Hamstring Curl — 3 × 15 · Rest 45s","Kettlebell Swings — 4 × 20 · Rest 45s · Explosive hip snap"]},
        {"label":"Day 3 · Upper Pull + Core Circuit","focus":"Back, Biceps & Abs","est_mins":60,"warmup":"Band pull-aparts + light lat pulldowns","cardio":"12 min rowing or elliptical intervals","items":["Weighted / Assisted Pull-Ups — 4 × 8–10 · Rest 75s","Barbell / T-Bar Row — 4 × 10 · Rest 75s","Straight-Arm Cable Pulldown — 3 × 15 · Rest 45s","Incline DB Curls + Hammer Curls — 3 × 12 · Rest 45s","Core Circuit (3 rounds): Hanging Leg Raise 12 + Mountain Climbers 30s + Plank 45s"]},
        {"label":"Day 4 · Full-Body Athletic HIIT","focus":"Conditioning & Stubborn Fat","est_mins":45,"warmup":"8 min dynamic mobility + jumping jacks","cardio":"Built-in 25 min EMOM / Circuit","items":["Goblet Squat to Press (Thrusters) — 4 × 12 · Rest 45s","Renegade Rows (DB) — 4 × 10/side · Rest 45s","Box Step-Ups / Jump Squats — 4 × 15 · Rest 45s","Battle Ropes / Sled Push / High Knees — 4 × 30 sec · Rest 45s","Russian Twists + Bicycle Crunches — 3 × 20 · Rest 30s"]},
        {"label":"Day 5 · Weak-Point Arms, Glutes & Cardio","focus":"Pump + LISS Fat Burn","est_mins":55,"warmup":"5 min walk + arm mobility","cardio":"25 min Zone-2 incline treadmill walk (heart rate 125–140)","items":["Romanian Deadlift — 3 × 12 · Rest 75s","Hip Thrust — 3 × 12 · Rest 60s","Cable Flyes — 3 × 15 · Rest 45s","Preacher Curl + Skullcrusher Superset — 3 × 12 · Rest 60s","Vacuum Hold + Hanging Oblique Raises — 3 × 15"]}
      ]',
      '{"split":"HIIT + Strength","days_per_week":5,"session_mins":60,"duration_weeks":8,"est_burn_kcal":520,"progression_rule":"Keep rest periods tight (45–60s) and add 1 rep or 2.5 kg weekly while staying in calorie deficit.","guidelines":["Pair with 1650–1850 kcal high-protein Indian diet for 0.5–0.8 kg/week fat loss","Hit 10,000 steps/day outside the gym","Take 2 rest days (Wed/Sun) for full nervous-system recovery"]}'
    ),
    (
      'workout',
      '6-Day Push / Pull / Legs Hypertrophy (Intermediate)',
      'muscle_gain',
      'intermediate',
      'Gold-standard 6-day Indian gym hypertrophy split hitting every muscle 2×/week with heavy strength + volume pump days.',
      '[
        {"label":"Day 1 · Push Heavy (Mon)","focus":"Chest, Front Delts & Triceps","est_mins":65,"warmup":"Rotator cuff drills + 2 ramping bench sets","cardio":"10 min light walk post-session","items":["Flat Barbell Bench Press — 4 × 6–8 · Rest 2 min · RPE 8.5","Incline Dumbbell Press — 4 × 8–10 · Rest 90s","Standing Overhead Barbell Press — 3 × 8 · Rest 90s","Weighted Dips / Machine Chest Press — 3 × 10 · Rest 75s","Cable Lateral Raises — 4 × 15 · Rest 45s","EZ-Bar Skullcrushers — 3 × 10–12 · Rest 60s"]},
        {"label":"Day 2 · Pull Heavy (Tue)","focus":"Back Thickness, Lats & Biceps","est_mins":65,"warmup":"5 min row + scapular pull-ups","cardio":"None","items":["Barbell Bent-Over Row — 4 × 6–8 · Rest 2 min · RPE 8.5","Weighted Pull-Ups / Heavy Lat Pulldown — 4 × 8 · Rest 90s","Seated Cable Row (Neutral Grip) — 3 × 10 · Rest 75s","Reverse Pec Deck / Face Pulls — 4 × 15 · Rest 45s","Barbell Bicep Curls — 3 × 8–10 · Rest 60s","DB Hammer Curls — 3 × 12 · Rest 45s"]},
        {"label":"Day 3 · Legs Heavy (Wed)","focus":"Quads, Hamstrings & Calves","est_mins":65,"warmup":"Hip 90/90 + leg swings + 2 empty-bar squat sets","cardio":"None","items":["Barbell Back Squat — 4 × 6–8 · Rest 2.5 min · RPE 8.5","Romanian Deadlift — 4 × 8 · Rest 2 min","Leg Press — 3 × 10–12 · Rest 90s","Lying Leg Curl — 3 × 12 · Rest 60s","Standing Calf Raise — 4 × 12–15 · Rest 45s · 2s pause at bottom","Hanging Leg Raises — 3 × 12–15 · Rest 45s"]},
        {"label":"Day 4 · Push Volume (Thu)","focus":"Upper Chest & Side Delts","est_mins":60,"warmup":"Cable external rotations + incline warm-up","cardio":"12 min brisk walk","items":["Incline Barbell / Smith Press — 4 × 10 · Rest 90s","Flat Dumbbell Press — 3 × 10–12 · Rest 75s","Cable Flyes (Low-to-High) — 4 × 12–15 · Rest 60s","Dumbbell Lateral Raises (Drop Set last set) — 4 × 15 · Rest 45s","Overhead Rope Tricep Extension — 4 × 12–15 · Rest 45s"]},
        {"label":"Day 5 · Pull Volume (Fri)","focus":"Lat Width & Arm Peak","est_mins":60,"warmup":"Light pulldowns + band pull-aparts","cardio":"12 min incline walk","items":["Chest-Supported T-Bar Row — 4 × 10 · Rest 90s","Close-Grip Lat Pulldown — 4 × 10–12 · Rest 75s","Single-Arm Cable Row — 3 × 12/side · Rest 60s","Cable Shrugs — 3 × 15 · Rest 45s","Incline Dumbbell Curls — 4 × 12 · Rest 45s","Preacher / Cable Curls — 3 × 15 · Rest 45s"]},
        {"label":"Day 6 · Legs Volume & Abs (Sat)","focus":"Unilateral Sweep & Posterior","est_mins":65,"warmup":"Cycling 5 min + glute activation","cardio":"10 min cooldown walk","items":["Hack Squat / Front Squat — 4 × 10 · Rest 2 min","Bulgarian Split Squat — 3 × 10/leg · Rest 90s","Leg Extension — 4 × 15 · Rest 60s","Seated Leg Curl — 4 × 15 · Rest 60s","Seated Calf Raise — 4 × 15–20 · Rest 45s","Cable Rope Crunches — 4 × 15 · Rest 45s"]}
      ]',
      '{"split":"Push / Pull / Legs","days_per_week":6,"session_mins":65,"duration_weeks":12,"est_burn_kcal":460,"progression_rule":"Use Double Progression: work from bottom to top of rep range, then add 2.5–5 kg while keeping 1–2 reps in reserve (RPE 8–9).","guidelines":["Sunday is mandatory full rest & meal prep","Eat 250–350 kcal surplus with 1.8g+ protein/kg","Take a 1-week deload (50% sets) every 6th week"]}'
    ),
    (
      'workout',
      'Advanced 6-Day Powerbuilding & Peak Physique',
      'strength',
      'advanced',
      'Periodized strength + hypertrophy program pairing heavy Squat/Bench/Deadlift blocks (RPE 8–9) with targeted bodybuilding volume.',
      '[
        {"label":"Day 1 · Lower Power (Squat Focus)","focus":"Maximal Leg Strength","est_mins":75,"warmup":"10 min hip/ankle mobility + 4 ramping squat sets","cardio":"None","items":["Competition Back Squat — 5 × 5 @ 80–85% 1RM · Rest 3 min · RPE 8.5","Pause Squat (2s hole) — 3 × 4 @ 70% · Rest 2 min","Barbell Romanian Deadlift — 4 × 8 · Rest 2 min","Weighted Walking Lunges — 3 × 12/leg · Rest 90s","Standing Calf Raise (Heavy) — 5 × 12 · Rest 60s","Ab Wheel Rollouts — 4 × 12 · Rest 60s"]},
        {"label":"Day 2 · Upper Power (Bench Focus)","focus":"Pressing Strength & Upper Back","est_mins":75,"warmup":"Shoulder CARs + band pull-aparts + 4 ramping bench sets","cardio":"10 min LISS","items":["Flat Barbell Bench Press — 5 × 5 @ 80–85% 1RM · Rest 3 min · RPE 8.5","Spoto / Paused Bench Press — 3 × 6 · Rest 2 min","Pendlay / Barbell Row — 4 × 6 · Rest 2 min","Weighted Chin-Ups — 4 × 6–8 · Rest 2 min","Weighted Dips — 3 × 8–10 · Rest 90s","Heavy Barbell Curls — 3 × 8 · Rest 60s"]},
        {"label":"Day 3 · Posterior Chain & Deadlift","focus":"Deadlift Strength & Back Width","est_mins":75,"warmup":"Glute bridges + RDL warm-up + ramping pulls","cardio":"None","items":["Conventional / Sumo Deadlift — 4 × 4 @ 82–87% 1RM · Rest 3.5 min · RPE 8.5","Deficit Deadlift / Rack Pull — 3 × 5 · Rest 2.5 min","Weighted Pull-Ups — 4 × 8 · Rest 90s","Chest-Supported Row — 4 × 10 · Rest 75s","Seated Leg Curl — 4 × 12 · Rest 60s","Hanging Toes-to-Bar — 4 × 12 · Rest 60s"]},
        {"label":"Day 4 · Chest & Shoulders Hypertrophy","focus":"3D Delts & Upper Chest","est_mins":70,"warmup":"Cable internal/external rotations + light press","cardio":"15 min incline walk","items":["Incline Dumbbell Press — 4 × 8–10 · Rest 90s","Seated Barbell / Machine OHP — 4 × 8–10 · Rest 90s","Weighted Dip / Decline Press — 3 × 10–12 · Rest 75s","Cable Flyes (Stretch focus) — 4 × 15 · Rest 60s","Lateral Raise Mechanical Drop-Set — 5 × 15 · Rest 45s","Rear Delt Cable Crossovers — 4 × 15 · Rest 45s"]},
        {"label":"Day 5 · Back & Arms Specialization","focus":"Lat Sweep, Biceps & Triceps","est_mins":65,"warmup":"Light cable rows + curls","cardio":"15 min Zone-2 cycling","items":["Single-Arm Lat Pulldown — 4 × 10/side · Rest 60s","Meadows / One-Arm DB Row — 4 × 10/side · Rest 75s","Straight-Arm Pulldown — 3 × 15 · Rest 45s","Close-Grip Bench / Skullcrusher — 4 × 10 · Rest 75s","Incline DB Curl + Rope Pushdown Superset — 4 × 12 · Rest 60s","Reverse Grip Curl + Wrist Curls — 3 × 15 · Rest 45s"]},
        {"label":"Day 6 · Quads, Glutes & Conditioning","focus":"Leg Hypertrophy & Core","est_mins":70,"warmup":"8 min cycling + deep goblet squat hold","cardio":"12 min sled/incline intervals","items":["Front Squat / Hack Squat — 4 × 8–10 · Rest 2 min","Barbell Hip Thrust — 4 × 10 · Rest 90s","Bulgarian Split Squat (Drop Set) — 3 × 10/leg · Rest 90s","Leg Extension (1.5 reps) — 4 × 15 · Rest 60s","Seated Calf Raise — 4 × 15 · Rest 45s","Weighted Cable Crunch — 4 × 15 · Rest 45s"]}
      ]',
      '{"split":"Powerbuilding","days_per_week":6,"session_mins":75,"duration_weeks":12,"est_burn_kcal":540,"progression_rule":"Wave loading across 4-week mesocycles: Wk1 RPE 7.5 -> Wk2 RPE 8 -> Wk3 RPE 8.5–9 -> Wk4 Deload (60% volume).","guidelines":["Track 1RM estimates in Member Progress tab every 4 weeks","Minimum 2.0g protein/kg + 8 hours sleep mandatory for CNS recovery","Use lifting belt & wrist wraps on top 85%+ working sets only"]}'
    )
) as t(kind, title, goal, level, summary, schedule, meta)
where not exists (
  select 1 from gym.program_templates pt where pt.organization_id = o.id and pt.title = t.title
);

-- Upgrade legacy 4 starter templates with structured meta so every card shows full macro/split KPIs
update gym.program_templates
   set meta = '{"split":"Upper / Lower","days_per_week":4,"session_mins":50,"duration_weeks":8,"est_burn_kcal":400,"progression_rule":"Add 2.5 kg when you complete all target reps cleanly."}'::jsonb
 where title = '4-Day Lean Strength & Fat Loss' and meta = '{}'::jsonb;

update gym.program_templates
   set meta = '{"split":"Push / Pull / Legs","days_per_week":6,"session_mins":60,"duration_weeks":10,"est_burn_kcal":440,"progression_rule":"Double progression across 8–12 reps before adding weight."}'::jsonb
 where title = 'Push / Pull / Legs Hypertrophy' and meta = '{}'::jsonb;

update gym.program_templates
   set meta = '{"diet_type":"veg","target_kcal":2100,"protein_g":110,"carbs_g":255,"fat_g":65,"fiber_g":34,"water_l":3.5,"duration_weeks":8,"budget_per_day_inr":155}'::jsonb
 where title = 'High-Protein Indian Veg Meal Plan' and meta = '{}'::jsonb;

update gym.program_templates
   set meta = '{"diet_type":"veg","target_kcal":1650,"protein_g":102,"carbs_g":175,"fat_g":52,"fiber_g":30,"water_l":3.5,"duration_weeks":8,"budget_per_day_inr":145}'::jsonb
 where title = 'Clean Fat-Loss Indian Diet (~1650 kcal)' and meta = '{}'::jsonb;

notify pgrst, 'reload schema';
