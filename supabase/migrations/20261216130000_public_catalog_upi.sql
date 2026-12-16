-- Expose club UPI ID in the public gym.catalog RPC so /pay-upi can lock payee verification
-- to the club's official settings row (blocking URL-tampered UPI IDs).

create or replace function club_private.catalog(club text)
returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', s.gym_name,
    'phone', s.phone,
    'address', s.address,
    'upi_id', s.upi_id,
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

notify pgrst, 'reload schema';
