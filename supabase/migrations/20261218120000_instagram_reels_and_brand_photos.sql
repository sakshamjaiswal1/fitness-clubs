-- White-labeled Instagram handle (in club Settings), optional reorderable Reels section
-- (stored inside settings.website with strict JSON validation), per-client owner banner photo slot,
-- and tenant-scoped public storage bucket for HD MP4 reel uploads.
-- Strictly additive and backward-compatible with currently deployed 6-section and 8-section builds.

-- 1. Club Instagram username on gym.settings (owner-editable from Settings or Website)
alter table gym.settings
  add column if not exists instagram_handle text not null default '';

do $$
begin
  if not exists (
    select 1
      from pg_constraint
     where conname = 'settings_instagram_handle_format'
       and conrelid = 'gym.settings'::regclass
  ) then
    alter table gym.settings
      add constraint settings_instagram_handle_format
      check (instagram_handle = '' or instagram_handle ~ '^[A-Za-z0-9._]{1,30}$');
  end if;
end $$;

grant update(instagram_handle) on gym.settings to authenticated;

-- 2. Expose instagram_handle in the public gym.catalog RPC
create or replace function club_private.catalog(club text)
returns jsonb
language sql stable security definer set search_path = '' as $$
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
  where o.active and o.slug = club
$$;

-- 3. Backward-compatible website JSON validator:
--    - Accepts 6-section (legacy), 8-section (current), and 9-section (+ 'reels') order arrays
--    - Allows optional 'ownerBanner' photo slot (used only by clients that declare it)
--    - Allows optional bounded 'reels' array (max 6 items, <= 8 KB) and optional 'instagramHandle'
create or replace function club_private.valid_website(w jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  legacy_sections text[] := array['ticker','services','why','plans','gallery','visit'];
  v2_sections     text[] := array['ticker','services','why','lab','zones','plans','gallery','visit'];
  all_sections    text[] := array['ticker','services','why','lab','zones','plans','reels','gallery','visit'];
  photos          text[] := array['campaign','hero','training','cardio','dumbbells','deadlift','squat','equipment','ownerBanner'];
  allowed_keys    text[] := array['week','layout','headline','accent','intro','photo','loginPhoto','motion','showLogo','showChat','showTrial','instagramHandle','reels','order','hidden'];
  reel_keys       text[] := array['id','title','tag','videoUrl','posterUrl','instagramUrl'];
  order_valid     boolean;
  r               jsonb;
  v_video         text;
  v_poster        text;
  v_insta         text;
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
    if jsonb_array_length(w->'reels') > 6 or octet_length((w->'reels')::text) > 8192 then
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

      v_video  := coalesce(r->>'videoUrl', '');
      v_poster := coalesce(r->>'posterUrl', '');
      v_insta  := coalesce(r->>'instagramUrl', '');

      if length(v_video) > 500 or length(v_poster) > 500 or length(v_insta) > 300 then return false; end if;
      if v_video = '' and v_insta = '' then return false; end if;
      if v_video <> '' and (v_video !~ '^(https://|/)' or v_video ~* '[<>]' or v_video ~* 'javascript:') then return false; end if;
      if v_poster <> '' and (v_poster !~ '^(https://|/)' or v_poster ~* '[<>]' or v_poster ~* 'javascript:') then return false; end if;
      if v_insta <> '' and v_insta !~ '^https://(www\.)?instagram\.com/(reel|reels|p)/[A-Za-z0-9_-]{5,40}/?(\?.*)?$' then
        return false;
      end if;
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

-- 4. Public read / owner-scoped write Supabase Storage bucket for HD Reel clips & posters
--    Guarded so local PGlite test runs (which do not load Supabase's storage schema) still pass cleanly.
do $$
begin
  if to_regclass('storage.buckets') is not null and to_regclass('storage.objects') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values (
      'club-media',
      'club-media',
      true,
      26214400,
      array['video/mp4', 'video/webm', 'video/quicktime', 'image/jpeg', 'image/png', 'image/webp']
    )
    on conflict (id) do update
      set public = excluded.public,
          file_size_limit = excluded.file_size_limit,
          allowed_mime_types = excluded.allowed_mime_types;

    execute 'drop policy if exists club_media_public_read on storage.objects';
    execute $p$
      create policy club_media_public_read on storage.objects
        for select to public
        using (bucket_id = 'club-media')
    $p$;

    execute 'drop policy if exists club_media_owner_insert on storage.objects';
    execute $p$
      create policy club_media_owner_insert on storage.objects
        for insert to authenticated
        with check (
          bucket_id = 'club-media'
          and (select club_private.owner())
          and (storage.foldername(name))[1] = (select club_private.org())::text
        )
    $p$;

    execute 'drop policy if exists club_media_owner_update on storage.objects';
    execute $p$
      create policy club_media_owner_update on storage.objects
        for update to authenticated
        using (
          bucket_id = 'club-media'
          and (select club_private.owner())
          and (storage.foldername(name))[1] = (select club_private.org())::text
        )
        with check (
          bucket_id = 'club-media'
          and (select club_private.owner())
          and (storage.foldername(name))[1] = (select club_private.org())::text
        )
    $p$;

    execute 'drop policy if exists club_media_owner_delete on storage.objects';
    execute $p$
      create policy club_media_owner_delete on storage.objects
        for delete to authenticated
        using (
          bucket_id = 'club-media'
          and (select club_private.owner())
          and (storage.foldername(name))[1] = (select club_private.org())::text
        )
    $p$;
  end if;
end $$;

notify pgrst, 'reload schema';
