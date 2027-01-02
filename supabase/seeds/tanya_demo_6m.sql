-- Tanya Fitness · 6-month synthetic demo dataset
-- ------------------------------------------------------------------
-- SCOPE: writes ONLY rows whose organization is slug = 'tanya'.
--        All Fitness (and any other organization) is never read for writes,
--        updated or deleted. Every statement filters on v_org.
-- SAFE TO RE-RUN: seeded rows use deterministic IDs (md5 of a tag) and are
--        removed first, then regenerated relative to "today" in IST.
--        Pre-existing Tanya Fitness rows that were not created by this script
--        are left untouched.
-- REMOVE: run supabase/seeds/tanya_demo_6m_remove.sql
-- NOT A MIGRATION: this file is intentionally outside supabase/migrations so
--        it never runs against other tenants or in schema pipelines.
-- Data is synthetic: names, phones and addresses are fabricated.
-- ------------------------------------------------------------------
-- Run the four DO blocks in order (psql: wrap in begin/commit for one transaction).
-- ================================================================== stage 1: cleanup, trainers, members, memberships, payments, freezes, attendance
do $seed$
declare
  c_tag constant text := 'tf-demo-6m';
  c_members constant int := 64;
  v_org uuid;
  v_branch uuid;
  v_owner uuid;
  v_staff uuid;
  v_audit_floor bigint;
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_now_ist timestamp := (now() at time zone 'Asia/Kolkata');
  v_start date := ((now() at time zone 'Asia/Kolkata')::date - interval '6 months')::date;
  v_span int;
  v_fee int;
  v_price_complete int;
  v_price_strength int;
  v_member_base int;
  v_receipt_base int;
  v_trainers uuid[];
  -- per member
  v_n int;
  v_mid uuid;
  v_gender text;
  v_first text;
  v_last text;
  v_name text;
  v_phone text;
  v_joined date;
  v_goal text;
  v_reg numeric;
  v_morning boolean;
  v_renew numeric;
  v_s date;
  v_e date;
  v_k int;
  v_months int;
  v_plan text;
  v_price int;
  v_base int;
  v_disc int;
  v_adm int;
  v_total int;
  v_msid uuid;
  v_roll numeric;
  v_p1 int;
  v_paydate date;
  v_fz_start date;
  v_fz_days int;
  v_d date;
  v_p numeric;
  v_min int;
  v_in timestamptz;
  v_out timestamptz;
  v_auto boolean;
  v_dow int;
  v_lead_src text;
  -- programs / metrics / nutrition
  r record;
  v_tpl record;
  v_level text;
  v_trainer uuid;
  v_w numeric; v_h numeric; v_bf numeric; v_chest numeric; v_waist numeric; v_arms numeric; v_thighs numeric;
  v_bench numeric; v_squat numeric; v_dl numeric; v_dw numeric;
  v_meals jsonb;
  v_food record;
  v_tk int; v_tp int; v_tc int; v_tf int;
  v_sum_k int; v_sum_p int; v_sum_c int; v_sum_f int;
  v_steps int;
  v_cnt int := 0;
  v_exp int := 0;
  v_mon date;
  v_amt int;
  -- name pools (synthetic)
  f_names text[] := array['Aditi','Bhavna','Charu','Deepika','Ekta','Garima','Himani','Isha','Jyoti','Kritika','Lata','Mansi','Neelam','Pallavi','Rashmi','Sakshi','Tanuja','Urvashi','Vandana','Yamini','Shalini','Komal','Divya','Swati','Anjali','Payal','Monika','Rekha','Shweta','Nisha'];
  m_names text[] := array['Abhishek','Bhupesh','Chetan','Dinesh','Gaurav','Harish','Ishaan','Jatin','Kunal','Lokesh','Mohit','Naveen','Pankaj','Rahul','Sandeep','Tarun','Umesh','Varun','Yash','Amit','Deepak','Hemant','Manoj','Prakash','Rajat','Saurabh','Tushar','Vivek','Akash','Nitin'];
  l_names text[] := array['Joshi','Pant','Bisht','Rawat','Negi','Kandpal','Bhatt','Tiwari','Pandey','Mehra','Chauhan','Karki','Dhami','Bora','Upadhyay','Arora','Sharma','Verma','Saxena','Gupta','Rana','Adhikari','Mehta','Singh'];
  areas text[] := array['Awas Vikas, Rudrapur','Transit Camp, Rudrapur','Adarsh Colony, Rudrapur','Kichha Road, Rudrapur','Gangapur Road, Rudrapur','Indira Colony, Rudrapur','Civil Lines, Rudrapur','Bhadaipura, Rudrapur','Rampura, Rudrapur','Shimla Pistor, Rudrapur','Fauji Colony, Rudrapur','Housing Development, Rudrapur'];
  goals text[] := array['fat_loss','fat_loss','fat_loss','muscle_gain','muscle_gain','strength','general','mobility'];
  goal_notes text[] := array['Goal: fat loss · evening walks','Goal: lose 8 kg before wedding','Goal: belly fat & stamina','Goal: lean muscle gain','Goal: bulk up · student plan','Goal: powerlifting basics','Goal: general fitness','Goal: back pain & mobility'];
  methods text[] := array['cash','upi','upi','cash','upi','cash','card','upi','cash','other'];
  sources text[] := array['website','walk_in','phone','referral','instagram','instagram','referral','walk_in'];
  slots text[] := array['morning','midday','evening','evening','flexible'];
begin
  ---------------------------------------------------------------- scope
  select id into v_org from gym.organizations where slug = 'tanya';
  if v_org is null then raise exception 'Tanya Fitness organization (slug tanya) not found'; end if;
  select id into v_branch from gym.branches where organization_id = v_org order by name, id limit 1;
  if v_branch is null then raise exception 'Tanya Fitness has no branch'; end if;
  select user_id into v_owner from gym.organization_users where organization_id = v_org and role = 'owner' order by login_id limit 1;
  select user_id into v_staff from gym.organization_users where organization_id = v_org and role = 'staff' order by login_id limit 1;
  v_staff := coalesce(v_staff, v_owner);
  select coalesce(max(id), 0) into v_audit_floor from gym.audit_logs;

  select coalesce(admission_fee, 0) into v_fee from gym.settings where organization_id = v_org;
  v_fee := coalesce(v_fee, 0);
  select monthly_price into v_price_complete from gym.plans where organization_id = v_org and id = 'complete';
  -- the older "strength" plan is only used for early history when it is still active for this club
  select monthly_price into v_price_strength from gym.plans where organization_id = v_org and id = 'strength' and active;
  if v_price_complete is null then raise exception 'Tanya Fitness plan "complete" missing'; end if;
  v_span := v_today - v_start - 1;

  ---------------------------------------------------------------- cleanup previous run (Tanya Fitness only)
  delete from gym.leads where organization_id = v_org
    and id in (select md5(c_tag || ':lead:' || g)::uuid from generate_series(1, 400) g);
  delete from gym.members where organization_id = v_org
    and id in (select md5(c_tag || ':member:' || g)::uuid from generate_series(1, 400) g);
  delete from gym.expenses where organization_id = v_org
    and id in (select md5(c_tag || ':expense:' || g)::uuid from generate_series(1, 1000) g);
  delete from gym.trainers where organization_id = v_org
    and id in (select md5(c_tag || ':trainer:' || g)::uuid from generate_series(1, 10) g);
  delete from gym.audit_logs where organization_id = v_org and details ->> 'seed' = c_tag;

  select coalesce(max(member_no), 0) into v_member_base from gym.members where organization_id = v_org;
  select coalesce(max(receipt_no), 1000) into v_receipt_base from gym.payments where organization_id = v_org;

  perform setseed(0.4242);

  drop table if exists pg_temp.seed_pay;
  drop table if exists pg_temp.seed_att;
  create temp table seed_pay(member_id uuid, membership_id uuid, amount int, paid_on date, method text, note text, ts timestamptz);
  create temp table seed_att(member_id uuid, check_in timestamptz, check_out timestamptz, auto boolean);

  ---------------------------------------------------------------- trainers (2 extra, within quota of 10)
  if (select count(*) from gym.trainers where organization_id = v_org) <= 8 then
    insert into gym.trainers(organization_id, id, full_name, phone, specialty, active, shift, experience_years, certifications, pt_monthly_fee, max_pt_clients, bio, created_at)
    values
      (v_org, md5(c_tag || ':trainer:1')::uuid, 'Coach Rahul Adhikari', '9412000101', 'Functional Training, HIIT & Morning Batch', true, 'morning', 4,
       'ACE CPT · Functional Movement', 3000, 18, 'Runs the 6 AM functional batch. Focus on mobility, kettlebells and conditioning for working professionals.',
       ((v_start + 2) + time '09:00') at time zone 'Asia/Kolkata'),
      (v_org, md5(c_tag || ':trainer:2')::uuid, 'Coach Pallavi Rana', '9412000102', 'Yoga, Mobility & Women''s Strength', true, 'evening', 3,
       'RYT-200 Yoga · Pre/Post-natal fitness', 2500, 15, 'Evening mobility and women''s strength coach. Helps beginners build confidence with free weights.',
       ((v_start + 40) + time '17:00') at time zone 'Asia/Kolkata');
  end if;
  select array_agg(id order by full_name) into v_trainers from gym.trainers where organization_id = v_org and active;

  ---------------------------------------------------------------- members, memberships, payments, freezes, attendance
  for v_n in 1 .. c_members loop
    v_mid := md5(c_tag || ':member:' || v_n)::uuid;
    v_gender := case when random() < 0.46 then 'female' else 'male' end;
    v_first := case when v_gender = 'female' then f_names[1 + (v_n * 7) % array_length(f_names, 1)]
                    else m_names[1 + (v_n * 7) % array_length(m_names, 1)] end;
    v_last := l_names[1 + (v_n * 11) % array_length(l_names, 1)];
    v_name := v_first || ' ' || v_last;
    v_phone := '9' || lpad(((v_n * 7919 + 1234567) * 37 % 1000000000)::text, 9, '0');
    v_joined := case when v_n <= 14 then v_start + floor(random() * 20)::int
                     else v_start + floor(sqrt(random()) * v_span)::int end;
    v_goal := goals[1 + floor(random() * array_length(goals, 1))::int];
    v_reg := 0.32 + random() * 0.5;
    v_morning := random() < 0.45;
    v_renew := case when v_n in (3, 9) then -1 else 0.55 + random() * 0.4 end;  -- #3 and #9 lapse and are archived

    insert into gym.members(organization_id, branch_id, id, member_no, full_name, phone, gender, dob, address, joined_on, notes, archived, created_at)
    values (v_org, v_branch, v_mid, v_member_base + v_n, v_name, v_phone, v_gender,
            (v_today - ((18 + floor(random() * 30))::int * 365 + floor(random() * 300)::int)),
            areas[1 + floor(random() * array_length(areas, 1))::int],
            v_joined,
            goal_notes[array_position(goals, v_goal)] || case when v_morning then ' · morning batch' else ' · evening batch' end
              || case when v_n in (3, 9) then ' · Moved out of Rudrapur' else '' end,
            v_n in (3, 9),
            (v_joined + make_time(10 + floor(random() * 9)::int, floor(random() * 59)::int, 0)) at time zone 'Asia/Kolkata');

    -- membership chain
    v_s := v_joined;
    v_k := 0;
    loop
      exit when v_s > v_today;
      v_roll := random();
      v_months := case when v_roll < 0.48 or v_n in (3, 9) then 1 when v_roll < 0.82 then 3 else 6 end;
      v_plan := case when v_price_strength is not null and v_s < v_start + 75 and random() < 0.35 then 'strength' else 'complete' end;
      v_price := case when v_plan = 'strength' then v_price_strength else v_price_complete end;
      v_base := v_price * v_months;
      v_disc := case v_months
                  when 6 then (array[500, 750, 1000])[1 + floor(random() * 3)::int]
                  when 3 then (array[0, 0, 150, 300])[1 + floor(random() * 4)::int]
                  else case when random() < 0.1 then 100 else 0 end end;
      v_adm := case when v_k = 0 then v_fee else 0 end;
      v_e := (v_s + make_interval(months => v_months))::date;
      v_total := greatest(v_base - v_disc + v_adm, 0);

      -- optional freeze on longer plans
      v_fz_start := null; v_fz_days := 0;
      if v_months >= 3 and random() < 0.16 then
        v_fz_start := v_s + 20 + floor(random() * greatest(v_months * 30 - 45, 5))::int;
        v_fz_days := 7 + floor(random() * 15)::int;
        if v_fz_start > v_today - 1 then v_fz_start := null; v_fz_days := 0; end if;
      end if;
      v_e := v_e + v_fz_days;

      v_msid := gen_random_uuid();
      insert into gym.memberships(organization_id, branch_id, id, member_id, plan_id, months, start_date, end_date, due_date,
                                  monthly_price, base_amount, discount, admission_fee, note, created_at)
      values (v_org, v_branch, v_msid, v_mid, v_plan, v_months, v_s, v_e, v_s + 3, v_price, v_base, v_disc, v_adm,
              case when v_k = 0 then 'New joining' when v_months = 6 then 'Renewal · 6-month saver' else 'Renewal' end,
              (v_s + make_time(9 + floor(random() * 11)::int, floor(random() * 59)::int, 0)) at time zone 'Asia/Kolkata');

      if v_fz_days > 0 then
        insert into gym.membership_freezes(organization_id, branch_id, membership_id, member_id, days, old_end_date, new_end_date, reason, created_by, created_at)
        values (v_org, v_branch, v_msid, v_mid, v_fz_days, v_e - v_fz_days, v_e,
                (array['Out of station · family function','Medical rest · knee strain','Exams','Office travel','Viral fever recovery','Festival travel home'])[1 + floor(random() * 6)::int],
                v_staff, (v_fz_start + time '11:00') at time zone 'Asia/Kolkata');
      end if;

      -- payments
      v_roll := random();
      if v_total > 0 then
        if v_s > v_today - 12 and v_roll < 0.4 then
          if v_roll >= 0.14 then
            v_p1 := greatest(100, round(v_total * 0.5 / 100.0)::int * 100);
            insert into seed_pay values (v_mid, v_msid, least(v_p1, v_total), v_s, methods[1 + floor(random() * 10)::int], 'Part payment at joining', null);
          end if; -- else: fully unpaid (shows up in dues / overdue)
        elsif v_roll < 0.18 then
          v_p1 := least(v_total - 100, greatest(100, round(v_total * 0.6 / 100.0)::int * 100));
          insert into seed_pay values (v_mid, v_msid, v_p1, v_s, methods[1 + floor(random() * 10)::int], 'Part payment', null);
          v_paydate := v_s + 7 + floor(random() * 14)::int;
          if v_paydate <= v_today then
            insert into seed_pay values (v_mid, v_msid, v_total - v_p1, v_paydate, methods[1 + floor(random() * 10)::int], 'Balance cleared', null);
          end if;
        else
          insert into seed_pay values (v_mid, v_msid, v_total, v_s, methods[1 + floor(random() * 10)::int], null, null);
        end if;
      end if;

      -- attendance across the paid window
      v_d := v_s;
      while v_d <= least(v_e - 1, v_today) loop
        if v_fz_start is null or v_d < v_fz_start or v_d >= v_fz_start + v_fz_days then
          v_dow := extract(dow from v_d)::int;
          v_p := v_reg * case when v_dow = 0 then 0.3 else 1 end
                       * case when v_d - v_joined < 21 then 1.15 else 1 end;
          if random() < v_p then
            if v_dow = 0 then
              v_min := 420 + floor(random() * 270)::int;              -- Sunday 07:00-11:30
            elsif v_morning then
              v_min := 345 + floor(random() * 225)::int;              -- 05:45-09:30
            else
              v_min := 990 + floor(random() * 255)::int;              -- 16:30-20:45
            end if;
            v_in := (v_d + make_interval(mins => v_min)) at time zone 'Asia/Kolkata';
            if v_in < now() then
              v_auto := random() < 0.06;
              if v_auto then
                v_out := club_private.shift_checkout_at(v_in);
              else
                v_out := v_in + make_interval(mins => 40 + floor(random() * 65)::int);
              end if;
              if v_out > now() then
                if v_in > now() - interval '3 hours' then v_out := null; v_auto := false;  -- still in the gym
                else v_out := now() - interval '5 minutes'; end if;
              end if;
              insert into seed_att values (v_mid, v_in, v_out, v_auto);
            end if;
          end if;
        end if;
        v_d := v_d + 1;
      end loop;

      exit when random() > v_renew;
      v_s := v_e + case when random() < 0.72 then 0 else 1 + floor(random() * 6)::int end;
      v_k := v_k + 1;
    end loop;
  end loop;

  -- receipts in chronological order
  insert into gym.payments(organization_id, branch_id, member_id, membership_id, receipt_no, amount, paid_on, method, note, created_at)
  select v_org, v_branch, p.member_id, p.membership_id,
         v_receipt_base + row_number() over (order by p.paid_on, p.member_id, p.amount desc),
         p.amount, p.paid_on, p.method, p.note,
         (p.paid_on + time '10:00' + make_interval(mins => (abs(hashtext(p.membership_id::text || p.amount)) % 600))) at time zone 'Asia/Kolkata'
    from seed_pay p;

  insert into gym.attendance(organization_id, branch_id, member_id, check_in, check_out, auto_checked_out)
  select v_org, v_branch, a.member_id, a.check_in, a.check_out, a.auto from seed_att a order by a.check_in;
  -- drop audit rows the triggers wrote during this stage (a dated history is rebuilt in stage 4)
  delete from gym.audit_logs where organization_id = v_org and id > v_audit_floor and created_at = now();
  raise notice 'stage 1 done';
end
$seed$;

-- ================================================================== stage 2: leads
do $seed$
declare
  c_tag constant text := 'tf-demo-6m';
  c_members constant int := 64;
  v_org uuid;
  v_branch uuid;
  v_owner uuid;
  v_staff uuid;
  v_audit_floor bigint;
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_now_ist timestamp := (now() at time zone 'Asia/Kolkata');
  v_start date := ((now() at time zone 'Asia/Kolkata')::date - interval '6 months')::date;
  v_span int;
  v_fee int;
  v_price_complete int;
  v_price_strength int;
  v_member_base int;
  v_receipt_base int;
  v_trainers uuid[];
  -- per member
  v_n int;
  v_mid uuid;
  v_gender text;
  v_first text;
  v_last text;
  v_name text;
  v_phone text;
  v_joined date;
  v_goal text;
  v_reg numeric;
  v_morning boolean;
  v_renew numeric;
  v_s date;
  v_e date;
  v_k int;
  v_months int;
  v_plan text;
  v_price int;
  v_base int;
  v_disc int;
  v_adm int;
  v_total int;
  v_msid uuid;
  v_roll numeric;
  v_p1 int;
  v_paydate date;
  v_fz_start date;
  v_fz_days int;
  v_d date;
  v_p numeric;
  v_min int;
  v_in timestamptz;
  v_out timestamptz;
  v_auto boolean;
  v_dow int;
  v_lead_src text;
  -- programs / metrics / nutrition
  r record;
  v_tpl record;
  v_level text;
  v_trainer uuid;
  v_w numeric; v_h numeric; v_bf numeric; v_chest numeric; v_waist numeric; v_arms numeric; v_thighs numeric;
  v_bench numeric; v_squat numeric; v_dl numeric; v_dw numeric;
  v_meals jsonb;
  v_food record;
  v_tk int; v_tp int; v_tc int; v_tf int;
  v_sum_k int; v_sum_p int; v_sum_c int; v_sum_f int;
  v_steps int;
  v_cnt int := 0;
  v_exp int := 0;
  v_mon date;
  v_amt int;
  -- name pools (synthetic)
  f_names text[] := array['Aditi','Bhavna','Charu','Deepika','Ekta','Garima','Himani','Isha','Jyoti','Kritika','Lata','Mansi','Neelam','Pallavi','Rashmi','Sakshi','Tanuja','Urvashi','Vandana','Yamini','Shalini','Komal','Divya','Swati','Anjali','Payal','Monika','Rekha','Shweta','Nisha'];
  m_names text[] := array['Abhishek','Bhupesh','Chetan','Dinesh','Gaurav','Harish','Ishaan','Jatin','Kunal','Lokesh','Mohit','Naveen','Pankaj','Rahul','Sandeep','Tarun','Umesh','Varun','Yash','Amit','Deepak','Hemant','Manoj','Prakash','Rajat','Saurabh','Tushar','Vivek','Akash','Nitin'];
  l_names text[] := array['Joshi','Pant','Bisht','Rawat','Negi','Kandpal','Bhatt','Tiwari','Pandey','Mehra','Chauhan','Karki','Dhami','Bora','Upadhyay','Arora','Sharma','Verma','Saxena','Gupta','Rana','Adhikari','Mehta','Singh'];
  areas text[] := array['Awas Vikas, Rudrapur','Transit Camp, Rudrapur','Adarsh Colony, Rudrapur','Kichha Road, Rudrapur','Gangapur Road, Rudrapur','Indira Colony, Rudrapur','Civil Lines, Rudrapur','Bhadaipura, Rudrapur','Rampura, Rudrapur','Shimla Pistor, Rudrapur','Fauji Colony, Rudrapur','Housing Development, Rudrapur'];
  goals text[] := array['fat_loss','fat_loss','fat_loss','muscle_gain','muscle_gain','strength','general','mobility'];
  goal_notes text[] := array['Goal: fat loss · evening walks','Goal: lose 8 kg before wedding','Goal: belly fat & stamina','Goal: lean muscle gain','Goal: bulk up · student plan','Goal: powerlifting basics','Goal: general fitness','Goal: back pain & mobility'];
  methods text[] := array['cash','upi','upi','cash','upi','cash','card','upi','cash','other'];
  sources text[] := array['website','walk_in','phone','referral','instagram','instagram','referral','walk_in'];
  slots text[] := array['morning','midday','evening','evening','flexible'];
begin
  ---------------------------------------------------------------- scope
  select id into v_org from gym.organizations where slug = 'tanya';
  if v_org is null then raise exception 'Tanya Fitness organization (slug tanya) not found'; end if;
  select id into v_branch from gym.branches where organization_id = v_org order by name, id limit 1;
  if v_branch is null then raise exception 'Tanya Fitness has no branch'; end if;
  select user_id into v_owner from gym.organization_users where organization_id = v_org and role = 'owner' order by login_id limit 1;
  select user_id into v_staff from gym.organization_users where organization_id = v_org and role = 'staff' order by login_id limit 1;
  v_staff := coalesce(v_staff, v_owner);
  select coalesce(max(id), 0) into v_audit_floor from gym.audit_logs;

  select coalesce(admission_fee, 0) into v_fee from gym.settings where organization_id = v_org;
  v_fee := coalesce(v_fee, 0);
  select monthly_price into v_price_complete from gym.plans where organization_id = v_org and id = 'complete';
  -- the older "strength" plan is only used for early history when it is still active for this club
  select monthly_price into v_price_strength from gym.plans where organization_id = v_org and id = 'strength' and active;
  if v_price_complete is null then raise exception 'Tanya Fitness plan "complete" missing'; end if;
  v_span := v_today - v_start - 1;

  perform setseed(0.5151);
  ---------------------------------------------------------------- leads (converted + open pipeline)
  for r in
    select m.id, m.full_name, m.phone, m.joined_on, m.notes, row_number() over (order by m.member_no) rn
      from gym.members m
     where m.organization_id = v_org
       and m.id in (select md5(c_tag || ':member:' || g)::uuid from generate_series(1, c_members, 2) g)
  loop
    v_cnt := v_cnt + 1;
    v_lead_src := sources[1 + floor(random() * array_length(sources, 1))::int];
    insert into gym.leads(organization_id, branch_id, id, full_name, phone, goal, preferred_slot, interested_plan, source, status,
                          follow_up_on, notes, converted_member_id, created_at, updated_at)
    values (v_org, v_branch, md5(c_tag || ':lead:' || v_cnt)::uuid, r.full_name, r.phone,
            goals[1 + floor(random() * array_length(goals, 1))::int],
            slots[1 + floor(random() * array_length(slots, 1))::int],
            'complete', v_lead_src, 'converted', null,
            case v_lead_src when 'referral' then 'Referred by existing member' when 'instagram' then 'DM after reels ad' else 'Asked about monthly plan & timings' end,
            r.id,
            ((r.joined_on - (1 + floor(random() * 9))::int) + time '18:00') at time zone 'Asia/Kolkata',
            (r.joined_on + time '19:00') at time zone 'Asia/Kolkata');
  end loop;

  for v_n in 1 .. 30 loop
    v_cnt := v_cnt + 1;
    v_d := v_start + floor(power(random(), 0.6) * v_span)::int;   -- skew towards recent
    v_gender := case when random() < 0.5 then 'female' else 'male' end;
    v_name := case when v_gender = 'female' then f_names[1 + (v_n * 13 + 5) % array_length(f_names, 1)]
                   else m_names[1 + (v_n * 13 + 5) % array_length(m_names, 1)] end
              || ' ' || l_names[1 + (v_n * 5 + 3) % array_length(l_names, 1)];
    v_lead_src := sources[1 + floor(random() * array_length(sources, 1))::int];
    insert into gym.leads(organization_id, branch_id, id, full_name, phone, goal, preferred_slot, interested_plan, source, status,
                          follow_up_on, notes, created_at, updated_at)
    values (v_org, v_branch, md5(c_tag || ':lead:' || v_cnt)::uuid, v_name,
            '8' || lpad(((v_n * 104729 + 7654321) * 31 % 1000000000)::text, 9, '0'),
            goals[1 + floor(random() * array_length(goals, 1))::int],
            slots[1 + floor(random() * array_length(slots, 1))::int],
            case when random() < 0.8 then 'complete' else null end,
            v_lead_src,
            case
              when v_today - v_d > 35 then (array['lost','lost','lost','contacted'])[1 + floor(random() * 4)::int]
              when v_today - v_d > 14 then (array['lost','contacted','visited','trial_booked'])[1 + floor(random() * 4)::int]
              else (array['new','new','contacted','trial_booked','visited'])[1 + floor(random() * 5)::int]
            end,
            case when v_today - v_d <= 14 then v_today + floor(random() * 6)::int
                 when v_today - v_d <= 35 then v_d + 10 else null end,
            (array['Asked for fees on WhatsApp','Wants ladies evening batch timings','Comparing with another gym','Will join after Diwali','Trial booked via website','Needs PT pricing','Student · asked for discount','Called back, no answer'])[1 + floor(random() * 8)::int],
            (v_d + make_time(9 + floor(random() * 12)::int, floor(random() * 59)::int, 0)) at time zone 'Asia/Kolkata',
            (least(v_d + floor(random() * 5)::int, v_today) + time '20:00') at time zone 'Asia/Kolkata');
  end loop;
  update gym.leads set updated_at = least(updated_at, now()), created_at = least(created_at, now())
   where organization_id = v_org and id in (select md5(c_tag || ':lead:' || g)::uuid from generate_series(1, 400) g);

  -- drop audit rows the triggers wrote during this stage (a dated history is rebuilt in stage 4)
  delete from gym.audit_logs where organization_id = v_org and id > v_audit_floor and created_at = now();
  raise notice 'stage 2 done';
end
$seed$;

-- ================================================================== stage 3: programs, nutrition logs, body metrics
do $seed$
declare
  c_tag constant text := 'tf-demo-6m';
  c_members constant int := 64;
  v_org uuid;
  v_branch uuid;
  v_owner uuid;
  v_staff uuid;
  v_audit_floor bigint;
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_now_ist timestamp := (now() at time zone 'Asia/Kolkata');
  v_start date := ((now() at time zone 'Asia/Kolkata')::date - interval '6 months')::date;
  v_span int;
  v_fee int;
  v_price_complete int;
  v_price_strength int;
  v_member_base int;
  v_receipt_base int;
  v_trainers uuid[];
  -- per member
  v_n int;
  v_mid uuid;
  v_gender text;
  v_first text;
  v_last text;
  v_name text;
  v_phone text;
  v_joined date;
  v_goal text;
  v_reg numeric;
  v_morning boolean;
  v_renew numeric;
  v_s date;
  v_e date;
  v_k int;
  v_months int;
  v_plan text;
  v_price int;
  v_base int;
  v_disc int;
  v_adm int;
  v_total int;
  v_msid uuid;
  v_roll numeric;
  v_p1 int;
  v_paydate date;
  v_fz_start date;
  v_fz_days int;
  v_d date;
  v_p numeric;
  v_min int;
  v_in timestamptz;
  v_out timestamptz;
  v_auto boolean;
  v_dow int;
  v_lead_src text;
  -- programs / metrics / nutrition
  r record;
  v_tpl record;
  v_level text;
  v_trainer uuid;
  v_w numeric; v_h numeric; v_bf numeric; v_chest numeric; v_waist numeric; v_arms numeric; v_thighs numeric;
  v_bench numeric; v_squat numeric; v_dl numeric; v_dw numeric;
  v_meals jsonb;
  v_food record;
  v_tk int; v_tp int; v_tc int; v_tf int;
  v_sum_k int; v_sum_p int; v_sum_c int; v_sum_f int;
  v_steps int;
  v_cnt int := 0;
  v_exp int := 0;
  v_mon date;
  v_amt int;
  -- name pools (synthetic)
  f_names text[] := array['Aditi','Bhavna','Charu','Deepika','Ekta','Garima','Himani','Isha','Jyoti','Kritika','Lata','Mansi','Neelam','Pallavi','Rashmi','Sakshi','Tanuja','Urvashi','Vandana','Yamini','Shalini','Komal','Divya','Swati','Anjali','Payal','Monika','Rekha','Shweta','Nisha'];
  m_names text[] := array['Abhishek','Bhupesh','Chetan','Dinesh','Gaurav','Harish','Ishaan','Jatin','Kunal','Lokesh','Mohit','Naveen','Pankaj','Rahul','Sandeep','Tarun','Umesh','Varun','Yash','Amit','Deepak','Hemant','Manoj','Prakash','Rajat','Saurabh','Tushar','Vivek','Akash','Nitin'];
  l_names text[] := array['Joshi','Pant','Bisht','Rawat','Negi','Kandpal','Bhatt','Tiwari','Pandey','Mehra','Chauhan','Karki','Dhami','Bora','Upadhyay','Arora','Sharma','Verma','Saxena','Gupta','Rana','Adhikari','Mehta','Singh'];
  areas text[] := array['Awas Vikas, Rudrapur','Transit Camp, Rudrapur','Adarsh Colony, Rudrapur','Kichha Road, Rudrapur','Gangapur Road, Rudrapur','Indira Colony, Rudrapur','Civil Lines, Rudrapur','Bhadaipura, Rudrapur','Rampura, Rudrapur','Shimla Pistor, Rudrapur','Fauji Colony, Rudrapur','Housing Development, Rudrapur'];
  goals text[] := array['fat_loss','fat_loss','fat_loss','muscle_gain','muscle_gain','strength','general','mobility'];
  goal_notes text[] := array['Goal: fat loss · evening walks','Goal: lose 8 kg before wedding','Goal: belly fat & stamina','Goal: lean muscle gain','Goal: bulk up · student plan','Goal: powerlifting basics','Goal: general fitness','Goal: back pain & mobility'];
  methods text[] := array['cash','upi','upi','cash','upi','cash','card','upi','cash','other'];
  sources text[] := array['website','walk_in','phone','referral','instagram','instagram','referral','walk_in'];
  slots text[] := array['morning','midday','evening','evening','flexible'];
begin
  ---------------------------------------------------------------- scope
  select id into v_org from gym.organizations where slug = 'tanya';
  if v_org is null then raise exception 'Tanya Fitness organization (slug tanya) not found'; end if;
  select id into v_branch from gym.branches where organization_id = v_org order by name, id limit 1;
  if v_branch is null then raise exception 'Tanya Fitness has no branch'; end if;
  select user_id into v_owner from gym.organization_users where organization_id = v_org and role = 'owner' order by login_id limit 1;
  select user_id into v_staff from gym.organization_users where organization_id = v_org and role = 'staff' order by login_id limit 1;
  v_staff := coalesce(v_staff, v_owner);
  select coalesce(max(id), 0) into v_audit_floor from gym.audit_logs;

  select coalesce(admission_fee, 0) into v_fee from gym.settings where organization_id = v_org;
  v_fee := coalesce(v_fee, 0);
  select monthly_price into v_price_complete from gym.plans where organization_id = v_org and id = 'complete';
  -- the older "strength" plan is only used for early history when it is still active for this club
  select monthly_price into v_price_strength from gym.plans where organization_id = v_org and id = 'strength' and active;
  if v_price_complete is null then raise exception 'Tanya Fitness plan "complete" missing'; end if;
  v_span := v_today - v_start - 1;

  perform setseed(0.6161);
  ---------------------------------------------------------------- programs, metrics, nutrition
  v_cnt := 0;
  for r in
    select m.id, m.member_no, m.gender, m.joined_on, m.notes, row_number() over (order by m.member_no) rn
      from gym.members m
     where m.organization_id = v_org and not m.archived
       and m.id in (select md5(c_tag || ':member:' || g)::uuid from generate_series(1, c_members) g)
  loop
    v_goal := case
      when r.notes like 'Goal: lean%' or r.notes like 'Goal: bulk%' then 'muscle_gain'
      when r.notes like 'Goal: power%' then 'strength'
      when r.notes like 'Goal: general%' then 'general'
      when r.notes like 'Goal: back%' then 'mobility'
      else 'fat_loss' end;
    v_trainer := v_trainers[1 + (r.rn::int % array_length(v_trainers, 1))];

    -- workout + diet plans for ~3 of every 4 members
    if r.rn % 4 <> 3 then
      v_level := case when v_today - r.joined_on > 100 then 'intermediate' else 'beginner' end;
      -- early beginner block (inactive) for long-tenure members
      if v_level = 'intermediate' and r.rn % 3 = 0 then
        select id, title, schedule, meta into v_tpl from gym.program_templates
         where organization_id = v_org and kind = 'workout'
           and title = case v_goal when 'fat_loss' then '4-Day Lean Strength & Fat Loss'
                                   when 'strength' then 'Upper / Lower 4-Day Strength & Tone'
                                   else 'Beginner 3-Day Full-Body Foundation (Basic)' end
         limit 1;
        if v_tpl.id is not null then
          insert into gym.member_programs(organization_id, branch_id, member_id, template_id, trainer_id, kind, title, schedule, meta, assigned_on, notes, active, created_at)
          values (v_org, v_branch, r.id, v_tpl.id, v_trainer, 'workout', v_tpl.title, v_tpl.schedule, v_tpl.meta, r.joined_on + 2,
                  'Foundation block · completed', false, ((r.joined_on + 2) + time '18:30') at time zone 'Asia/Kolkata');
        end if;
      end if;

      select id, title, schedule, meta into v_tpl from gym.program_templates
       where organization_id = v_org and kind = 'workout'
         and title = case
           when v_goal = 'fat_loss' and v_level = 'beginner' then '4-Day Lean Strength & Fat Loss'
           when v_goal = 'fat_loss' then '5-Day Fat-Loss Shred & Metabolic Conditioning'
           when v_goal = 'muscle_gain' and v_level = 'beginner' then 'Beginner 3-Day Full-Body Foundation (Basic)'
           when v_goal = 'muscle_gain' then '6-Day Push / Pull / Legs Hypertrophy (Intermediate)'
           when v_goal = 'strength' and v_level = 'beginner' then 'Upper / Lower 4-Day Strength & Tone'
           when v_goal = 'strength' then 'Advanced 6-Day Powerbuilding & Peak Physique'
           when v_level = 'beginner' then 'Beginner 3-Day Full-Body Foundation (Basic)'
           else 'Upper / Lower 4-Day Strength & Tone' end
       limit 1;
      if v_tpl.id is null then
        select id, title, schedule, meta into v_tpl from gym.program_templates where organization_id = v_org and kind = 'workout' order by created_at limit 1;
      end if;
      if v_tpl.id is not null then
        insert into gym.member_programs(organization_id, branch_id, member_id, template_id, trainer_id, kind, title, schedule, meta, assigned_on, notes, active, created_at)
        values (v_org, v_branch, r.id, v_tpl.id, v_trainer, 'workout', v_tpl.title, v_tpl.schedule, v_tpl.meta,
                case when v_level = 'intermediate' then least(r.joined_on + 75, v_today) else least(r.joined_on + 2, v_today) end,
                case when v_level = 'intermediate' then 'Progressed after foundation block' else 'Starter plan · focus on form' end,
                true, ((case when v_level = 'intermediate' then least(r.joined_on + 75, v_today) else least(r.joined_on + 2, v_today) end) + time '18:45') at time zone 'Asia/Kolkata');
      end if;

      select id, title, schedule, meta into v_tpl from gym.program_templates
       where organization_id = v_org and kind = 'diet'
         and title = case
           when v_goal = 'fat_loss' and r.rn % 2 = 0 then 'Desi Ghar-Ka-Khana Fat Loss (Pure Veg · 1650 kcal)'
           when v_goal = 'fat_loss' then 'Clean Fat-Loss Indian Diet (~1650 kcal)'
           when v_goal = 'muscle_gain' and r.rn % 2 = 0 then 'Desi Budget Muscle Gain (Veg / Student · 2450 kcal)'
           when v_goal = 'muscle_gain' then 'Non-Veg Indian Strength & Muscle (2600 kcal)'
           when v_goal = 'strength' then 'Eggetarian Body Recomposition (Lean & Strong · 2050 kcal)'
           else 'High-Protein Indian Veg Meal Plan' end
       limit 1;
      if v_tpl.id is null then
        select id, title, schedule, meta into v_tpl from gym.program_templates where organization_id = v_org and kind = 'diet' order by created_at limit 1;
      end if;
      if v_tpl.id is not null then
        insert into gym.member_programs(organization_id, branch_id, member_id, template_id, trainer_id, kind, title, schedule, meta, assigned_on, notes, active, created_at)
        values (v_org, v_branch, r.id, v_tpl.id, v_trainer, 'diet', v_tpl.title, v_tpl.schedule, v_tpl.meta, least(r.joined_on + 4, v_today),
                'Diet chart shared on WhatsApp', true, (least(r.joined_on + 4, v_today) + time '19:00') at time zone 'Asia/Kolkata');

        -- daily calorie / macro / water / steps logs (last ~75 days) for about half of plan holders
        if r.rn % 2 = 0 then
          v_tk := coalesce((v_tpl.meta ->> 'target_kcal')::int, 2000);
          v_tp := coalesce((v_tpl.meta ->> 'protein_g')::int, 120);
          v_tc := coalesce((v_tpl.meta ->> 'carbs_g')::int, 220);
          v_tf := coalesce((v_tpl.meta ->> 'fat_g')::int, 60);
          v_d := greatest(least(r.joined_on + 4, v_today), v_today - 75);
          while v_d <= v_today loop
            if random() < 0.72 then
              v_meals := '[]'::jsonb; v_sum_k := 0; v_sum_p := 0; v_sum_c := 0; v_sum_f := 0;
              for v_food in
                with menu(slot, fid, name, serving, kcal, p, c, f, grp) as (values
                  ('Early Morning','almonds-10','Soaked Almonds (10 pcs)','10 almonds (~14g)',82,3,3,7,1),
                  ('Breakfast','moong-chilla','Moong Dal / Besan Chilla (2)','2 medium chillas',240,13,32,6,2),
                  ('Breakfast','poha-bowl','Kanda / Peanut Poha','1 bowl (180g)',250,6,42,7,2),
                  ('Breakfast','oats-50','Rolled / Masala Oats (Dry)','50g dry',190,7,33,4,2),
                  ('Breakfast','egg-bhurji','Desi Egg Bhurji (2W + 3Wh)','1 plate',245,24,5,14,2),
                  ('Breakfast','idli-sambar','Steamed Idli (3) + Sambar','3 idlis + bowl',265,9,52,3,2),
                  ('Mid-Morning','apple-guava','Apple / Guava / Papaya','150g serving',80,2,19,0,3),
                  ('Mid-Morning','chaach-250','Masala Chaach / Buttermilk','1 glass',48,3,5,2,3),
                  ('Lunch','roti-wheat','Wheat Phulka Roti (No Ghee)','2 × 1 medium roti',170,6,34,1,4),
                  ('Lunch','dal-moong','Yellow Moong / Toor Dal','1 katori (150ml)',115,7,18,2,5),
                  ('Lunch','rajma-chole','Rajma / Chole / Kala Chana Curry','1 katori (160g)',175,9,27,4,5),
                  ('Lunch','rice-150','Steamed White / Jeera Rice','150g cooked',195,4,42,1,6),
                  ('Lunch','salad-kachumber','Cucumber Tomato Kachumber Salad','1 full plate',45,2,9,0,6),
                  ('Lunch','dahi-150','Homemade Curd / Dahi (Toned)','1 katori (150g)',95,6,7,5,6),
                  ('Pre-Workout','chana-40','Bhuna / Roasted Chana','40g',145,9,23,2,7),
                  ('Pre-Workout','banana-1','Banana (Medium)','1 banana',105,1,27,0,7),
                  ('Post-Workout','sprouts-100','Moong + Kala Chana Sprouts','100g bowl',120,9,19,1,8),
                  ('Post-Workout','egg-white','Boiled Egg Whites (3)','3 whites',51,11,1,0,8),
                  ('Dinner','paneer-100','Paneer (Low-Fat / Home)','100g',245,18,3,18,9),
                  ('Dinner','soya-50','Soya Chunks (Dry Weight)','50g dry',172,26,16,1,9),
                  ('Dinner','chicken-curry','Home Chicken Curry (Light Oil)','150g bowl',285,34,6,13,9),
                  ('Dinner','khichdi-bowl','Moong Dal Khichdi','1 large bowl (250g)',275,11,46,5,9),
                  ('Dinner','sabzi-green','Seasonal Green Sabzi (Palak/Bhindi/Lauki)','1 katori',95,3,12,4,10),
                  ('Dinner','roti-wheat','Wheat Phulka Roti (No Ghee)','1 medium roti',85,3,17,1,10),
                  ('Bedtime','milk-250','Toned Milk / Haldi Doodh','1 glass (250ml)',150,8,12,8,11)
                ), pick as (
                  select distinct on (grp) * from menu
                   where random() < case when grp in (1, 3, 8, 11) then 0.6 else 1 end
                   order by grp, random()
                )
                select * from pick order by grp
              loop
                v_meals := v_meals || jsonb_build_array(jsonb_build_object(
                  'id', v_food.fid || '-' || (extract(epoch from (v_d + time '08:00'))::bigint * 1000 + v_food.grp) || '-' || substr(md5(r.id::text || v_d || v_food.grp), 1, 4),
                  'slot', v_food.slot, 'food_id', v_food.fid, 'name', v_food.name, 'serving', v_food.serving,
                  'servings', 1, 'kcal', v_food.kcal, 'protein_g', v_food.p, 'carbs_g', v_food.c, 'fat_g', v_food.f));
                v_sum_k := v_sum_k + v_food.kcal; v_sum_p := v_sum_p + v_food.p;
                v_sum_c := v_sum_c + v_food.c; v_sum_f := v_sum_f + v_food.f;
              end loop;
              v_steps := 3500 + floor(random() * 9500)::int;
              insert into gym.member_nutrition_logs(organization_id, branch_id, member_id, logged_on, target_kcal, target_protein_g, target_carbs_g,
                target_fat_g, target_water_l, water_l, meals, total_kcal, total_protein_g, total_carbs_g, total_fat_g, notes, updated_at,
                target_steps, steps, walking_mins)
              values (v_org, v_branch, r.id, v_d, least(greatest(v_tk, 800), 8000), least(greatest(v_tp, 20), 500), least(v_tc, 1200), least(greatest(v_tf, 10), 300),
                coalesce((v_tpl.meta ->> 'water_l')::numeric, 3.5), round((1.5 + random() * 2.7)::numeric, 1), v_meals,
                v_sum_k, v_sum_p, v_sum_c, v_sum_f,
                case when random() < 0.12 then (array['Cheat meal at wedding','Skipped dinner, late shift','Fasting day (Navratri)','Felt great, extra walk'])[1 + floor(random() * 4)::int] end,
                (v_d + time '21:30') at time zone 'Asia/Kolkata',
                case when v_goal = 'fat_loss' then 10000 else 8000 end, v_steps, v_steps / 110)
              on conflict (organization_id, member_id, logged_on) do nothing;
            end if;
            v_d := v_d + 1;
          end loop;
        end if;
      end if;
    end if;

    -- monthly body metrics & strength PRs for ~2 of every 3 members
    if r.rn % 3 <> 0 then
      if r.gender = 'female' then
        v_w := 52 + random() * 26; v_h := 151 + random() * 16; v_bf := 24 + random() * 10;
        v_chest := 80 + random() * 14; v_waist := 70 + random() * 18; v_arms := 25 + random() * 6; v_thighs := 50 + random() * 10;
        v_bench := 15 + random() * 15; v_squat := 25 + random() * 25; v_dl := 35 + random() * 30;
      else
        v_w := 62 + random() * 30; v_h := 165 + random() * 17; v_bf := 17 + random() * 11;
        v_chest := 90 + random() * 16; v_waist := 80 + random() * 18; v_arms := 29 + random() * 7; v_thighs := 52 + random() * 10;
        v_bench := 35 + random() * 30; v_squat := 50 + random() * 45; v_dl := 70 + random() * 55;
      end if;
      v_dw := case v_goal when 'fat_loss' then -(0.6 + random() * 0.8) when 'muscle_gain' then 0.4 + random() * 0.5 else -(random() * 0.4) end;
      v_d := r.joined_on + 1;
      while v_d <= v_today loop
        insert into gym.member_metrics(organization_id, branch_id, member_id, recorded_on, weight_kg, height_cm, body_fat_pct, chest_cm, waist_cm,
                                       arms_cm, thighs_cm, bench_kg, squat_kg, deadlift_kg, notes, created_at)
        values (v_org, v_branch, r.id, v_d, round(v_w, 1), round(v_h, 1), round(v_bf, 1), round(v_chest, 1), round(v_waist, 1),
                round(v_arms, 1), round(v_thighs, 1), round(v_bench / 2.5) * 2.5, round(v_squat / 2.5) * 2.5, round(v_dl / 2.5) * 2.5,
                case when v_d = r.joined_on + 1 then 'Baseline assessment' else 'Monthly check-in' end,
                (v_d + time '18:00') at time zone 'Asia/Kolkata');
        v_w := v_w + v_dw + (random() - 0.5) * 0.4;
        v_bf := greatest(8, v_bf + case v_goal when 'fat_loss' then -(0.5 + random() * 0.7) when 'muscle_gain' then -(random() * 0.3) else -(random() * 0.3) end);
        v_waist := v_waist + case v_goal when 'fat_loss' then -(0.8 + random() * 1.2) when 'muscle_gain' then random() * 0.4 else -(random() * 0.5) end;
        v_chest := v_chest + case v_goal when 'muscle_gain' then 0.4 + random() * 0.6 else random() * 0.3 end;
        v_arms := v_arms + case v_goal when 'muscle_gain' then 0.2 + random() * 0.3 else random() * 0.15 end;
        v_bench := v_bench + 1.5 + random() * 3.5;
        v_squat := v_squat + 2.5 + random() * 5;
        v_dl := v_dl + 2.5 + random() * 6;
        v_d := v_d + 28 + floor(random() * 6)::int;
      end loop;
    end if;
  end loop;

  -- drop audit rows the triggers wrote during this stage (a dated history is rebuilt in stage 4)
  delete from gym.audit_logs where organization_id = v_org and id > v_audit_floor and created_at = now();
  raise notice 'stage 3 done';
end
$seed$;

-- ================================================================== stage 4: expenses, counters, audit history
do $seed$
declare
  c_tag constant text := 'tf-demo-6m';
  c_members constant int := 64;
  v_org uuid;
  v_branch uuid;
  v_owner uuid;
  v_staff uuid;
  v_audit_floor bigint;
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_now_ist timestamp := (now() at time zone 'Asia/Kolkata');
  v_start date := ((now() at time zone 'Asia/Kolkata')::date - interval '6 months')::date;
  v_span int;
  v_fee int;
  v_price_complete int;
  v_price_strength int;
  v_member_base int;
  v_receipt_base int;
  v_trainers uuid[];
  -- per member
  v_n int;
  v_mid uuid;
  v_gender text;
  v_first text;
  v_last text;
  v_name text;
  v_phone text;
  v_joined date;
  v_goal text;
  v_reg numeric;
  v_morning boolean;
  v_renew numeric;
  v_s date;
  v_e date;
  v_k int;
  v_months int;
  v_plan text;
  v_price int;
  v_base int;
  v_disc int;
  v_adm int;
  v_total int;
  v_msid uuid;
  v_roll numeric;
  v_p1 int;
  v_paydate date;
  v_fz_start date;
  v_fz_days int;
  v_d date;
  v_p numeric;
  v_min int;
  v_in timestamptz;
  v_out timestamptz;
  v_auto boolean;
  v_dow int;
  v_lead_src text;
  -- programs / metrics / nutrition
  r record;
  v_tpl record;
  v_level text;
  v_trainer uuid;
  v_w numeric; v_h numeric; v_bf numeric; v_chest numeric; v_waist numeric; v_arms numeric; v_thighs numeric;
  v_bench numeric; v_squat numeric; v_dl numeric; v_dw numeric;
  v_meals jsonb;
  v_food record;
  v_tk int; v_tp int; v_tc int; v_tf int;
  v_sum_k int; v_sum_p int; v_sum_c int; v_sum_f int;
  v_steps int;
  v_cnt int := 0;
  v_exp int := 0;
  v_mon date;
  v_amt int;
  -- name pools (synthetic)
  f_names text[] := array['Aditi','Bhavna','Charu','Deepika','Ekta','Garima','Himani','Isha','Jyoti','Kritika','Lata','Mansi','Neelam','Pallavi','Rashmi','Sakshi','Tanuja','Urvashi','Vandana','Yamini','Shalini','Komal','Divya','Swati','Anjali','Payal','Monika','Rekha','Shweta','Nisha'];
  m_names text[] := array['Abhishek','Bhupesh','Chetan','Dinesh','Gaurav','Harish','Ishaan','Jatin','Kunal','Lokesh','Mohit','Naveen','Pankaj','Rahul','Sandeep','Tarun','Umesh','Varun','Yash','Amit','Deepak','Hemant','Manoj','Prakash','Rajat','Saurabh','Tushar','Vivek','Akash','Nitin'];
  l_names text[] := array['Joshi','Pant','Bisht','Rawat','Negi','Kandpal','Bhatt','Tiwari','Pandey','Mehra','Chauhan','Karki','Dhami','Bora','Upadhyay','Arora','Sharma','Verma','Saxena','Gupta','Rana','Adhikari','Mehta','Singh'];
  areas text[] := array['Awas Vikas, Rudrapur','Transit Camp, Rudrapur','Adarsh Colony, Rudrapur','Kichha Road, Rudrapur','Gangapur Road, Rudrapur','Indira Colony, Rudrapur','Civil Lines, Rudrapur','Bhadaipura, Rudrapur','Rampura, Rudrapur','Shimla Pistor, Rudrapur','Fauji Colony, Rudrapur','Housing Development, Rudrapur'];
  goals text[] := array['fat_loss','fat_loss','fat_loss','muscle_gain','muscle_gain','strength','general','mobility'];
  goal_notes text[] := array['Goal: fat loss · evening walks','Goal: lose 8 kg before wedding','Goal: belly fat & stamina','Goal: lean muscle gain','Goal: bulk up · student plan','Goal: powerlifting basics','Goal: general fitness','Goal: back pain & mobility'];
  methods text[] := array['cash','upi','upi','cash','upi','cash','card','upi','cash','other'];
  sources text[] := array['website','walk_in','phone','referral','instagram','instagram','referral','walk_in'];
  slots text[] := array['morning','midday','evening','evening','flexible'];
begin
  ---------------------------------------------------------------- scope
  select id into v_org from gym.organizations where slug = 'tanya';
  if v_org is null then raise exception 'Tanya Fitness organization (slug tanya) not found'; end if;
  select id into v_branch from gym.branches where organization_id = v_org order by name, id limit 1;
  if v_branch is null then raise exception 'Tanya Fitness has no branch'; end if;
  select user_id into v_owner from gym.organization_users where organization_id = v_org and role = 'owner' order by login_id limit 1;
  select user_id into v_staff from gym.organization_users where organization_id = v_org and role = 'staff' order by login_id limit 1;
  v_staff := coalesce(v_staff, v_owner);
  select coalesce(max(id), 0) into v_audit_floor from gym.audit_logs;

  select coalesce(admission_fee, 0) into v_fee from gym.settings where organization_id = v_org;
  v_fee := coalesce(v_fee, 0);
  select monthly_price into v_price_complete from gym.plans where organization_id = v_org and id = 'complete';
  -- the older "strength" plan is only used for early history when it is still active for this club
  select monthly_price into v_price_strength from gym.plans where organization_id = v_org and id = 'strength' and active;
  if v_price_complete is null then raise exception 'Tanya Fitness plan "complete" missing'; end if;
  v_span := v_today - v_start - 1;

  perform setseed(0.7171);
  ---------------------------------------------------------------- expenses (6 months, owner ledger)
  v_mon := date_trunc('month', v_start)::date;
  while v_mon <= v_today loop
    -- recurring: skip a category if Tanya Fitness already has one that month
    if not exists (select 1 from gym.expenses where organization_id = v_org and category = 'rent' and date_trunc('month', spent_on) = v_mon) and v_mon + 2 <= v_today and v_mon + 2 >= v_start then
      v_exp := v_exp + 1;
      insert into gym.expenses(organization_id, branch_id, id, category, title, amount, spent_on, method, note, created_at)
      values (v_org, v_branch, md5(c_tag || ':expense:' || v_exp)::uuid, 'rent', 'Studio Floor Rent', 12000, v_mon + 2, 'bank', 'Monthly rent to landlord', (v_mon + 2 + time '11:00') at time zone 'Asia/Kolkata');
    end if;
    if not exists (select 1 from gym.expenses where organization_id = v_org and category = 'electricity' and date_trunc('month', spent_on) = v_mon) and v_mon + 9 <= v_today and v_mon + 9 >= v_start then
      v_exp := v_exp + 1;
      v_amt := case when extract(month from v_mon) between 5 and 9 then 3400 + floor(random() * 900)::int else 2200 + floor(random() * 700)::int end;
      insert into gym.expenses(organization_id, branch_id, id, category, title, amount, spent_on, method, note, created_at)
      values (v_org, v_branch, md5(c_tag || ':expense:' || v_exp)::uuid, 'electricity', 'Electricity & AC Bill', v_amt, v_mon + 9, 'upi',
              case when extract(month from v_mon) between 5 and 9 then 'Summer AC load' else null end, (v_mon + 9 + time '12:00') at time zone 'Asia/Kolkata');
    end if;
    if v_mon + 4 <= v_today and v_mon + 4 >= v_start then
      v_exp := v_exp + 1;
      insert into gym.expenses(organization_id, branch_id, id, category, title, amount, spent_on, method, note, created_at)
      values (v_org, v_branch, md5(c_tag || ':expense:' || v_exp)::uuid, 'salary', 'Coach Salaries', 21000, v_mon + 4, 'bank', 'Floor coaches monthly salary', (v_mon + 4 + time '10:30') at time zone 'Asia/Kolkata');
      v_exp := v_exp + 1;
      insert into gym.expenses(organization_id, branch_id, id, category, title, amount, spent_on, method, note, created_at)
      values (v_org, v_branch, md5(c_tag || ':expense:' || v_exp)::uuid, 'salary', 'Housekeeping Staff Salary', 7000, v_mon + 4, 'cash', null, (v_mon + 4 + time '10:45') at time zone 'Asia/Kolkata');
    end if;
    if v_mon + 14 <= v_today and v_mon + 14 >= v_start then
      v_exp := v_exp + 1;
      insert into gym.expenses(organization_id, branch_id, id, category, title, amount, spent_on, method, note, created_at)
      values (v_org, v_branch, md5(c_tag || ':expense:' || v_exp)::uuid, 'other', 'Water Cans & Cleaning Supplies', 900 + floor(random() * 500)::int, v_mon + 14, 'cash', null, (v_mon + 14 + time '10:00') at time zone 'Asia/Kolkata');
    end if;
    if not exists (select 1 from gym.expenses where organization_id = v_org and category = 'marketing' and date_trunc('month', spent_on) = v_mon) and v_mon + 19 <= v_today and v_mon + 19 >= v_start then
      v_exp := v_exp + 1;
      insert into gym.expenses(organization_id, branch_id, id, category, title, amount, spent_on, method, note, created_at)
      values (v_org, v_branch, md5(c_tag || ':expense:' || v_exp)::uuid, 'marketing',
              (array['Instagram Local Reels Boost','Pamphlets & Flex Banner','Google Business Ads','Referral Reward Vouchers'])[1 + floor(random() * 4)::int],
              1000 + floor(random() * 1800)::int, v_mon + 19, 'upi', null, (v_mon + 19 + time '16:00') at time zone 'Asia/Kolkata');
    end if;
    if extract(month from v_mon)::int % 2 = 1 and v_mon + 22 <= v_today and v_mon + 22 >= v_start then
      v_exp := v_exp + 1;
      insert into gym.expenses(organization_id, branch_id, id, category, title, amount, spent_on, method, note, created_at)
      values (v_org, v_branch, md5(c_tag || ':expense:' || v_exp)::uuid, 'maintenance', 'Equipment Servicing & Lubrication', 1200 + floor(random() * 1300)::int, v_mon + 22, 'cash', 'Treadmills, cables and bike', (v_mon + 22 + time '13:00') at time zone 'Asia/Kolkata');
    end if;
    if extract(month from v_mon)::int % 2 = 0 and v_mon + 17 <= v_today and v_mon + 17 >= v_start then
      v_exp := v_exp + 1;
      insert into gym.expenses(organization_id, branch_id, id, category, title, amount, spent_on, method, note, created_at)
      values (v_org, v_branch, md5(c_tag || ':expense:' || v_exp)::uuid, 'supplements', 'Whey & Supplement Counter Stock', 6000 + floor(random() * 3500)::int, v_mon + 17, 'upi', 'Restock for member counter', (v_mon + 17 + time '15:00') at time zone 'Asia/Kolkata');
    end if;
    v_mon := (v_mon + interval '1 month')::date;
  end loop;
  -- one-off equipment purchases
  for r in select * from (values
      (35, 'New 20 kg Bumper Plates (4) & Dumbbell Rack', 18500, 'bank'),
      (95, 'Cable Crossover Pulley & Wire Replacement', 4200, 'upi'),
      (140, 'Rubber Flooring Tiles (Deadlift Zone)', 9800, 'bank')) as t(d_off, title, amount, method)
  loop
    if v_start + r.d_off <= v_today then
      v_exp := v_exp + 1;
      insert into gym.expenses(organization_id, branch_id, id, category, title, amount, spent_on, method, note, created_at)
      values (v_org, v_branch, md5(c_tag || ':expense:' || v_exp)::uuid, 'equipment', r.title, r.amount, v_start + r.d_off, r.method, null,
              (v_start + r.d_off + time '14:00') at time zone 'Asia/Kolkata');
    end if;
  end loop;

  ---------------------------------------------------------------- counters (never decrease)
  update gym.number_counters nc
     set member_no = greatest(nc.member_no, (select coalesce(max(member_no), 0) from gym.members where organization_id = v_org)),
         receipt_no = greatest(nc.receipt_no, (select coalesce(max(receipt_no), 1000) from gym.payments where organization_id = v_org))
   where nc.organization_id = v_org;

  ---------------------------------------------------------------- audit history
  -- Replace trigger rows written by this transaction (all stamped "now") with a dated history.
  delete from gym.audit_logs
   where organization_id = v_org and id > v_audit_floor and created_at = now();

  insert into gym.audit_logs(organization_id, actor, action, subject, details, created_at)
  select v_org, x.actor, x.action, x.subject, x.details || jsonb_build_object('seed', c_tag), x.ts
    from (
      select v_staff actor, 'members.insert' action, m.member_no::text subject, '{}'::jsonb details, m.created_at ts
        from gym.members m where m.organization_id = v_org and m.id in (select md5(c_tag || ':member:' || g)::uuid from generate_series(1, c_members) g)
      union all
      select case when ms.discount > 0 then v_owner else v_staff end, 'memberships.insert', ms.id::text,
             jsonb_build_object('total', ms.total, 'discount', ms.discount, 'admission_fee', ms.admission_fee, 'monthly_price', ms.monthly_price), ms.created_at
        from gym.memberships ms where ms.organization_id = v_org and ms.member_id in (select md5(c_tag || ':member:' || g)::uuid from generate_series(1, c_members) g)
      union all
      select v_staff, 'payments.insert', p.receipt_no::text, jsonb_build_object('amount', p.amount), p.created_at
        from gym.payments p where p.organization_id = v_org and p.member_id in (select md5(c_tag || ':member:' || g)::uuid from generate_series(1, c_members) g)
      union all
      select v_staff, 'membership_freezes.insert', f.id::text, '{}'::jsonb, f.created_at
        from gym.membership_freezes f where f.organization_id = v_org and f.member_id in (select md5(c_tag || ':member:' || g)::uuid from generate_series(1, c_members) g)
      union all
      select v_staff, 'leads.insert', l.id::text, '{}'::jsonb, l.created_at
        from gym.leads l where l.organization_id = v_org and l.id in (select md5(c_tag || ':lead:' || g)::uuid from generate_series(1, 400) g)
      union all
      select v_owner, 'expenses.insert', e.id::text, jsonb_build_object('amount', e.amount), e.created_at
        from gym.expenses e where e.organization_id = v_org and e.id in (select md5(c_tag || ':expense:' || g)::uuid from generate_series(1, 1000) g)
      union all
      select v_owner, 'trainers.insert', t.id::text, jsonb_build_object('active', t.active), t.created_at
        from gym.trainers t where t.organization_id = v_org and t.id in (select md5(c_tag || ':trainer:' || g)::uuid from generate_series(1, 10) g)
    ) x
   order by x.ts;

  drop table if exists pg_temp.seed_pay;
  drop table if exists pg_temp.seed_att;
  raise notice 'Tanya Fitness demo seed complete (% members, window % → %)', c_members, v_start, v_today;
end
$seed$;
