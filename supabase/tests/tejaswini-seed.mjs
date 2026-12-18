// Rehearses supabase/seeds/tejaswini_demo_6m.sql in PGlite.
// Proves: All Fitness rows are byte-for-byte unchanged, re-runs are idempotent,
// pre-existing Tejaswini rows survive, and the removal script cleans up.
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
const query = async (sql, params = []) => (await db.query(sql, params)).rows

await exec(`create role authenticator; create role anon; create role authenticated; create role service_role bypassrls;
create schema auth;
create table auth.users(id uuid primary key default gen_random_uuid());
create table auth.sessions(id uuid primary key default gen_random_uuid(),user_id uuid,created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
create function auth.jwt() returns jsonb language sql stable as $$select jsonb_build_object('session_id',current_setting('test.sid',true))$$;
grant usage on schema auth to authenticated;`)
for (const file of readdirSync('supabase/migrations').sort())
  await exec(readFileSync('supabase/migrations/' + file, 'utf8'))

const clubs = await query(
  'select o.id,o.slug,b.id as branch from gym.organizations o join gym.branches b on b.organization_id=o.id order by slug',
)
const af = clubs.find((c) => c.slug === 'all-fitness')
const tf = clubs.find((c) => c.slug === 'tejaswini')
const sessions = {}
for (const c of clubs) {
  await query("update gym.settings set admission_fee=$2 where organization_id=$1", [c.id, c.slug === 'tejaswini' ? 300 : 500])
  await query("insert into gym.plans values($1,'complete','Complete','Gym',$2,2,true),($1,'strength','Strength','Gym',500,1,$3)", [
    c.id,
    c.slug === 'tejaswini' ? 1000 : 800,
    c.slug !== 'tejaswini',
  ])
  for (const role of ['owner', 'staff']) {
    const [{ id }] = await query('insert into auth.users default values returning id')
    await query(
      'insert into gym.organization_users(user_id,organization_id,login_id,role,active) values($1,$2,$3,$4,true)',
      [id, c.id, c.slug + role, role],
    )
    await query('insert into gym.branch_users values($1,$2,$3)', [c.id, c.branch, id])
    const [s] = await query('insert into auth.sessions(user_id) values($1) returning id', [id])
    sessions[c.slug + role] = { id, sid: s.id }
  }
  // Pre-existing data in both clubs (All Fitness = live client, Tejaswini = earlier demo rows)
  const [m] = await query(
    "insert into gym.members(organization_id,branch_id,member_no,full_name,phone) values($1,$2,1,'Existing Member','9999999999') returning id",
    [c.id, c.branch],
  )
  const [ms] = await query(
    `insert into gym.memberships(organization_id,branch_id,member_id,plan_id,months,start_date,end_date,due_date,monthly_price,base_amount)
     values($1,$2,$3,'complete',1,current_date-5,current_date+25,current_date-2,800,800) returning id`,
    [c.id, c.branch, m.id],
  )
  await query(
    "insert into gym.payments(organization_id,branch_id,member_id,membership_id,receipt_no,amount) values($1,$2,$3,$4,1001,800)",
    [c.id, c.branch, m.id, ms.id],
  )
  await query("insert into gym.attendance(organization_id,branch_id,member_id,check_in,check_out) values($1,$2,$3,now()-interval '2 days',now()-interval '47 hours')", [c.id, c.branch, m.id])
  await query("insert into gym.expenses(organization_id,branch_id,category,title,amount,spent_on) values($1,$2,'rent','Rent',10000,current_date)", [c.id, c.branch])
  await query("update gym.number_counters set member_no=1, receipt_no=1001 where organization_id=$1", [c.id])
}

const tables = (
  await query(`select c.table_name from information_schema.columns c join information_schema.tables t
   on t.table_schema=c.table_schema and t.table_name=c.table_name
   where c.table_schema='gym' and c.column_name='organization_id' and t.table_type='BASE TABLE' order by 1`)
).map((r) => r.table_name)
const snapshot = async (org) => {
  const out = {}
  for (const t of tables) {
    const [r] = await query(
      `select count(*)::int n, md5(coalesce(string_agg(x::text, '|' order by x::text), '')) h from gym.${t} x where organization_id=$1`,
      [org],
    )
    out[t] = r
  }
  const [g] = await query('select md5(string_agg(o::text, \'|\' order by o.id)) h from gym.organizations o')
  out.organizations = g
  return out
}

const seed = readFileSync('supabase/seeds/tejaswini_demo_6m.sql', 'utf8')
const remove = readFileSync('supabase/seeds/tejaswini_demo_6m_remove.sql', 'utf8')
const afBefore = await snapshot(af.id)

const t0 = Date.now()
await exec(seed)
console.log(`seed run 1: ${Date.now() - t0} ms`)
assert.deepEqual(await snapshot(af.id), afBefore, 'All Fitness changed after seed')

const counts = async () =>
  (
    await query(`select
    (select count(*) from gym.members where organization_id=$1)::int members,
    (select count(*) from gym.members where organization_id=$1 and archived)::int archived,
    (select count(*) from gym.memberships where organization_id=$1)::int memberships,
    (select count(*) from gym.payments where organization_id=$1)::int payments,
    (select count(*) from gym.attendance where organization_id=$1)::int attendance,
    (select count(*) from gym.attendance where organization_id=$1 and auto_checked_out)::int auto_out,
    (select count(*) from gym.leads where organization_id=$1)::int leads,
    (select count(*) from gym.leads where organization_id=$1 and status='converted')::int converted,
    (select count(*) from gym.member_metrics where organization_id=$1)::int metrics,
    (select count(*) from gym.member_programs where organization_id=$1)::int programs,
    (select count(*) from gym.member_nutrition_logs where organization_id=$1)::int nutrition,
    (select count(*) from gym.membership_freezes where organization_id=$1)::int freezes,
    (select count(*) from gym.expenses where organization_id=$1)::int expenses,
    (select count(*) from gym.trainers where organization_id=$1)::int trainers,
    (select count(*) from gym.audit_logs where organization_id=$1)::int audit,
    (select min(check_in)::date::text from gym.attendance where organization_id=$1) first_visit,
    (select count(distinct date_trunc('month', paid_on)) from gym.payments where organization_id=$1)::int pay_months,
    (select count(distinct date_trunc('month', spent_on)) from gym.expenses where organization_id=$1)::int exp_months`, [tf.id])
  )[0]
const first = await counts()
console.log(first)
for (const k of ['members', 'memberships', 'payments', 'attendance', 'leads', 'metrics', 'programs', 'nutrition', 'freezes', 'expenses'])
  assert.ok(first[k] > 0, `no ${k}`)
assert.equal(first.members, 65)
assert.equal(first.archived, 2)
assert.equal(first.trainers, 3)
assert.ok(first.pay_months >= 6, 'payments should span 6+ months')
assert.ok(first.exp_months >= 6, 'expenses should span 6+ months')

// Data integrity: no membership is over-paid, receipts are unique, counters ahead of data
const [over] = await query(
  `select count(*)::int n from gym.membership_status where organization_id=$1 and paid>total`, [tf.id])
assert.equal(over.n, 0)
const [ctr] = await query(
  `select n.member_no>= (select max(member_no) from gym.members where organization_id=$1) a,
          n.receipt_no>= (select max(receipt_no) from gym.payments where organization_id=$1) b
     from gym.number_counters n where organization_id=$1`, [tf.id])
assert.ok(ctr.a && ctr.b)
const [open] = await query("select count(*)::int n from gym.attendance where organization_id=$1 and check_in>now()", [tf.id])
assert.equal(open.n, 0, 'no future check-ins')

// Re-run is idempotent in shape and still leaves All Fitness untouched
await exec(seed)
assert.deepEqual(await snapshot(af.id), afBefore, 'All Fitness changed after second seed')
const second = await counts()
for (const k of ['members', 'memberships', 'payments', 'attendance', 'leads', 'metrics', 'programs', 'nutrition', 'freezes', 'expenses', 'trainers', 'audit'])
  assert.equal(second[k], first[k], `re-run changed ${k}`)
assert.equal(second.members, 65)

// App-facing reads as the Tejaswini owner and staff
for (const who of ['tejaswiniowner', 'tejaswinistaff']) {
  await exec(`reset role; set test.uid='${sessions[who].id}'; set test.sid='${sessions[who].sid}'; set role authenticated;`)
  const [dir] = await query("select gym.directory('', 'all', 0) d")
  assert.equal(dir.d.counts.all, 63)
  assert.ok((await query('select * from gym.daily_visits')).length > 100)
  assert.ok((await query('select * from gym.monthly_collections')).length >= 6)
  assert.ok((await query('select * from gym.hourly_attendance')).length > 10)
  assert.ok((await query('select * from gym.member_nutrition_logs')).length > 0)
  assert.equal((await query('select * from gym.members where organization_id<>$1', [tf.id])).length, 0)
  const exp = await query('select * from gym.monthly_expenses')
  assert.ok(who === 'tejaswiniowner' ? exp.length >= 6 : exp.length === 0)
}
await exec('reset role')
// All Fitness owner still sees only its single pre-existing member
await exec(`set test.uid='${sessions['all-fitnessowner'].id}'; set test.sid='${sessions['all-fitnessowner'].sid}'; set role authenticated;`)
assert.equal((await query("select gym.directory('', 'all', 0) d"))[0].d.counts.all, 1)
await exec('reset role')

// Removal leaves exactly the pre-existing rows
await exec(remove)
assert.deepEqual(await snapshot(af.id), afBefore, 'All Fitness changed after remove')
const after = await counts()
assert.equal(after.members, 1)
assert.equal(after.payments, 1)
assert.equal(after.attendance, 1)
assert.equal(after.expenses, 1)
assert.equal(after.leads, 0)
assert.equal(after.trainers, 1)
console.log('tejaswini seed rehearsal passed')
