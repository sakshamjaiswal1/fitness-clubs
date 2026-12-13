create function gym.initial_import(payload jsonb) returns void language plpgsql security invoker set search_path='' as $$
declare
 af uuid:=(select id from gym.organizations where slug='all-fitness');
 tf uuid:=(select id from gym.organizations where slug='tejaswini');
 main uuid:=(select id from gym.branches where organization_id=af);
begin
 lock table gym.plans, gym.members in share row exclusive mode;
 if exists(select from gym.plans) or exists(select from gym.members)
 or jsonb_array_length(payload->'settings')<>1 or jsonb_array_length(payload->'plans')<1
 then raise exception 'Destination or source mismatch'; end if;
 update gym.settings g set gym_name=s.gym_name,phone=s.phone,address=s.address,admission_fee=s.admission_fee,
 close_time=s.close_time,upi_id=coalesce(s.upi_id,''),updated_at=s.updated_at
 from jsonb_populate_record(null::gym.settings,payload->'settings'->0) s where g.organization_id=af;
 insert into gym.plans(organization_id,id,name,tag,monthly_price,sort,active)
 select af,id,name,tag,monthly_price,sort,active from jsonb_populate_recordset(null::gym.plans,payload->'plans');
 insert into gym.plans(organization_id,id,name,tag,monthly_price,sort,active)
 select tf,id,name,tag,monthly_price,sort,false from gym.plans where organization_id=af;
 insert into gym.members(organization_id,branch_id,id,member_no,full_name,phone,gender,dob,address,joined_on,notes,archived,created_at)
 select af,main,id,member_no,full_name,phone,gender,dob,address,joined_on,notes,archived,created_at from jsonb_populate_recordset(null::gym.members,payload->'members');
 insert into gym.memberships(organization_id,branch_id,id,member_id,plan_id,months,start_date,end_date,due_date,monthly_price,base_amount,discount,admission_fee,note,created_at)
 select af,main,id,member_id,plan_id,months,start_date,end_date,due_date,monthly_price,base_amount,discount,admission_fee,note,created_at from jsonb_populate_recordset(null::gym.memberships,payload->'memberships');
 insert into gym.payments(organization_id,branch_id,id,receipt_no,membership_id,member_id,amount,paid_on,method,note,created_at)
 select af,main,id,receipt_no,membership_id,member_id,amount,paid_on,method,note,created_at from jsonb_populate_recordset(null::gym.payments,payload->'payments');
 insert into gym.attendance(organization_id,branch_id,id,member_id,check_in,check_out)
 select af,main,id,member_id,check_in,check_out from jsonb_populate_recordset(null::gym.attendance,payload->'attendance');
 update gym.number_counters set member_no=coalesce((select max(member_no) from gym.members),0),receipt_no=greatest(1000,(select max(receipt_no) from gym.payments)) where organization_id=af;
 if exists(select from jsonb_populate_recordset(null::gym.memberships,payload->'memberships') src join gym.memberships m using(id) where src.total is distinct from m.total)
 then raise exception 'Total mismatch'; end if;
end $$;
revoke all on function gym.initial_import from public,anon,authenticated;
grant execute on function gym.initial_import to service_role;
notify pgrst,'reload schema';
