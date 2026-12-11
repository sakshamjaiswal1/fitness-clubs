-- Demo data for the gym schema only. Safe to re-run: it wipes gym data first.
truncate gym.attendance, gym.payments, gym.memberships, gym.members restart identity cascade;
alter table gym.payments alter column receipt_no restart with 1001;

do $$
declare
  male_first text[] := array['Aarav','Vihaan','Rohit','Amit','Saurabh','Deepak','Manish','Rahul','Karan','Arjun','Vikas','Sandeep','Gaurav','Nitin','Pankaj','Harish','Mohit','Ankit','Yash','Ravi','Suresh','Ajay','Lokesh','Himanshu','Kunal','Tarun','Abhishek','Gurpreet','Jaswinder','Mayank','Shubham','Naveen','Prakash','Dheeraj','Akash','Bhupesh','Rajat','Varun','Hardeep','Imran'];
  female_first text[] := array['Priya','Neha','Pooja','Anjali','Kavita','Sneha','Ritu','Simran','Komal','Megha','Nisha','Shalini','Divya','Harpreet','Swati','Aarti','Preeti','Rekha','Jyoti','Tanvi'];
  last_names text[] := array['Sharma','Verma','Singh','Bisht','Negi','Rawat','Joshi','Pant','Bhatt','Chauhan','Gill','Sandhu','Kumar','Yadav','Arora','Mehra','Saini','Rana','Thakur','Pandey','Tiwari','Kapoor','Malhotra','Dhillon','Khan'];
  places text[] := array['Shaktifarm','Sitarganj','Rudrapur','Kichha','Nanakmatta','Gadarpur','Khatima','Bazpur'];
  today date := (now() at time zone 'Asia/Kolkata')::date;
  i int; g text; fname text; mid uuid; msid uuid; joined date;
  cur_start date; m_months int; plan text; price int; disc int; adm int; tot int;
  first boolean; r float; paid_amt int; pay_date date; d date; stop_after date;
  t_in timestamptz; dur int; visit_p float;
begin
  perform setseed(0.42);
  for i in 1..124 loop
    if random() < 0.27 then
      g := 'female'; fname := female_first[1 + floor(random() * array_length(female_first, 1))::int];
    else
      g := 'male'; fname := male_first[1 + floor(random() * array_length(male_first, 1))::int];
    end if;
    -- joined between 14 months ago and today (more recent joins more likely)
    joined := today - (floor(power(random(), 1.4) * 420))::int;

    insert into gym.members (full_name, phone, gender, dob, address, joined_on, created_at)
    values (
      fname || ' ' || last_names[1 + floor(random() * array_length(last_names, 1))::int],
      (array['98','97','96','93','88','70','79','63'])[1 + floor(random() * 8)::int] || lpad((floor(random() * 100000000))::text, 8, '0'),
      g,
      today - (17 * 365 + floor(random() * 25 * 365))::int,
      places[1 + floor(random() * array_length(places, 1))::int],
      joined,
      joined::timestamptz
    ) returning id into mid;

    -- some members drop off at some point
    stop_after := case when random() < 0.24 then joined + (30 + floor(random() * 300))::int else today + 1 end;

    cur_start := joined;
    first := true;
    while cur_start <= today and cur_start <= stop_after loop
      r := random();
      m_months := case when r < 0.55 then 1 when r < 0.85 then 3 else 6 end;
      plan := case when random() < 0.58 then 'complete' else 'strength' end;
      price := case when plan = 'complete' then 800 else 500 end;
      disc := case when m_months = 6 and random() < 0.6 then 300
                   when m_months = 3 and random() < 0.3 then 100
                   when random() < 0.05 then 50 else 0 end;
      adm := case when first then 500 else 0 end;

      insert into gym.memberships (member_id, plan_id, months, start_date, end_date, due_date,
                                   monthly_price, base_amount, discount, admission_fee, created_at)
      values (mid, plan, m_months, cur_start, (cur_start + make_interval(months => m_months))::date,
              cur_start + 3, price, price * m_months, disc, adm, cur_start::timestamptz)
      returning id, total into msid, tot;

      -- payments: older ones fully paid; recent ones mixed
      r := random();
      if cur_start < today - 45 or r < 0.62 then
        if random() < 0.18 then
          paid_amt := (tot * 0.5)::int;
          insert into gym.payments (membership_id, member_id, amount, paid_on, method)
          values (msid, mid, paid_amt, cur_start, case when random() < 0.55 then 'upi' else 'cash' end);
          pay_date := least(cur_start + (5 + floor(random() * 20))::int, today);
          insert into gym.payments (membership_id, member_id, amount, paid_on, method)
          values (msid, mid, tot - paid_amt, pay_date, case when random() < 0.55 then 'upi' else 'cash' end);
        else
          insert into gym.payments (membership_id, member_id, amount, paid_on, method)
          values (msid, mid, tot, least(cur_start + floor(random() * 3)::int, today),
                  case when random() < 0.55 then 'upi' else 'cash' end);
        end if;
      elsif r < 0.80 then
        -- partial, balance still owed
        insert into gym.payments (membership_id, member_id, amount, paid_on, method, note)
        values (msid, mid, (round(tot * (0.3 + random() * 0.4) / 50) * 50)::int, cur_start,
                case when random() < 0.5 then 'upi' else 'cash' end, 'Part payment');
      end if; -- else: nothing paid yet

      first := false;
      cur_start := (cur_start + make_interval(months => m_months))::date;
      -- small chance of a gap before renewal
      if random() < 0.12 then cur_start := cur_start + (5 + floor(random() * 25))::int; end if;
    end loop;

    -- attendance for the last 90 days while a membership was valid
    visit_p := 0.35 + random() * 0.45;
    for d in select generate_series(greatest(joined, today - 90), today, interval '1 day')::date loop
      continue when not exists (
        select 1 from gym.memberships x where x.member_id = mid and d >= x.start_date and d < x.end_date);
      continue when extract(dow from d) = 0 and random() < 0.7;
      continue when random() > visit_p;
      if random() < 0.5 then
        t_in := (d + time '05:30' + make_interval(mins => floor(random() * 210)::int)) at time zone 'Asia/Kolkata';
      else
        t_in := (d + time '17:00' + make_interval(mins => floor(random() * 240)::int)) at time zone 'Asia/Kolkata';
      end if;
      dur := 45 + floor(random() * 60)::int;
      continue when t_in > now();
      insert into gym.attendance (member_id, check_in, check_out)
      values (mid, t_in, case when d = today and t_in + make_interval(mins => dur) > now() then null
                              else t_in + make_interval(mins => dur) end);
    end loop;
  end loop;
end $$;
