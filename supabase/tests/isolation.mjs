import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const db = new PGlite()
const exec = async (sql) => {
  try {
    return await db.exec(sql)
  } catch (e) {
    console.error(e.message, e.where, sql.slice(Math.max(0, e.position - 45), Number(e.position) + 60))
    process.exit(1)
  }
}
await exec(`create role authenticator; create role anon; create role authenticated; create role service_role bypassrls;
create schema auth;
create table auth.users(id uuid primary key default gen_random_uuid());
create table auth.sessions(id uuid primary key default gen_random_uuid(),user_id uuid,created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
create function auth.jwt() returns jsonb language sql stable as $$select jsonb_build_object('session_id',current_setting('test.sid',true))$$;
grant usage on schema auth to authenticated;`)
for (const file of readdirSync('supabase/migrations').sort())
  await exec(readFileSync('supabase/migrations/' + file, 'utf8'))
const query = async (sql, params = []) => {
  try {
    return (await db.query(sql, params)).rows
  } catch (e) {
    console.error(e.message, e.where)
    process.exit(1)
  }
}
const clubs = await query(
  'select o.id,b.id as branch,prefix from gym.organizations o join gym.branches b on b.organization_id=o.id order by prefix',
)
const users = []
for (const c of clubs) {
  await query("insert into gym.plans values($1,'strength','Strength','Gym',500,1,$2)", [c.id, c.prefix === 'AF'])
  for (const role of ['owner', 'staff']) {
    const [{ id }] = await query('insert into auth.users default values returning id')
    await query(
      'insert into gym.organization_users(user_id,organization_id,login_id,role,active) values($1,$2,$3,$4,true)',
      [id, c.id, c.prefix + role, role],
    )
    await query('insert into gym.branch_users values($1,$2,$3)', [c.id, c.branch, id])
    const [session] = await query('insert into auth.sessions(user_id) values($1) returning id', [id])
    users.push({ id, sid: session.id })
  }
}
const login = async (i) =>
  exec(`reset role; set test.uid='${users[i].id}'; set test.sid='${users[i].sid}';set role authenticated;`)
await exec('set role anon')
assert.equal((await query("select gym.catalog('tanya') c"))[0].c.plans.length, 0)
assert.equal((await query("select gym.catalog('tanya')->>'name' n"))[0].n, 'Tanya Fitness')
// Legacy slug alias keeps stale bundles working during cutover
assert.equal((await query("select gym.catalog('tejaswini')->>'name' n"))[0].n, 'Tanya Fitness')
await assert.rejects(db.query('select * from gym.members'))
const members = []
for (const i of [0, 2]) {
  await login(i)
  const [m] = await query("insert into gym.members(full_name,phone) values('Demo','000') returning *")
  members.push(m)
  assert.equal(m.member_no, 1)
  assert.equal((await query('select * from gym.member_overview')).length, 1)
  assert.equal((await query('select * from gym.settings')).length, 1)
  await query('insert into gym.attendance(member_id) values($1)', [m.id])
  await query('select gym.auto_checkout()')
}
const ms = {
  member_id: members[0].id,
  months: 1,
  start_date: '2026-01-31',
  plan_id: 'strength',
  monthly_price: 500,
  discount: 20,
  admission_fee: 0,
}
const pay = { member_id: ms.member_id, amount: 100, method: 'cash', paid_on: '2026-01-31' }
const sale = 'select gym.record_sale($1,$2,$3) result'
await login(1)
assert.equal((await query('update gym.plans set monthly_price=1 returning id')).length, 0)
assert.equal((await query('delete from gym.members returning id')).length, 0)
await assert.rejects(db.query('update gym.members set archived=true'))
await assert.rejects(db.query('insert into gym.attendance(member_id) values($1)', [members[1].id]))
await assert.rejects(db.query(sale, [crypto.randomUUID(), ms, { ...pay, amount: 501 }]))
assert.equal((await query('select * from gym.memberships')).length, 0)
const key = crypto.randomUUID()
const [first] = await query(sale, [key, ms, pay])
assert.equal(first.result.receiptNo, 1001)
assert.deepEqual((await query(sale, [key, ms, pay]))[0], first)
assert.equal((await query('select * from gym.member_overview'))[0].outstanding, 380)
assert.equal((await query("select gym.directory('AF-0001','dues',0) d"))[0].d.total, 1)
assert.equal((await query("select gym.directory('TF-0001','all',0) d"))[0].d.total, 0)
await assert.rejects(db.query('select gym.manage_staff($1,$2,$3,null)', [users[0].id, users[1].id, clubs[0].id]))
await assert.rejects(db.query('insert into gym.payments(amount) values (1)'))
await assert.rejects(db.query('select * from gym.activation_codes'))
assert.equal((await query("update gym.settings set gym_name='wrong' returning *")).length, 0)
assert.equal((await query('delete from gym.payments returning *')).length, 0)
const more = { ...pay, membership_id: first.result.membershipId, amount: 380 }
await query(sale, [crypto.randomUUID(), null, more])
await assert.rejects(db.query(sale, [crypto.randomUUID(), null, more]))
assert.equal((await query('select * from gym.member_overview'))[0].outstanding, 0)

assert.equal((await query('select * from gym.audit_logs')).length, 0)
const page = {
  week: [...Array(6).fill('05:30-22:30'), '07:00-12:00'],
  layout: 'studio',
  headline: 'One',
  accent: 'Two',
  intro: '',
  photo: 'campaign',
  loginPhoto: 'hero',
  showLogo: true,
  showChat: true,
  motion: false,
  order: ['why', 'plans', 'ticker', 'gallery', 'services', 'visit'],
  hidden: ['plans'],
}
assert.equal((await query('update gym.settings set website=$1 returning *', [page])).length, 0)
await login(0)
await assert.rejects(db.query('update gym.settings set website=$1', [{ ...page, photo: 'bad' }]))
await assert.rejects(db.query('update gym.settings set website=$1', [{ ...page, order: ['plans', 'plans'] }]))
await assert.rejects(db.query('update gym.settings set website=$1', [{ ...page, week: Array(7).fill('09:00-08:00') }]))
assert.equal((await query('update gym.settings set website=$1 returning *', [page])).length, 1)
await exec('set role anon')
assert.deepEqual((await query("select gym.catalog('all-fitness') c"))[0].c.website, page)
assert.deepEqual((await query("select gym.catalog('tanya') c"))[0].c.website, {})
await login(2)
assert.equal((await query('select * from gym.monthly_collections')).length, 0)
await assert.rejects(db.query(sale, [crypto.randomUUID(), ms, pay]))
await assert.rejects(db.query(sale, [crypto.randomUUID(), { ...ms, member_id: members[1].id }, null]))
await query('update gym.plans set active=true')
await login(3)
const tf = members[1].id
assert.equal(
  (await query(sale, [crypto.randomUUID(), { ...ms, member_id: tf }, { ...pay, member_id: tf }]))[0].result.receiptNo,
  1001,
)
await login(0)
assert((await query('select * from gym.audit_logs')).length > 0)
await assert.rejects(db.query('select gym.set_staff_active($1,false)', [users[3].id]))

// --- Gym OS Expansion Isolation & Atomic RPC Tests ---
// 1. Public website enquiry (anon) + honeypot + no phone oracle + tenant scoping
await exec('set role anon')
const [enq] = await query(
  "select gym.submit_enquiry('all-fitness', $1::jsonb) res",
  [JSON.stringify({ full_name: 'Rohan Sharma', phone: '9876543210', goal: 'fat_loss', preferred_slot: 'morning', interested_plan: 'Complete' })],
)
assert.deepEqual(enq.res, { ok: true })
assert.equal('id' in enq.res, false)
assert.equal('duplicate' in enq.res, false)
// Duplicate within 10 mins silently returns { ok: true } without leaking id/duplicate or inserting a 2nd row
const [enqDup] = await query(
  "select gym.submit_enquiry('all-fitness', $1::jsonb) res",
  [JSON.stringify({ full_name: 'Rohan Sharma', phone: '+91 98765-43210', goal: 'fat_loss' })],
)
assert.deepEqual(enqDup.res, { ok: true })
// Honeypot silently drops spam without creating row
const [botEnq] = await query(
  "select gym.submit_enquiry('all-fitness', $1::jsonb) res",
  [JSON.stringify({ full_name: 'Spam Bot', phone: '9999999999', website_hp: 'http://spam.invalid' })],
)
assert.deepEqual(botEnq.res, { ok: true })
await assert.rejects(db.query("select gym.submit_enquiry('unknown-club', $1::jsonb)", [JSON.stringify({ full_name: 'Bad', phone: '9876543210' })]))
await assert.rejects(db.query("select gym.submit_enquiry('all-fitness', $1::jsonb)", [JSON.stringify({ full_name: 'A', phone: '123' })]))

// 2. Expanded 8-section website config passes valid_website alongside legacy 6-section config
const expandedPage = {
  ...page,
  showTrial: true,
  order: ['ticker', 'services', 'zones', 'why', 'lab', 'plans', 'gallery', 'visit'],
  hidden: ['gallery'],
}
await login(0)
assert.equal((await query('update gym.settings set website=$1 returning *', [expandedPage])).length, 1)

// 3. Lead visibility (only All Fitness sees Rohan; Tanya Fitness sees 0) & atomic conversion
const afLeads = await query('select id from gym.leads')
assert.equal(afLeads.length, 1)
const leadId = afLeads[0].id
await login(2)
assert.equal((await query('select * from gym.leads')).length, 0)
await assert.rejects(db.query('select gym.convert_lead($1)', [leadId]))

await login(1) // AF staff can convert AF lead
const [conv] = await query('select gym.convert_lead($1, $2) res', [leadId, 'male'])
assert.equal(conv.res.already_converted, false)
assert.equal(conv.res.member_no, 2)
assert.equal((await query('select status from gym.leads where id=$1', [leadId]))[0].status, 'converted')
// Staff cannot delete leads
assert.equal((await query('delete from gym.leads returning id')).length, 0)

// 4. Body metrics & programs isolation
await query('insert into gym.member_metrics(member_id,weight_kg,height_cm,bench_kg) values($1,78.5,175,65)', [members[0].id])
assert.equal((await query('select * from gym.member_metrics')).length, 1)
await assert.rejects(db.query('insert into gym.member_metrics(member_id,weight_kg) values($1,70)', [members[1].id]))
const afTemplates = await query('select * from gym.program_templates')
assert(afTemplates.length >= 4, 'Starter templates seeded for All Fitness')
await query('insert into gym.member_programs(member_id,template_id,kind,title,schedule) values($1,$2,$3,$4,$5)', [
  members[0].id,
  afTemplates[0].id,
  afTemplates[0].kind,
  afTemplates[0].title,
  JSON.stringify(afTemplates[0].schedule),
])
assert.equal((await query('select * from gym.member_programs')).length, 1)

// 5. Expenses & Trainers: owner-only governance
await assert.rejects(db.query("insert into gym.expenses(category,title,amount) values('rent','Shop rent',15000)"))
await assert.rejects(db.query("insert into gym.trainers(full_name,specialty) values('Coach Vikram','Strength')"))
await login(0) // AF owner
const [exp] = await query("insert into gym.expenses(category,title,amount) values('rent','Shop rent',15000) returning *")
assert.equal(exp.amount, 15000)
assert.equal((await query('select * from gym.monthly_expenses')).length, 1)
const [tr] = await query("insert into gym.trainers(full_name,specialty) values('Coach Vikram','Strength') returning *")
assert.equal(tr.full_name, 'Coach Vikram')
await login(1) // AF staff cannot read owner expenses, sees AF's seeded Wayu + Coach Vikram
assert.equal((await query('select * from gym.expenses')).length, 0)
assert.equal((await query('select * from gym.trainers')).length, 2)

// 6. Membership Freeze atomic RPC: blocks expired plans, enforces staff 30d / owner 90d caps, supports idempotency, denies cross-org
await assert.rejects(
  db.query('select gym.freeze_membership($1, 10, $2)', [first.result.membershipId, 'Expired plan rejected']),
  /expired/i,
)
// Create an active membership (starts today in IST) to test active freeze caps & idempotency
const todayIst = (await query("select (now() at time zone 'Asia/Kolkata')::date::text d"))[0].d
const [activeSale] = await query(sale, [
  crypto.randomUUID(),
  { ...ms, start_date: todayIst, months: 3, discount: 0 },
  null,
])
const activeMsId = activeSale.result.membershipId
const freezeReqId = crypto.randomUUID()
const [frozen] = await query('select gym.freeze_membership($1, 10, $2, $3) res', [activeMsId, 'Out of town', freezeReqId])
assert.equal(frozen.res.days, 10)
assert.equal(frozen.res.total_frozen_days, 10)
// Replaying same request_id is idempotent and does not double-extend
const [frozenReplay] = await query('select gym.freeze_membership($1, 10, $2, $3) res', [activeMsId, 'Out of town', freezeReqId])
assert.deepEqual(frozenReplay.res, frozen.res)
assert.equal((await query('select * from gym.membership_freezes')).length, 1)
// Staff cannot exceed 30d cumulative freeze limit (10 used + 25 = 35 > 30)
await assert.rejects(
  db.query('select gym.freeze_membership($1, 25, $2)', [activeMsId, 'Exceeds staff cap']),
  /owner approval/i,
)
await assert.rejects(db.query('select gym.freeze_membership($1, 120, $2)', [activeMsId, 'Too long']))
// Owner can freeze up to 90d cumulative, and >90d is rejected
await login(0)
const [ownerFreeze] = await query('select gym.freeze_membership($1, 80, $2) res', [activeMsId, 'Medical hold'])
assert.equal(ownerFreeze.res.days, 80)
assert.equal(ownerFreeze.res.total_frozen_days, 90)
await assert.rejects(
  db.query('select gym.freeze_membership($1, 1, $2)', [activeMsId, 'Exceeds 90d cap']),
  /90 days/i,
)

await login(2) // Tanya Fitness owner cannot see AF metrics, programs, expenses, trainers, freezes, or freeze AF membership
assert.equal((await query('select * from gym.member_metrics')).length, 0)
assert.equal((await query('select * from gym.member_programs')).length, 0)
assert.equal((await query('select * from gym.expenses')).length, 0)
const tfTrainers = await query('select full_name from gym.trainers')
assert.deepEqual(tfTrainers.map((t) => t.full_name), ['Wayu'])
assert.equal((await query('select * from gym.membership_freezes')).length, 0)
await assert.rejects(db.query('select gym.freeze_membership($1, 5, $2)', [activeMsId, 'Cross org']))

// Verify peak-hours attendance view works and stays org-scoped
assert((await query('select * from gym.hourly_attendance')).length >= 1)

// --- Shift Auto Check-Out & Bulk Attendance Isolation Tests ---
// Clear initial open attendance rows via superuser so shift tests start deterministic
await exec('reset role')
await query('delete from gym.attendance')

// Create an extra branch in All Fitness that staff (users[1]) is NOT assigned to
const [afBranch2] = await query("insert into gym.branches(organization_id,name) values($1,'East Annex') returning id", [clubs[0].id])
const [afMember2] = await query(
  "insert into gym.members(organization_id,branch_id,full_name,phone) values($1,$2,'Morning Regular','9000000002') returning *",
  [clubs[0].id, clubs[0].branch],
)
const [afBranch2Member] = await query(
  "insert into gym.members(organization_id,branch_id,full_name,phone) values($1,$2,'Annex Only','9000000003') returning *",
  [clubs[0].id, afBranch2.id],
)

// 1. Shift-based auto check-out timestamps (< 11:00 IST -> 12:00 IST; 11:00+ IST -> 22:30 IST)
const [morningVisit] = await query(
  "insert into gym.attendance(organization_id,branch_id,member_id,check_in) values($1,$2,$3,'2026-12-10 08:30:00+05:30') returning id",
  [clubs[0].id, clubs[0].branch, members[0].id],
)
const [eveningVisit] = await query(
  "insert into gym.attendance(organization_id,branch_id,member_id,check_in) values($1,$2,$3,'2026-12-10 11:00:00+05:30') returning id",
  [clubs[0].id, clubs[0].branch, afMember2.id],
)
assert.equal((await query("select club_private.auto_checkout_all('2026-12-10 11:59:00+05:30') n"))[0].n, 0)
assert.equal((await query("select club_private.auto_checkout_all('2026-12-10 12:00:00+05:30') n"))[0].n, 1)
const [closedMorning] = await query(
  "select check_out = '2026-12-10 12:00:00+05:30'::timestamptz as exact, auto_checked_out from gym.attendance where id=$1",
  [morningVisit.id],
)
assert.equal(closedMorning.exact, true)
assert.equal(closedMorning.auto_checked_out, true)
assert.equal((await query('select check_out from gym.attendance where id=$1', [eveningVisit.id]))[0].check_out, null)

assert.equal((await query("select club_private.auto_checkout_all('2026-12-10 22:29:00+05:30') n"))[0].n, 0)
assert.equal((await query("select club_private.auto_checkout_all('2026-12-10 22:30:00+05:30') n"))[0].n, 1)
const [closedEvening] = await query(
  "select check_out = '2026-12-10 22:30:00+05:30'::timestamptz as exact, auto_checked_out from gym.attendance where id=$1",
  [eveningVisit.id],
)
assert.equal(closedEvening.exact, true)
assert.equal(closedEvening.auto_checked_out, true)

// 2. BEFORE INSERT trigger closes an expired morning shift automatically when member returns in evening
const [forgottenMorning] = await query(
  "insert into gym.attendance(organization_id,branch_id,member_id,check_in) values($1,$2,$3,'2026-12-11 08:15:00+05:30') returning id",
  [clubs[0].id, clubs[0].branch, members[0].id],
)
const [returnEvening] = await query(
  "insert into gym.attendance(organization_id,branch_id,member_id,check_in) values($1,$2,$3,'2026-12-11 18:00:00+05:30') returning id",
  [clubs[0].id, clubs[0].branch, members[0].id],
)
const [autoClosedPrior] = await query(
  "select check_out = '2026-12-11 12:00:00+05:30'::timestamptz as exact, auto_checked_out from gym.attendance where id=$1",
  [forgottenMorning.id],
)
assert.equal(autoClosedPrior.exact, true)
assert.equal(autoClosedPrior.auto_checked_out, true)
assert.equal((await query('select check_out from gym.attendance where id=$1', [returnEvening.id]))[0].check_out, null)

// Put an expired visit in Tanya Fitness too so we verify org-scoped gym.auto_checkout() only sweeps caller's org
const [tfExpired] = await query(
  "insert into gym.attendance(organization_id,branch_id,member_id,check_in) values($1,$2,$3,'2026-12-11 09:00:00+05:30') returning id",
  [clubs[1].id, clubs[1].branch, members[1].id],
)

// 3. Authenticated staff cannot call server-wide auto_checkout_all, and gym.auto_checkout() only sweeps AF
await login(1)
await assert.rejects(db.query('select club_private.auto_checkout_all()'))
assert.equal((await query('select gym.auto_checkout() n'))[0].n, 1)
await exec('reset role')
assert.equal((await query('select check_out from gym.attendance where id=$1', [tfExpired.id]))[0].check_out, null)
await query('delete from gym.attendance')

// 4. Bulk check-in & bulk check-out enforce org + branch isolation cleanly
await login(1) // AF staff (Branch 1 only)
const [bulkIn] = await query('select gym.bulk_check_in($1::uuid[]) res', [
  [members[0].id, afMember2.id, afBranch2Member.id, members[1].id],
])
assert.equal(bulkIn.res.checked_in, 2)
assert.equal(bulkIn.res.already_in, 0)
assert.equal(bulkIn.res.skipped, 2)
assert.equal(bulkIn.res.ids.length, 2)

// Re-running bulk_check_in reports already_in without failing
const [bulkInDup] = await query('select gym.bulk_check_in($1::uuid[]) res', [[members[0].id, afMember2.id]])
assert.equal(bulkInDup.res.checked_in, 0)
assert.equal(bulkInDup.res.already_in, 2)

// Cross-org Tanya Fitness owner cannot bulk check-out All Fitness open visits
await login(2)
const [crossBulkOut] = await query('select gym.bulk_check_out($1::uuid[]) res', [bulkIn.res.ids])
assert.equal(crossBulkOut.res.checked_out, 0)
assert.equal(crossBulkOut.res.skipped, 2)

// AF staff can bulk check-out their branch's open visits
await login(1)
const [bulkOut] = await query('select gym.bulk_check_out($1::uuid[]) res', [bulkIn.res.ids])
assert.equal(bulkOut.res.checked_out, 2)
assert.equal(bulkOut.res.skipped, 0)

// 5. Shift settings constraint & owner-only write enforcement
assert.equal((await query("update gym.settings set morning_cutoff='10:30' returning *")).length, 0)
await login(0)
await assert.rejects(db.query("update gym.settings set morning_cutoff='13:00', morning_checkout='12:00'"))
assert.equal(
  (await query("update gym.settings set morning_cutoff='10:30', morning_checkout='11:45', close_time='22:30', upi_id='af.club@upi' returning *")).length,
  1,
)

// 6. Public gym.catalog exposes each club's official upi_id & instagram_handle without cross-tenant leakage
await login(0)
assert.equal(
  (await query("update gym.settings set instagram_handle='vickysardar2551' returning instagram_handle"))[0].instagram_handle,
  'vickysardar2551',
)
await assert.rejects(db.query("update gym.settings set instagram_handle='bad handle!'"))
await login(1)
assert.equal((await query("update gym.settings set instagram_handle='staff_blocked' returning instagram_handle")).length, 0)

// 6b. Backward-compatible website validator accepts 6-, 8-, and 9-section orders, ownerBanner, and valid reels; blocks unsafe reels
await login(0)
const baseWebsite = {
  week: ['05:30-22:30', '05:30-22:30', '05:30-22:30', '05:30-22:30', '05:30-22:30', '05:30-22:30', '07:00-12:00'],
  layout: 'arena',
  headline: 'Built for',
  accent: 'more.',
  intro: 'Strength and cardio.',
  photo: 'ownerBanner',
  loginPhoto: 'ownerBanner',
  motion: true,
  showLogo: true,
  showChat: true,
  showTrial: true,
  order: ['ticker', 'services', 'zones', 'why', 'lab', 'plans', 'reels', 'gallery', 'visit'],
  hidden: [],
  reels: [
    {
      id: 'r1',
      title: 'Heavy Deadlift PR',
      tag: 'PR Lift',
      postedOn: '2026-07-09',
      source: 'instagram',
      externalId: '18000012345',
      hidden: false,
      videoUrl: 'https://example.supabase.co/storage/v1/object/public/club-media/org/reels/r1.mp4',
      posterUrl: 'https://example.supabase.co/storage/v1/object/public/club-media/org/reels/r1.jpg',
      instagramUrl: 'https://www.instagram.com/reel/C8xYz123AbC/',
    },
  ],
}
assert.equal((await query('update gym.settings set website=$1::jsonb returning organization_id', [JSON.stringify(baseWebsite)])).length, 1)
// Reject invalid postedOn date, unsafe javascript: URL, non-Instagram reel link, and > 6 reels
await assert.rejects(
  db.query('update gym.settings set website=$1::jsonb', [
    JSON.stringify({ ...baseWebsite, reels: [{ id: 'x0', title: 'Bad date', postedOn: '09-07-2026', instagramUrl: 'https://www.instagram.com/reel/C8xYz123AbC/' }] }),
  ]),
)
await assert.rejects(
  db.query('update gym.settings set website=$1::jsonb', [
    JSON.stringify({ ...baseWebsite, reels: [{ id: 'x1', title: 'Bad', videoUrl: 'javascript:alert(1)' }] }),
  ]),
)
await assert.rejects(
  db.query('update gym.settings set website=$1::jsonb', [
    JSON.stringify({ ...baseWebsite, reels: [{ id: 'x2', title: 'Bad', instagramUrl: 'https://evil.example/reel/123456/' }] }),
  ]),
)
// Reject protocol-relative // URLs and off-host videoUrl values (P2-2)
await assert.rejects(
  db.query('update gym.settings set website=$1::jsonb', [
    JSON.stringify({ ...baseWebsite, reels: [{ id: 'x3', title: 'Proto rel', videoUrl: '//evil.example/a.mp4' }] }),
  ]),
)
await assert.rejects(
  db.query('update gym.settings set website=$1::jsonb', [
    JSON.stringify({ ...baseWebsite, reels: [{ id: 'x4', title: 'Off-host video', videoUrl: 'https://evil.example/a.mp4' }] }),
  ]),
)
await assert.rejects(
  db.query('update gym.settings set website=$1::jsonb', [
    JSON.stringify({ ...baseWebsite, reels: [{ id: 'x5', title: 'Proto rel poster', posterUrl: '//evil.example/a.jpg', instagramUrl: 'https://www.instagram.com/reel/C8xYz123AbC/' }] }),
  ]),
)
await assert.rejects(
  db.query('update gym.settings set website=$1::jsonb', [
    JSON.stringify({
      ...baseWebsite,
      reels: Array.from({ length: 7 }, (_, i) => ({
        id: `r${i}`,
        title: `Reel ${i}`,
        instagramUrl: `https://www.instagram.com/reel/AbCdEf12${i}/`,
      })),
    }),
  ]),
)

// 6c. Instagram sync credential vault is owner-only write, never returns secrets, and stays isolated across orgs
await login(1) // AF staff cannot inspect or modify Instagram sync credentials
await assert.rejects(db.query('select gym.instagram_sync_status()'))
await assert.rejects(db.query("select gym.save_instagram_sync_config('behold','https://feeds.behold.so/AbCdEf123456','')"))
await assert.rejects(db.query('select * from club_private.instagram_sync_configs'))

await login(0) // AF owner connects Behold feed; invalid SSRF URL rejected; status never exposes feed_url
await assert.rejects(db.query("select gym.save_instagram_sync_config('behold','https://evil.example/feed','')"))
const [syncConn] = await query("select gym.save_instagram_sync_config('behold','https://feeds.behold.so/AbCdEf123456','') s")
assert.equal(syncConn.s.connected, true)
assert.equal(syncConn.s.provider, 'behold')
assert.equal('feed_url' in syncConn.s, false)
assert.equal('access_token' in syncConn.s, false)
await assert.rejects(db.query('select * from club_private.instagram_sync_configs'))
await assert.rejects(db.query('select gym.sync_read_instagram_config($1)', [clubs[0].id]))

await login(2) // Tanya Fitness owner cannot see All Fitness sync connection
const [tfSync] = await query('select gym.instagram_sync_status() s')
assert.equal(tfSync.s.connected, false)
assert.equal(tfSync.s.provider, null)

await exec('set role anon')
await assert.rejects(db.query('select gym.instagram_sync_status()'))
await assert.rejects(db.query('select gym.sync_read_instagram_config($1)', [clubs[0].id]))
assert.equal((await query("select gym.catalog('all-fitness')->>'upi_id' u"))[0].u, 'af.club@upi')
assert.equal((await query("select gym.catalog('tanya')->>'upi_id' u"))[0].u, '')
assert.equal((await query("select gym.catalog('all-fitness')->>'instagram_handle' u"))[0].u, 'vickysardar2551')
assert.equal((await query("select gym.catalog('tanya')->>'instagram_handle' u"))[0].u, '')

// 7. Structured Indian Diet & Workout Templates + Seeded Head Trainer Wayu + Daily Calorie Log Isolation
await login(1) // AF staff (Branch 1 only)
const seededTrainers = await query('select full_name, specialty, shift, experience_years, pt_monthly_fee, max_pt_clients, certifications from gym.trainers')
const wayu = seededTrainers.find((t) => t.full_name === 'Wayu')
assert(wayu && wayu.specialty.includes('Indian Nutrition'), 'Head trainer Wayu seeded with all specialties')
assert.equal(wayu.shift, 'both')
assert(wayu.experience_years >= 6)
assert(wayu.pt_monthly_fee > 0)
assert(wayu.certifications.length > 5)
const seededTemplates = await query('select kind, level, meta from gym.program_templates')
assert(seededTemplates.length >= 14, 'All 10 Indian diet & basic-to-advanced workout templates seeded alongside starters')
assert(seededTemplates.some((t) => t.kind === 'diet' && t.meta?.diet_type === 'budget_desi'))
assert(seededTemplates.some((t) => t.kind === 'workout' && t.level === 'advanced'))

// 8. DB Cost-Guard Quotas & Payload Bounds Enforcement (Triggers + CHECK constraints)
await login(0) // AF owner
// 8a. Trainer quota: 10 per club (AF currently has Wayu + Coach Vikram = 2; adding 8 succeeds, 11th fails)
for (let i = 3; i <= 10; i++) {
  await query("insert into gym.trainers(full_name,specialty,shift,experience_years,pt_monthly_fee) values($1,'Strength','morning',3,3000)", [
    `Coach Slot ${i}`,
  ])
}
assert.equal((await query('select count(*)::int n from gym.trainers'))[0].n, 10)
await assert.rejects(
  db.query("insert into gym.trainers(full_name,specialty) values('Coach Overflow 11','Strength')"),
  /limit reached/i,
)

// 8b. Program template quota: 15 per kind per club + UPDATE kind bypass blocked (P1-7)
const currentWorkouts = (await query("select count(*)::int n from gym.program_templates where kind='workout'"))[0].n
for (let i = currentWorkouts + 1; i <= 15; i++) {
  await query(
    "insert into gym.program_templates(kind,title,goal,level,schedule) values('workout',$1,'general','beginner',$2::jsonb)",
    [`Extra Workout ${i}`, JSON.stringify([{ label: 'Day 1', items: ['Squat 3x10'] }])],
  )
}
assert.equal((await query("select count(*)::int n from gym.program_templates where kind='workout'"))[0].n, 15)
await assert.rejects(
  db.query(
    "insert into gym.program_templates(kind,title,goal,level,schedule) values('workout','Overflow Workout 16','general','beginner',$1::jsonb)",
    [JSON.stringify([{ label: 'Day 1', items: ['Squat 3x10'] }])],
  ),
  /limit reached/i,
)
// Updating a diet template's kind to 'workout' must ALSO be blocked when workout quota is 15/15
const [oneDietTpl] = await query("select id from gym.program_templates where kind='diet' limit 1")
await assert.rejects(
  db.query("update gym.program_templates set kind='workout' where id=$1", [oneDietTpl.id]),
  /limit reached/i,
)
// Schedule CHECK constraint rejects > 14 blocks
const fifteenBlocks = Array.from({ length: 15 }, (_, idx) => ({ label: `Day ${idx + 1}`, items: ['Walk'] }))
await assert.rejects(
  db.query(
    "insert into gym.program_templates(kind,title,goal,level,schedule) values('diet','Too Many Meals','general','beginner',$1::jsonb)",
    [JSON.stringify(fifteenBlocks)],
  ),
)

// 8c. Member program quota: 3 per kind per member (tested as AF branch staff)
await login(1)
const existingMemberDiets = (
  await query("select count(*)::int n from gym.member_programs where member_id=$1 and kind='diet'", [members[0].id])
)[0].n
for (let i = existingMemberDiets + 1; i <= 3; i++) {
  await query(
    "insert into gym.member_programs(member_id,kind,title,schedule) values($1,'diet',$2,$3::jsonb)",
    [members[0].id, `Diet Plan ${i}`, JSON.stringify([{ label: 'Meal 1', items: ['Dal Roti'] }])],
  )
}
assert.equal(
  (await query("select count(*)::int n from gym.member_programs where member_id=$1 and kind='diet'", [members[0].id]))[0].n,
  3,
)
await assert.rejects(
  db.query(
    "insert into gym.member_programs(member_id,kind,title,schedule) values($1,'diet','Overflow Diet 4',$2::jsonb)",
    [members[0].id, JSON.stringify([{ label: 'Meal 1', items: ['Dal Roti'] }])],
  ),
  /limit reached/i,
)

// 8d. Atomic assign_member_program RPC allows staff to cleanly replace oldest plan at 3/3 quota (P1-5)
const [oldestDiet] = await query(
  "select id from gym.member_programs where member_id=$1 and kind='diet' order by created_at asc limit 1",
  [members[0].id],
)
const [swapped] = await query(
  "select (gym.assign_member_program($1, null, null, 'diet', 'Swapped Diet', $2::jsonb, '{}'::jsonb, 'Replaced oldest', $3)).title t",
  [members[0].id, JSON.stringify([{ label: 'Meal 1', items: ['Eggs + Oats'] }]), oldestDiet.id],
)
assert.equal(swapped.t, 'Swapped Diet')
assert.equal(
  (await query("select count(*)::int n from gym.member_programs where member_id=$1 and kind='diet'", [members[0].id]))[0].n,
  3,
)
// Staff cannot assign_member_program for another branch or another org
await assert.rejects(
  db.query(
    "select gym.assign_member_program($1, null, null, 'diet', 'Cross branch', $2::jsonb, '{}'::jsonb, null, null)",
    [afBranch2Member.id, JSON.stringify([{ label: 'Meal 1', items: ['Oats'] }])],
  ),
)
await assert.rejects(
  db.query(
    "select gym.assign_member_program($1, null, null, 'diet', 'Cross org', $2::jsonb, '{}'::jsonb, null, null)",
    [members[1].id, JSON.stringify([{ label: 'Meal 1', items: ['Oats'] }])],
  ),
)

// 9. Multi-branch FK trigger resolves branch_id from gym.members even when a new branch sorts before Main (P1-10)
await exec('reset role')
await query("insert into gym.branches(organization_id,name) values($1,'A-North Annex')", [clubs[0].id])
await login(0) // AF owner inserts directly into attendance, member_metrics, member_programs, member_nutrition_logs for a Main-branch member
assert.equal(
  (await query('insert into gym.attendance(member_id) values($1) returning branch_id', [members[0].id]))[0].branch_id,
  clubs[0].branch,
)
assert.equal(
  (await query('insert into gym.member_metrics(member_id,weight_kg) values($1,79.2) returning branch_id', [members[0].id]))[0].branch_id,
  clubs[0].branch,
)
assert.equal(
  (
    await query(
      "insert into gym.member_nutrition_logs(member_id,logged_on,total_kcal) values($1,'2026-12-17',1800) returning branch_id",
      [members[0].id],
    )
  )[0].branch_id,
  clubs[0].branch,
)
// Verify null-safe gym.directory (P2-6)
assert((await query('select gym.directory(null, null, null) d'))[0].d.total >= 1)

// 10. Instagram sync cooldown & error scrubbing (P0-3 / P1-6)
await exec('reset role; set role service_role;')
const [claim1] = await query('select gym.sync_claim_instagram_run($1, 60) res', [clubs[0].id])
assert.equal(claim1.res.allowed, true)
const [claim2] = await query('select gym.sync_claim_instagram_run($1, 60) res', [clubs[0].id])
assert.equal(claim2.res.allowed, false)
assert(claim2.res.retry_after > 0)
await query(
  "select gym.sync_record_instagram_result($1, 0, 'Meta fetch failed https://graph.instagram.com/me?access_token=SUPERSECRET123')",
  [clubs[0].id],
)
await login(0)
const [scrubbed] = await query('select gym.instagram_sync_status() s')
assert.equal(scrubbed.s.last_error.includes('SUPERSECRET123'), false)
// Non-service_role cannot call sync_claim_instagram_run
await assert.rejects(db.query('select gym.sync_claim_instagram_run($1, 60)', [clubs[0].id]))

// 11. Public enquiry hourly rate limit cap (30/hr per org) (P0-4)
await exec('set role anon')
for (let i = 1; i <= 30; i++) {
  const phone = `980000${String(i).padStart(4, '0')}`
  const [r] = await query("select gym.submit_enquiry('tanya', $1::jsonb) res", [
    JSON.stringify({ full_name: `Trial User ${i}`, phone, goal: 'general' }),
  ])
  assert.deepEqual(r.res, { ok: true })
}
await assert.rejects(
  db.query("select gym.submit_enquiry('tanya', $1::jsonb)", [
    JSON.stringify({ full_name: 'Trial Overflow', phone: '9800009999', goal: 'general' }),
  ]),
  /too many trial requests/i,
)
await login(1)

const [nlog] = await query(
  "insert into gym.member_nutrition_logs(member_id,logged_on,target_kcal,target_protein_g,water_l,target_steps,steps,walking_mins,meals,total_kcal,total_protein_g) values($1,'2026-12-16',1655,105,3.5,10000,7500,55,$2::jsonb,480,29) returning *",
  [members[0].id, JSON.stringify([{ id: 'm1', slot: 'Lunch', name: 'Paneer Bhurji + 2 Roti', kcal: 480, protein_g: 29, carbs_g: 58, fat_g: 13 }])],
)
assert.equal(nlog.total_kcal, 480)
assert.equal(nlog.target_steps, 10000)
assert.equal(nlog.steps, 7500)
assert.equal(nlog.walking_mins, 55)
const [updatedLog] = await query(
  'update gym.member_nutrition_logs set steps=9200, walking_mins=70 where id=$1 returning steps, walking_mins',
  [nlog.id],
)
assert.equal(updatedLog.steps, 9200)
assert.equal(updatedLog.walking_mins, 70)
// Staff cannot log nutrition for another branch or another org
await assert.rejects(
  db.query("insert into gym.member_nutrition_logs(member_id,logged_on,total_kcal) values($1,'2026-12-16',500)", [afBranch2Member.id]),
)
await assert.rejects(
  db.query("insert into gym.member_nutrition_logs(member_id,logged_on,total_kcal) values($1,'2026-12-16',500)", [members[1].id]),
)
// Staff cannot delete nutrition logs (owner-only delete)
assert.equal((await query('delete from gym.member_nutrition_logs returning id')).length, 0)
// Tanya Fitness owner cannot see All Fitness nutrition logs
await login(2)
assert.equal((await query('select * from gym.member_nutrition_logs')).length, 0)

await login(0)
await query('select gym.set_staff_active($1,false)', [users[1].id])
await login(1)
assert.equal((await query('select * from gym.members')).length, 0)
console.log('Tenant, permissions, activation, pricing, receipt, leads, metrics, programs, expenses, freeze, shift auto-checkout and bulk attendance checks passed')
await db.close()
