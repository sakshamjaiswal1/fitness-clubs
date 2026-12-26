-- Comprehensive Security & Reliability Hardening Migration
-- Addresses CTO Audit P0-4, P1-4, P1-5, P1-6, P1-7, P1-10, P2-2, and P2-6.
-- Strictly additive and backward-compatible with live All Fitness and Tejaswini deployments.

-- ============================================================================
-- 1. P0-4: Rate-Limit & Remove Phone Recency Oracle in gym.submit_enquiry
-- ============================================================================
create or replace function club_private.submit_enquiry(club text, payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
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

  select o.id into org_id
    from gym.organizations o
   where o.active and o.slug = trim(coalesce(club, ''));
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

  -- Serialize per-org anon enquiries to prevent concurrent flood bypasses
  perform pg_advisory_xact_lock(hashtext('enquiry:' || org_id::text));

  -- Per-org burst and daily rate caps on public website enquiries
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

  -- Silent dedupe within 10 minutes without returning id or duplicate flag (prevents phone recency oracle)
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

-- ============================================================================
-- 2. P1-4: Harden gym.freeze_membership (Expired Guard, 90d Cap, Staff 30d Cap, Idempotency)
-- ============================================================================
alter table gym.membership_freezes
  add column if not exists request_id uuid;

create unique index if not exists membership_freezes_req_idx
  on gym.membership_freezes(organization_id, request_id)
  where request_id is not null;

drop function if exists gym.freeze_membership(uuid, int, text);
drop function if exists club_private.freeze_membership(uuid, int, text);

create or replace function club_private.freeze_membership(
  p_membership_id uuid,
  p_days int,
  p_reason text default '',
  p_request_id uuid default null
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  org uuid := club_private.org();
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  ms gym.memberships;
  existing gym.membership_freezes;
  v_used_days int := 0;
  old_end date;
  new_end date;
  clean_reason text := left(trim(coalesce(p_reason, '')), 240);
begin
  if org is null then raise exception 'Access denied'; end if;
  if p_days is null or p_days < 1 or p_days > 90 then
    raise exception 'Freeze duration must be between 1 and 90 days';
  end if;

  -- Lock membership row and serialize freezes per membership
  select ms0.* into strict ms
    from gym.memberships ms0
    join gym.members m
      on m.id = ms0.member_id
     and m.organization_id = ms0.organization_id
     and not m.archived
   where ms0.id = p_membership_id
     and ms0.organization_id = org
     and ms0.branch_id = any(club_private.allowed_branches())
   for update of ms0;

  perform pg_advisory_xact_lock(hashtext('freeze:' || ms.id::text));

  -- Idempotent replay for identical request_id
  if p_request_id is not null then
    select * into existing
      from gym.membership_freezes
     where organization_id = org
       and request_id = p_request_id;
    if found then
      if existing.membership_id <> ms.id or existing.days <> p_days then
        raise exception 'Request conflict';
      end if;
      select coalesce(sum(days), 0)::int into v_used_days
        from gym.membership_freezes
       where organization_id = org
         and membership_id = ms.id;
      return jsonb_build_object(
        'membership_id', existing.membership_id,
        'old_end_date', existing.old_end_date,
        'new_end_date', existing.new_end_date,
        'days', existing.days,
        'total_frozen_days', v_used_days
      );
    end if;
  end if;

  if ms.end_date <= v_today then
    raise exception 'Cannot freeze an expired membership';
  end if;

  select coalesce(sum(days), 0)::int into v_used_days
    from gym.membership_freezes
   where organization_id = org
     and membership_id = ms.id;

  if v_used_days + p_days > 90 then
    raise exception 'Total freeze days for a membership cannot exceed 90 days (% days already used)', v_used_days;
  end if;

  if not club_private.owner() and (p_days > 30 or v_used_days + p_days > 30) then
    raise exception 'Owner approval required to freeze more than 30 days on a membership';
  end if;

  old_end := ms.end_date;
  new_end := ms.end_date + p_days;

  update gym.memberships set end_date = new_end where id = ms.id;

  insert into gym.membership_freezes(
    organization_id, branch_id, membership_id, member_id, days, old_end_date, new_end_date, reason, request_id
  )
  values (org, ms.branch_id, ms.id, ms.member_id, p_days, old_end, new_end, clean_reason, p_request_id);

  return jsonb_build_object(
    'membership_id', ms.id,
    'old_end_date', old_end,
    'new_end_date', new_end,
    'days', p_days,
    'total_frozen_days', v_used_days + p_days
  );
end $$;

create or replace function gym.freeze_membership(
  p_membership_id uuid,
  p_days int,
  p_reason text default '',
  p_request_id uuid default null
)
returns jsonb language sql security invoker set search_path = '' as $$
  select club_private.freeze_membership($1, $2, $3, $4)
$$;

revoke all on function
  club_private.freeze_membership(uuid, int, text, uuid),
  gym.freeze_membership(uuid, int, text, uuid)
from public, anon;

grant execute on function
  club_private.freeze_membership(uuid, int, text, uuid),
  gym.freeze_membership(uuid, int, text, uuid)
to authenticated;

-- ============================================================================
-- 3. P1-5: Atomic Member Program Assignment & Replacement RPC (Staff + Owner safe)
-- ============================================================================
create or replace function club_private.assign_member_program(
  p_member_id uuid,
  p_template_id uuid default null,
  p_trainer_id uuid default null,
  p_kind text default 'workout',
  p_title text default '',
  p_schedule jsonb default '[]'::jsonb,
  p_meta jsonb default '{}'::jsonb,
  p_notes text default null,
  p_replace_id uuid default null
)
returns gym.member_programs language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := club_private.org();
  v_branch uuid;
  v_kind text := trim(coalesce(p_kind, ''));
  v_title text := trim(coalesce(p_title, ''));
  v_out gym.member_programs;
begin
  if v_org is null then
    raise exception 'Access denied';
  end if;
  if v_kind not in ('workout', 'diet') then
    raise exception 'Invalid program kind';
  end if;
  if length(v_title) < 2 or length(v_title) > 100 then
    raise exception 'Program title must be 2 to 100 characters';
  end if;

  select m.branch_id into strict v_branch
    from gym.members m
   where m.id = p_member_id
     and m.organization_id = v_org
     and m.branch_id = any(club_private.allowed_branches())
     and not m.archived
   for share;

  if p_template_id is not null and not exists (
    select 1 from gym.program_templates t
     where t.id = p_template_id and t.organization_id = v_org
  ) then
    raise exception 'Invalid program template';
  end if;

  if p_trainer_id is not null and not exists (
    select 1 from gym.trainers tr
     where tr.id = p_trainer_id and tr.organization_id = v_org
  ) then
    raise exception 'Invalid trainer';
  end if;

  perform pg_advisory_xact_lock(hashtext('member_prog:' || v_org::text || ':' || p_member_id::text || ':' || v_kind));

  if p_replace_id is not null then
    delete from gym.member_programs
     where id = p_replace_id
       and organization_id = v_org
       and branch_id = v_branch
       and member_id = p_member_id
       and kind = v_kind;
  end if;

  insert into gym.member_programs(
    organization_id, branch_id, member_id, template_id, trainer_id, kind, title, schedule, meta, notes, active
  )
  values (
    v_org, v_branch, p_member_id, p_template_id, p_trainer_id, v_kind, v_title,
    coalesce(p_schedule, '[]'::jsonb), coalesce(p_meta, '{}'::jsonb), p_notes, true
  )
  returning * into v_out;

  return v_out;
end $$;

create or replace function gym.assign_member_program(
  p_member_id uuid,
  p_template_id uuid default null,
  p_trainer_id uuid default null,
  p_kind text default 'workout',
  p_title text default '',
  p_schedule jsonb default '[]'::jsonb,
  p_meta jsonb default '{}'::jsonb,
  p_notes text default null,
  p_replace_id uuid default null
)
returns gym.member_programs language sql security invoker set search_path = '' as $$
  select club_private.assign_member_program($1, $2, $3, $4, $5, $6, $7, $8, $9)
$$;

revoke all on function
  club_private.assign_member_program(uuid, uuid, uuid, text, text, jsonb, jsonb, text, uuid),
  gym.assign_member_program(uuid, uuid, uuid, text, text, jsonb, jsonb, text, uuid)
from public, anon;

grant execute on function
  club_private.assign_member_program(uuid, uuid, uuid, text, text, jsonb, jsonb, text, uuid),
  gym.assign_member_program(uuid, uuid, uuid, text, text, jsonb, jsonb, text, uuid)
to authenticated;

-- ============================================================================
-- 4. P1-7: Close program_templates UPDATE kind Quota Bypass + Advisory Locks on All 3 Quotas
-- ============================================================================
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
  if tg_op = 'UPDATE' and new.kind = old.kind and new.organization_id = old.organization_id then
    return new;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('tpl_quota:' || new.organization_id::text || ':' || new.kind));

  select count(*) into v_count
    from gym.program_templates
   where organization_id = new.organization_id
     and kind = new.kind
     and (tg_op = 'INSERT' or id <> new.id);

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

drop trigger if exists trg_program_template_quota on gym.program_templates;
create trigger trg_program_template_quota
  before insert or update of kind on gym.program_templates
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
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('trainer_quota:' || new.organization_id::text));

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
  if tg_op = 'UPDATE' and new.kind = old.kind and new.member_id = old.member_id and new.organization_id = old.organization_id then
    return new;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext('member_prog_quota:' || new.organization_id::text || ':' || new.member_id::text || ':' || new.kind)
  );

  select count(*) into v_count
    from gym.member_programs
   where organization_id = new.organization_id
     and member_id = new.member_id
     and kind = new.kind
     and (tg_op = 'INSERT' or id <> new.id);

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

drop trigger if exists trg_member_program_quota on gym.member_programs;
create trigger trg_member_program_quota
  before insert or update of kind, member_id on gym.member_programs
  for each row execute function gym.enforce_member_program_quota();

-- ============================================================================
-- 5. P1-10: Resolve Member branch_id Automatically on Multi-Branch Direct Inserts
-- ============================================================================
create or replace function club_private.resolve_member_branch()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_branch uuid;
begin
  if new.member_id is null or new.organization_id is null then
    return new;
  end if;

  select m.branch_id into v_branch
    from gym.members m
   where m.id = new.member_id
     and m.organization_id = new.organization_id;

  if v_branch is not null then
    new.branch_id := v_branch;
  end if;

  return new;
end $$;

revoke all on function club_private.resolve_member_branch() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['attendance', 'member_metrics', 'member_programs', 'member_nutrition_logs'] loop
    execute format('drop trigger if exists a_resolve_member_branch on gym.%I', t);
    execute format(
      'create trigger a_resolve_member_branch before insert on gym.%I for each row execute function club_private.resolve_member_branch()',
      t
    );
  end loop;
end $$;

-- ============================================================================
-- 6. P2-2: Reject Protocol-Relative URLs & Align videoUrl Host Validation with CSP
-- ============================================================================
create or replace function club_private.valid_website(w jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  legacy_sections text[] := array['ticker','services','why','plans','gallery','visit'];
  v2_sections     text[] := array['ticker','services','why','lab','zones','plans','gallery','visit'];
  all_sections    text[] := array['ticker','services','why','lab','zones','plans','reels','gallery','visit'];
  photos          text[] := array['campaign','hero','training','cardio','dumbbells','deadlift','squat','equipment','ownerBanner'];
  allowed_keys    text[] := array['week','layout','headline','accent','intro','photo','loginPhoto','motion','showLogo','showChat','showTrial','instagramHandle','reels','order','hidden'];
  reel_keys       text[] := array['id','title','tag','videoUrl','posterUrl','instagramUrl','postedOn','source','externalId','hidden'];
  order_valid     boolean;
  r               jsonb;
  v_video         text;
  v_poster        text;
  v_insta         text;
  v_posted        text;
begin
  if w = '{}'::jsonb then return true; end if;
  if jsonb_typeof(w) <> 'object' or w - allowed_keys <> '{}'::jsonb then return false; end if;
  if jsonb_typeof(w->'order') is distinct from 'array' or jsonb_typeof(w->'hidden') is distinct from 'array' then return false; end if;
  if w ? 'showTrial' and jsonb_typeof(w->'showTrial') <> 'boolean' then return false; end if;

  if w ? 'instagramHandle' then
    if jsonb_typeof(w->'instagramHandle') <> 'string' then return false; end if;
    if (w->>'instagramHandle') <> '' and (w->>'instagramHandle') !~ '^[A-Za-z0-9._]{1,30}$' then
      return false;
    end if;
  end if;

  if w ? 'reels' then
    if jsonb_typeof(w->'reels') <> 'array' then return false; end if;
    if jsonb_array_length(w->'reels') > 6 or octet_length((w->'reels')::text) > 12288 then
      return false;
    end if;
    for r in select value from jsonb_array_elements(w->'reels') loop
      if jsonb_typeof(r) <> 'object' or r - reel_keys <> '{}'::jsonb then return false; end if;
      if jsonb_typeof(r->'id') <> 'string' or length(trim(r->>'id')) not between 1 and 48 then return false; end if;
      if jsonb_typeof(r->'title') <> 'string' or length(r->>'title') > 80 then return false; end if;
      if r ? 'tag' and (jsonb_typeof(r->'tag') <> 'string' or length(r->>'tag') > 28) then return false; end if;
      if r ? 'videoUrl' and jsonb_typeof(r->'videoUrl') <> 'string' then return false; end if;
      if r ? 'posterUrl' and jsonb_typeof(r->'posterUrl') <> 'string' then return false; end if;
      if r ? 'instagramUrl' and jsonb_typeof(r->'instagramUrl') <> 'string' then return false; end if;
      if r ? 'postedOn' and jsonb_typeof(r->'postedOn') <> 'string' then return false; end if;
      if r ? 'source' and (jsonb_typeof(r->'source') <> 'string' or (r->>'source') not in ('manual', 'instagram')) then return false; end if;
      if r ? 'externalId' and (jsonb_typeof(r->'externalId') <> 'string' or length(r->>'externalId') > 80) then return false; end if;
      if r ? 'hidden' and jsonb_typeof(r->'hidden') <> 'boolean' then return false; end if;

      v_video  := coalesce(r->>'videoUrl', '');
      v_poster := coalesce(r->>'posterUrl', '');
      v_insta  := coalesce(r->>'instagramUrl', '');
      v_posted := coalesce(r->>'postedOn', '');

      if length(v_video) > 500 or length(v_poster) > 500 or length(v_insta) > 300 then return false; end if;
      if v_video = '' and v_insta = '' then return false; end if;
      -- Video URLs must match CSP media-src ('self' or https://*.supabase.co) and never use protocol-relative //
      if v_video <> '' and (
        v_video ~ '^//'
        or v_video !~ '^(/[^/]|https://[a-z0-9-]+\.supabase\.co/)'
        or v_video ~* '[<>\s]'
        or v_video ~* 'javascript:'
      ) then return false; end if;
      -- Poster URLs allow same-origin relative paths (never //) or HTTPS URLs
      if v_poster <> '' and (
        v_poster ~ '^//'
        or v_poster !~ '^(/[^/]|https://[^/\s]+/)'
        or v_poster ~* '[<>\s]'
        or v_poster ~* 'javascript:'
      ) then return false; end if;
      if v_insta <> '' and v_insta !~ '^https://(www\.)?instagram\.com/(reel|reels|p)/[A-Za-z0-9_-]{5,40}/?(\?.*)?$' then
        return false;
      end if;
      if v_posted <> '' and v_posted !~ '^\d{4}-\d{2}-\d{2}$' then return false; end if;
    end loop;
  end if;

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
    jsonb_array_length(w->'order') = cardinality(v2_sections)
    and w->'order' @> to_jsonb(v2_sections)
    and w->'order' <@ to_jsonb(v2_sections)
  ) or (
    jsonb_array_length(w->'order') = cardinality(all_sections)
    and w->'order' @> to_jsonb(all_sections)
    and w->'order' <@ to_jsonb(all_sections)
  );

  return coalesce(
    (w->>'layout') in ('arena','studio')
    and (w->>'photo') = any(photos)
    and (w->>'loginPhoto') = any(photos)
    and jsonb_typeof(w->'headline') = 'string' and length(trim(w->>'headline')) between 1 and 32
    and jsonb_typeof(w->'accent') = 'string' and length(trim(w->>'accent')) between 1 and 32
    and jsonb_typeof(w->'intro') = 'string' and length(w->>'intro') <= 180
    and jsonb_typeof(w->'motion') = 'boolean'
    and jsonb_typeof(w->'showChat') = 'boolean'
    and jsonb_typeof(w->'showLogo') = 'boolean'
    and order_valid
    and w->'hidden' <@ to_jsonb(all_sections)
    and jsonb_array_length(w->'hidden') <= cardinality(all_sections),
    false
  );
end $$;

-- ============================================================================
-- 7. P2-6: Null-safe gym.directory + Supabase Vault & Cooldown for Instagram Sync
-- ============================================================================
create or replace function gym.directory(needle text default '', category text default 'all', page_no int default 0)
returns jsonb language sql stable security invoker set search_path = '' as $$
  with params as (
    select
      trim(coalesce(needle, '')) as q,
      coalesce(nullif(trim(category), ''), 'all') as cat
  ),
  members as materialized (
    select m.*, case when archived then 'archived' else status end as bucket
      from gym.member_overview m
  ),
  matching as (
    select m.*
      from members m, params p
     where (
       case p.cat
         when 'all' then not m.archived
         when 'dues' then not m.archived and m.outstanding > 0
         else m.bucket = p.cat
       end
     )
       and (
         p.q = ''
         or strpos(lower(m.full_name), lower(p.q)) > 0
         or strpos(m.phone, p.q) > 0
         or strpos(
           lower((select prefix from gym.organizations) || '-' || lpad(m.member_no::text, greatest(4, length(m.member_no::text)), '0')),
           lower(p.q)
         ) > 0
       )
  ),
  page as (
    select * from matching order by full_name, id limit 50 offset greatest(0, coalesce(page_no, 0)) * 50
  )
  select jsonb_build_object(
    'rows', coalesce((select jsonb_agg(page order by full_name, id) from page), '[]'::jsonb),
    'total', (select count(*) from matching),
    'counts', (
      select jsonb_build_object(
        'all', count(*) filter (where not archived),
        'dues', count(*) filter (where not archived and outstanding > 0),
        'archived', count(*) filter (where archived),
        'active', count(*) filter (where bucket = 'active'),
        'expiring', count(*) filter (where bucket = 'expiring'),
        'expired', count(*) filter (where bucket = 'expired'),
        'new', count(*) filter (where bucket = 'new')
      )
      from members
    )
  )
$$;

alter table club_private.instagram_sync_configs
  add column if not exists vault_secret_id uuid,
  add column if not exists last_attempt_at timestamptz;

-- Migrate any existing plaintext access_token rows into Supabase Vault when available
do $$
declare
  r record;
  v_secret_id uuid;
begin
  if to_regclass('vault.secrets') is not null then
    for r in
      select organization_id, access_token
        from club_private.instagram_sync_configs
       where access_token <> '' and vault_secret_id is null
    loop
      execute 'select vault.create_secret($1, $2, $3)'
        into v_secret_id
        using r.access_token, 'ig_sync_' || r.organization_id::text, 'Instagram Graph API sync token';
      update club_private.instagram_sync_configs
         set vault_secret_id = v_secret_id,
             access_token = ''
       where organization_id = r.organization_id;
    end loop;
  end if;
end $$;

create or replace function club_private.save_instagram_sync_config(
  p_provider text,
  p_feed_url text default '',
  p_access_token text default ''
)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := club_private.org();
  v_provider text := lower(trim(coalesce(p_provider, '')));
  v_feed text := trim(coalesce(p_feed_url, ''));
  v_token text := trim(coalesce(p_access_token, ''));
  v_old_secret_id uuid;
  v_new_secret_id uuid;
  v_has_vault boolean := to_regclass('vault.secrets') is not null;
begin
  if v_org is null or not club_private.owner() then
    raise exception 'Owner required';
  end if;

  select vault_secret_id into v_old_secret_id
    from club_private.instagram_sync_configs
   where organization_id = v_org;

  if v_provider = 'none' then
    delete from club_private.instagram_sync_configs where organization_id = v_org;
    if v_has_vault and v_old_secret_id is not null then
      execute 'delete from vault.secrets where id = $1' using v_old_secret_id;
    end if;
    insert into gym.audit_logs(organization_id, actor, action, subject, details)
    values (v_org, auth.uid(), 'instagram_sync.disconnect', v_org::text, '{}'::jsonb);
    return club_private.get_instagram_sync_status();
  end if;

  if v_provider = 'behold' then
    if v_feed !~ '^https://feeds\.behold\.so/[A-Za-z0-9_-]{8,64}/?$' then
      raise exception 'Enter a valid Behold JSON feed URL (https://feeds.behold.so/...)';
    end if;
    if v_has_vault and v_old_secret_id is not null then
      execute 'delete from vault.secrets where id = $1' using v_old_secret_id;
    end if;
    insert into club_private.instagram_sync_configs(
      organization_id, provider, feed_url, access_token, vault_secret_id, last_error, updated_at
    )
    values (v_org, 'behold', v_feed, '', null, '', now())
    on conflict (organization_id) do update
      set provider = 'behold',
          feed_url = excluded.feed_url,
          access_token = '',
          vault_secret_id = null,
          last_error = '',
          updated_at = now();
  elsif v_provider = 'meta_graph' then
    if length(v_token) < 20 or length(v_token) > 1024 or v_token ~ '\s' then
      raise exception 'Enter a valid Instagram Graph API access token';
    end if;
    if v_has_vault then
      if v_old_secret_id is not null then
        execute 'select vault.update_secret($1, $2)' using v_old_secret_id, v_token;
        v_new_secret_id := v_old_secret_id;
      else
        execute 'select vault.create_secret($1, $2, $3)'
          into v_new_secret_id
          using v_token, 'ig_sync_' || v_org::text, 'Instagram Graph API sync token';
      end if;
      insert into club_private.instagram_sync_configs(
        organization_id, provider, feed_url, access_token, vault_secret_id, last_error, updated_at
      )
      values (v_org, 'meta_graph', '', '', v_new_secret_id, '', now())
      on conflict (organization_id) do update
        set provider = 'meta_graph',
            feed_url = '',
            access_token = '',
            vault_secret_id = excluded.vault_secret_id,
            last_error = '',
            updated_at = now();
    else
      insert into club_private.instagram_sync_configs(
        organization_id, provider, feed_url, access_token, vault_secret_id, last_error, updated_at
      )
      values (v_org, 'meta_graph', '', v_token, null, '', now())
      on conflict (organization_id) do update
        set provider = 'meta_graph',
            feed_url = '',
            access_token = excluded.access_token,
            vault_secret_id = null,
            last_error = '',
            updated_at = now();
    end if;
  else
    raise exception 'Unsupported Instagram sync provider';
  end if;

  insert into gym.audit_logs(organization_id, actor, action, subject, details)
  values (v_org, auth.uid(), 'instagram_sync.connect', v_provider, jsonb_build_object('provider', v_provider));

  return club_private.get_instagram_sync_status();
end $$;

create or replace function gym.sync_read_instagram_config(p_org_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_row club_private.instagram_sync_configs;
  v_token text := '';
begin
  select * into v_row
    from club_private.instagram_sync_configs
   where organization_id = p_org_id;
  if not found then
    return null;
  end if;

  if v_row.vault_secret_id is not null and to_regclass('vault.decrypted_secrets') is not null then
    execute 'select decrypted_secret from vault.decrypted_secrets where id = $1'
      into v_token
      using v_row.vault_secret_id;
  else
    v_token := v_row.access_token;
  end if;

  return jsonb_build_object(
    'organization_id', v_row.organization_id,
    'provider', v_row.provider,
    'feed_url', v_row.feed_url,
    'access_token', coalesce(v_token, ''),
    'last_synced_at', v_row.last_synced_at,
    'last_attempt_at', v_row.last_attempt_at,
    'last_error', v_row.last_error,
    'synced_count', v_row.synced_count,
    'updated_at', v_row.updated_at
  );
end $$;

create or replace function gym.sync_claim_instagram_run(
  p_org_id uuid,
  p_cooldown_seconds int default 60
)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_row club_private.instagram_sync_configs;
  v_cooldown int := greatest(1, least(coalesce(p_cooldown_seconds, 60), 600));
  v_elapsed numeric;
  v_retry int;
  v_cfg jsonb;
begin
  select * into v_row
    from club_private.instagram_sync_configs
   where organization_id = p_org_id
   for update;

  if not found then
    return jsonb_build_object('connected', false, 'allowed', false);
  end if;

  if v_row.last_attempt_at is not null then
    v_elapsed := extract(epoch from (now() - v_row.last_attempt_at));
    if v_elapsed < v_cooldown then
      v_retry := greatest(1, ceil(v_cooldown - v_elapsed)::int);
      return jsonb_build_object('connected', true, 'allowed', false, 'retry_after', v_retry);
    end if;
  end if;

  update club_private.instagram_sync_configs
     set last_attempt_at = now()
   where organization_id = p_org_id;

  v_cfg := gym.sync_read_instagram_config(p_org_id);
  return jsonb_build_object('connected', true, 'allowed', true, 'config', v_cfg);
end $$;

create or replace function gym.sync_record_instagram_result(
  p_org_id uuid,
  p_synced_count int,
  p_error text default ''
)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_err text := coalesce(p_error, '');
begin
  -- Defensive scrubbing so tokens or raw URLs can never be persisted in last_error
  v_err := regexp_replace(v_err, 'access_token=[^&\s"''<>]+', 'access_token=[redacted]', 'gi');
  v_err := regexp_replace(v_err, 'Bearer\s+[A-Za-z0-9._~+/=-]+', 'Bearer [redacted]', 'gi');
  v_err := regexp_replace(v_err, 'https?://[^\s"''<>]+', '[redacted-url]', 'gi');

  update club_private.instagram_sync_configs
     set last_synced_at = case when v_err = '' then now() else last_synced_at end,
         synced_count = case when v_err = '' then greatest(coalesce(p_synced_count, 0), 0) else synced_count end,
         last_error = left(trim(v_err), 240),
         updated_at = now()
   where organization_id = p_org_id;
end $$;

revoke all on function
  gym.sync_read_instagram_config(uuid),
  gym.sync_claim_instagram_run(uuid, int),
  gym.sync_record_instagram_result(uuid, int, text)
from public, anon, authenticated;

grant execute on function
  gym.sync_read_instagram_config(uuid),
  gym.sync_claim_instagram_run(uuid, int),
  gym.sync_record_instagram_result(uuid, int, text)
to service_role;

notify pgrst, 'reload schema';
