alter function gym.auto_checkout() set search_path = '';
alter function club_private.home_branch() set search_path = '';
create index attendance_club_member on gym.attendance(organization_id,branch_id,member_id);
create index branch_assignment on gym.branch_users(organization_id,branch_id);
create index staff_assignment on gym.branch_users(organization_id,user_id);
create index club_plan on gym.memberships(organization_id,plan_id);
create index payment_club_member on gym.payments(organization_id,branch_id,member_id,membership_id);
