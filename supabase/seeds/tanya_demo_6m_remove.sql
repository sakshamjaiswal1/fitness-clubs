-- Removes ONLY rows created by supabase/seeds/tanya_demo_6m.sql from the Tanya Fitness organization.
-- All Fitness and pre-existing Tanya Fitness rows are untouched. Counters are left as-is (never reused).
do $remove$
declare
  c_tag constant text := 'tf-demo-6m';
  v_org uuid;
  v_audit_floor bigint;
begin
  select id into v_org from gym.organizations where slug = 'tanya';
  if v_org is null then raise exception 'Tanya Fitness organization not found'; end if;
  select coalesce(max(id), 0) into v_audit_floor from gym.audit_logs;

  delete from gym.leads where organization_id = v_org
    and id in (select md5(c_tag || ':lead:' || g)::uuid from generate_series(1, 400) g);
  -- memberships, payments, attendance, metrics, programs, nutrition logs and freezes cascade from members
  delete from gym.members where organization_id = v_org
    and id in (select md5(c_tag || ':member:' || g)::uuid from generate_series(1, 400) g);
  delete from gym.expenses where organization_id = v_org
    and id in (select md5(c_tag || ':expense:' || g)::uuid from generate_series(1, 1000) g);
  delete from gym.trainers where organization_id = v_org
    and id in (select md5(c_tag || ':trainer:' || g)::uuid from generate_series(1, 10) g);
  delete from gym.audit_logs where organization_id = v_org
    and (details ->> 'seed' = c_tag or (id > v_audit_floor and created_at = now()));
end
$remove$;
