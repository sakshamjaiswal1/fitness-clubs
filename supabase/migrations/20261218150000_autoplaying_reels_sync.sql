-- Autoplaying Instagram Reels metadata (postedOn, source, externalId, hidden)
-- plus private owner-only sync vault for Behold.so / Meta Graph API reel mirroring.
-- Strictly additive and backward-compatible with all existing website payloads.

-- 1. Extend club_private.valid_website to allow postedOn, source, externalId, and hidden on reel items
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
      if v_video <> '' and (v_video !~ '^(https://|/)' or v_video ~* '[<>]' or v_video ~* 'javascript:') then return false; end if;
      if v_poster <> '' and (v_poster !~ '^(https://|/)' or v_poster ~* '[<>]' or v_poster ~* 'javascript:') then return false; end if;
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

-- 2. Private per-organization Instagram sync credentials (unexposed schema; service_role only)
create table if not exists club_private.instagram_sync_configs (
  organization_id uuid primary key references gym.organizations(id) on delete cascade,
  provider text not null check (provider in ('behold', 'meta_graph')),
  feed_url text not null default '' check (feed_url = '' or (feed_url ~ '^https://' and length(feed_url) <= 500)),
  access_token text not null default '' check (length(access_token) <= 1024),
  last_synced_at timestamptz,
  last_error text not null default '' check (length(last_error) <= 500),
  synced_count int not null default 0 check (synced_count >= 0),
  updated_at timestamptz not null default now()
);

alter table club_private.instagram_sync_configs enable row level security;
revoke all on club_private.instagram_sync_configs from public, anon, authenticated;
grant all on club_private.instagram_sync_configs to service_role;

-- 3. Owner-only safe status RPC (never returns access_token or feed_url to browsers)
create or replace function club_private.get_instagram_sync_status()
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_org uuid := club_private.org();
  v_row club_private.instagram_sync_configs;
begin
  if v_org is null or not club_private.owner() then
    raise exception 'Owner required';
  end if;

  select * into v_row
    from club_private.instagram_sync_configs
   where organization_id = v_org;

  if not found then
    return jsonb_build_object(
      'connected', false,
      'provider', null,
      'last_synced_at', null,
      'last_error', '',
      'synced_count', 0
    );
  end if;

  return jsonb_build_object(
    'connected', true,
    'provider', v_row.provider,
    'last_synced_at', v_row.last_synced_at,
    'last_error', v_row.last_error,
    'synced_count', v_row.synced_count
  );
end $$;

create or replace function gym.instagram_sync_status()
returns jsonb
language sql stable security invoker set search_path = '' as $$
  select club_private.get_instagram_sync_status()
$$;

-- 4. Owner-only RPC to connect / disconnect Behold.so JSON feed or Meta Graph API token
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
begin
  if v_org is null or not club_private.owner() then
    raise exception 'Owner required';
  end if;

  if v_provider = 'none' then
    delete from club_private.instagram_sync_configs where organization_id = v_org;
    insert into gym.audit_logs(organization_id, actor, action, subject, details)
    values (v_org, auth.uid(), 'instagram_sync.disconnect', v_org::text, '{}'::jsonb);
    return club_private.get_instagram_sync_status();
  end if;

  if v_provider = 'behold' then
    if v_feed !~ '^https://feeds\.behold\.so/[A-Za-z0-9_-]{8,64}/?$' then
      raise exception 'Enter a valid Behold JSON feed URL (https://feeds.behold.so/...)';
    end if;
    insert into club_private.instagram_sync_configs(organization_id, provider, feed_url, access_token, last_error, updated_at)
    values (v_org, 'behold', v_feed, '', '', now())
    on conflict (organization_id) do update
      set provider = 'behold',
          feed_url = excluded.feed_url,
          access_token = '',
          last_error = '',
          updated_at = now();
  elsif v_provider = 'meta_graph' then
    if length(v_token) < 20 or length(v_token) > 1024 or v_token ~ '\s' then
      raise exception 'Enter a valid Instagram Graph API access token';
    end if;
    insert into club_private.instagram_sync_configs(organization_id, provider, feed_url, access_token, last_error, updated_at)
    values (v_org, 'meta_graph', '', v_token, '', now())
    on conflict (organization_id) do update
      set provider = 'meta_graph',
          feed_url = '',
          access_token = excluded.access_token,
          last_error = '',
          updated_at = now();
  else
    raise exception 'Unsupported Instagram sync provider';
  end if;

  insert into gym.audit_logs(organization_id, actor, action, subject, details)
  values (v_org, auth.uid(), 'instagram_sync.connect', v_provider, jsonb_build_object('provider', v_provider));

  return club_private.get_instagram_sync_status();
end $$;

create or replace function gym.save_instagram_sync_config(
  p_provider text,
  p_feed_url text default '',
  p_access_token text default ''
)
returns jsonb
language sql security invoker set search_path = '' as $$
  select club_private.save_instagram_sync_config($1, $2, $3)
$$;

-- 5. Service-role-only helpers (in exposed gym schema for PostgREST RPC, revoked from public/anon/authenticated)
create or replace function gym.sync_read_instagram_config(p_org_id uuid)
returns jsonb
language sql stable security definer set search_path = '' as $$
  select to_jsonb(c) from club_private.instagram_sync_configs c where c.organization_id = p_org_id
$$;

create or replace function gym.sync_record_instagram_result(
  p_org_id uuid,
  p_synced_count int,
  p_error text default ''
)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  update club_private.instagram_sync_configs
     set last_synced_at = case when coalesce(p_error, '') = '' then now() else last_synced_at end,
         synced_count = case when coalesce(p_error, '') = '' then greatest(coalesce(p_synced_count, 0), 0) else synced_count end,
         last_error = left(coalesce(p_error, ''), 500),
         updated_at = now()
   where organization_id = p_org_id;
end $$;

revoke all on function
  club_private.get_instagram_sync_status(),
  gym.instagram_sync_status(),
  club_private.save_instagram_sync_config(text, text, text),
  gym.save_instagram_sync_config(text, text, text),
  gym.sync_read_instagram_config(uuid),
  gym.sync_record_instagram_result(uuid, int, text)
from public, anon, authenticated;

grant execute on function
  club_private.get_instagram_sync_status(),
  gym.instagram_sync_status(),
  club_private.save_instagram_sync_config(text, text, text),
  gym.save_instagram_sync_config(text, text, text)
to authenticated;

grant execute on function
  gym.sync_read_instagram_config(uuid),
  gym.sync_record_instagram_result(uuid, int, text)
to service_role;

notify pgrst, 'reload schema';
