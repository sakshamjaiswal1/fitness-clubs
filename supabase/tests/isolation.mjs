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
assert.equal((await query("select gym.catalog('tejaswini') c"))[0].c.plans.length, 0)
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
assert.deepEqual((await query("select gym.catalog('tejaswini') c"))[0].c.website, {})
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
// 1. Public website enquiry (anon) + honeypot + tenant scoping
await exec('set role anon')
const [enq] = await query(
  "select gym.submit_enquiry('all-fitness', $1::jsonb) res",
  [JSON.stringify({ full_name: 'Rohan Sharma', phone: '9876543210', goal: 'fat_loss', preferred_slot: 'morning', interested_plan: 'Complete' })],
)
assert.equal(enq.res.ok, true)
assert.equal(enq.res.duplicate, false)
// Duplicate within 10 mins returns same id
const [enqDup] = await query(
  "select gym.submit_enquiry('all-fitness', $1::jsonb) res",
  [JSON.stringify({ full_name: 'Rohan Sharma', phone: '+91 98765-43210', goal: 'fat_loss' })],
)
assert.equal(enqDup.res.duplicate, true)
assert.equal(enqDup.res.id, enq.res.id)
// Honeypot silently drops spam without creating row
const [botEnq] = await query(
  "select gym.submit_enquiry('all-fitness', $1::jsonb) res",
  [JSON.stringify({ full_name: 'Spam Bot', phone: '9999999999', website_hp: 'http://spam.invalid' })],
)
assert.equal(botEnq.res.ok, true)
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

// 3. Lead visibility (only All Fitness sees Rohan; Tejaswini sees 0) & atomic conversion
assert.equal((await query('select * from gym.leads')).length, 1)
await login(2)
assert.equal((await query('select * from gym.leads')).length, 0)
await assert.rejects(db.query('select gym.convert_lead($1)', [enq.res.id]))

await login(1) // AF staff can convert AF lead
const [conv] = await query('select gym.convert_lead($1, $2) res', [enq.res.id, 'male'])
assert.equal(conv.res.already_converted, false)
assert.equal(conv.res.member_no, 2)
assert.equal((await query('select status from gym.leads where id=$1', [enq.res.id]))[0].status, 'converted')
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
await login(1) // AF staff cannot read owner expenses
assert.equal((await query('select * from gym.expenses')).length, 0)
assert.equal((await query('select * from gym.trainers')).length, 1)

// 6. Membership Freeze atomic RPC + cross-org denial
const [frozen] = await query('select gym.freeze_membership($1, 10, $2) res', [first.result.membershipId, 'Out of town'])
assert.equal(frozen.res.days, 10)
assert.equal((await query('select * from gym.membership_freezes')).length, 1)
await assert.rejects(db.query('select gym.freeze_membership($1, 120, $2)', [first.result.membershipId, 'Too long']))

await login(2) // Tejaswini owner cannot see AF metrics, programs, expenses, trainers, freezes, or freeze AF membership
assert.equal((await query('select * from gym.member_metrics')).length, 0)
assert.equal((await query('select * from gym.member_programs')).length, 0)
assert.equal((await query('select * from gym.expenses')).length, 0)
assert.equal((await query('select * from gym.trainers')).length, 0)
assert.equal((await query('select * from gym.membership_freezes')).length, 0)
await assert.rejects(db.query('select gym.freeze_membership($1, 5, $2)', [first.result.membershipId, 'Cross org']))

// Verify peak-hours attendance view works and stays org-scoped
assert((await query('select * from gym.hourly_attendance')).length >= 1)

await login(0)
await query('select gym.set_staff_active($1,false)', [users[1].id])
await login(1)
assert.equal((await query('select * from gym.members')).length, 0)
console.log('Tenant, permissions, activation, pricing, receipt, leads, metrics, programs, expenses, freeze and rollback checks passed')
await db.close()
