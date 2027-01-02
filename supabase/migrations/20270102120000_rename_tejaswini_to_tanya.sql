-- Rename second tenant from Tejaswini Fitness (slug: tejaswini) to Tanya Fitness (slug: tanya).
-- Member prefix (TF), TF monogram logo, and custom domain (tejaswinifitness.shiftold.in) stay unchanged.
-- Strictly scoped to the tejaswini/tanya tenant — All Fitness is untouched.

do $$
declare
  v_org uuid;
begin
  select id into v_org from gym.organizations where slug = 'tejaswini';
  if v_org is not null and not exists (select 1 from gym.organizations where slug = 'tanya') then
    update gym.organizations
       set slug = 'tanya',
           name = 'Tanya Fitness'
     where id = v_org;

    update gym.settings
       set gym_name = 'Tanya Fitness',
           updated_at = now()
     where organization_id = v_org
       and gym_name in ('', 'Tejaswini Fitness');
  end if;
end $$;

-- Backward-compatible slug alias in public catalog so any cached pre-cutover bundle keeps loading cleanly.
create or replace function club_private.catalog(club text)
returns jsonb
language sql stable security definer set search_path = '' as $$
  with resolved as (
    select case
      when trim(coalesce(club, '')) = 'tejaswini'
        and not exists (select 1 from gym.organizations where slug = 'tejaswini')
      then 'tanya'
      else trim(coalesce(club, ''))
    end as slug
  )
  select jsonb_build_object(
    'name', s.gym_name,
    'phone', s.phone,
    'address', s.address,
    'upi_id', s.upi_id,
    'instagram_handle', s.instagram_handle,
    'website', s.website,
    'plans', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object('id', p.id, 'name', p.name, 'tag', p.tag, 'monthly', p.monthly_price)
          order by p.sort
        )
        from gym.plans p
        where p.organization_id = o.id and p.active
      ),
      '[]'::jsonb
    )
  )
  from gym.organizations o
  join gym.settings s on s.organization_id = o.id
  join resolved r on r.slug = o.slug
  where o.active
$$;

-- Backward-compatible slug alias in public submit_enquiry as well.
create or replace function club_private.submit_enquiry(club text, payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_slug text := trim(coalesce(club, ''));
  org_id uuid;
  main_branch uuid;
  v_name text;
  v_phone text;
  v_goal text;
  v_slot text;
  v_plan text;
  v_notes text;
  v_recent_hour int;
  v_recent_day int;
  existing_id uuid;
begin
  if payload is null or jsonb_typeof(payload) <> 'object' then
    raise exception 'Invalid enquiry payload';
  end if;

  -- Silent honeypot discard (indistinguishable response from accepted submission)
  if length(trim(coalesce(payload->>'website_hp', ''))) > 0 then
    return jsonb_build_object('ok', true);
  end if;

  if v_slug = 'tejaswini' and not exists (select 1 from gym.organizations where slug = 'tejaswini') then
    v_slug := 'tanya';
  end if;

  select o.id into org_id
    from gym.organizations o
   where o.active and o.slug = v_slug;
  if org_id is null then
    raise exception 'Unknown club';
  end if;

  select b.id into main_branch
    from gym.branches b
   where b.organization_id = org_id
   order by b.name, b.id
   limit 1;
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

  perform pg_advisory_xact_lock(hashtext('enquiry:' || org_id::text));

  select count(*)::int into v_recent_hour
    from gym.leads
   where organization_id = org_id
     and source = 'website'
     and created_at >= now() - interval '1 hour';
  if v_recent_hour >= 30 then
    raise exception 'Too many trial requests right now. Please try again shortly.' using errcode = 'P0001';
  end if;

  select count(*)::int into v_recent_day
    from gym.leads
   where organization_id = org_id
     and source = 'website'
     and created_at >= now() - interval '24 hours';
  if v_recent_day >= 120 then
    raise exception 'Daily trial enquiry limit reached. Please contact the club directly.' using errcode = 'P0001';
  end if;

  select id into existing_id
    from gym.leads
   where organization_id = org_id
     and phone = v_phone
     and created_at >= now() - interval '10 minutes'
   order by created_at desc
   limit 1;
  if existing_id is not null then
    return jsonb_build_object('ok', true);
  end if;

  insert into gym.leads(organization_id, branch_id, full_name, phone, goal, preferred_slot, interested_plan, source, status, notes)
  values (org_id, main_branch, v_name, v_phone, v_goal, v_slot, v_plan, 'website', 'new', v_notes);

  return jsonb_build_object('ok', true);
end $$;

notify pgrst, 'reload schema';
