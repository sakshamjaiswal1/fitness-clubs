-- Only explicitly public presentation data belongs in this column.
create function club_private.valid_website(w jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
declare
 sections text[]:=array['ticker','services','why','plans','gallery','visit'];
 photos text[]:=array['campaign','hero','training','cardio','dumbbells','deadlift','squat','equipment'];
begin
 if w='{}'::jsonb then return true; end if;
 if jsonb_typeof(w)<>'object' or w-array['week','layout','headline','accent','intro','photo','loginPhoto','motion','showLogo','showChat','order','hidden']<>'{}'::jsonb then return false; end if;
 if jsonb_typeof(w->'order') is distinct from 'array' or jsonb_typeof(w->'hidden') is distinct from 'array' then return false; end if;
 if w?'week' then
  if jsonb_typeof(w->'week')<>'array' or jsonb_array_length(w->'week') not in (0,7) then return false; end if;
  if exists(select from jsonb_array_elements(w->'week') slot where jsonb_typeof(slot)<>'string') then return false; end if;
  if exists(select from jsonb_array_elements_text(w->'week') t where t<>'' and
   (t!~'^([01][0-9]|2[0-3]):[0-5][0-9]-([01][0-9]|2[0-3]):[0-5][0-9]$' or left(t,5)>=right(t,5))) then return false; end if;
 end if;
 return coalesce(
  (w->>'layout') in ('arena','studio')
  and (w->>'photo')=any(photos) and (w->>'loginPhoto')=any(photos)
  and jsonb_typeof(w->'headline')='string' and length(trim(w->>'headline')) between 1 and 32
  and jsonb_typeof(w->'accent')='string' and length(trim(w->>'accent')) between 1 and 32
  and jsonb_typeof(w->'intro')='string' and length(w->>'intro')<=180
  and jsonb_typeof(w->'motion')='boolean' and jsonb_typeof(w->'showChat')='boolean' and jsonb_typeof(w->'showLogo')='boolean'
  and jsonb_array_length(w->'order')=cardinality(sections)
  and w->'order' @> to_jsonb(sections) and w->'hidden' <@ to_jsonb(sections)
  and jsonb_array_length(w->'hidden')<=cardinality(sections),false);
end $$;
revoke all on function club_private.valid_website(jsonb) from public,anon;
grant execute on function club_private.valid_website(jsonb) to authenticated,service_role;
alter table gym.settings add column website jsonb not null default '{}' check (club_private.valid_website(website));
grant update(website) on gym.settings to authenticated;
create or replace function club_private.catalog(club text) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('name',s.gym_name,'phone',s.phone,'address',s.address,'website',s.website,'plans',
 coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'tag',p.tag,'monthly',p.monthly_price) order by sort)
 from gym.plans p where p.organization_id=o.id and p.active),'[]'::jsonb))
 from gym.organizations o join gym.settings s on s.organization_id=o.id where o.active and o.slug=club
$$;
notify pgrst,'reload schema';
