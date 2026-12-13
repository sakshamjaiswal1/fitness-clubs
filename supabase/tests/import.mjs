import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import { restore } from '../../tools/source.mjs'
import assert from 'node:assert/strict'
const source = restore(process.argv[2])
const db = new PGlite()
try {
  await db.exec(`create role authenticator; create role anon;create role authenticated;create role service_role bypassrls;
create schema auth;create table auth.users(id uuid primary key);
create table auth.sessions(id uuid,user_id uuid,created_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$select null::uuid$$;
create function auth.jwt() returns jsonb language sql stable as $$select '{}'::jsonb$$;`)
  for (const file of readdirSync('supabase/migrations').sort()) {
    await db.exec(readFileSync('supabase/migrations/' + file, 'utf8'))
    if (file === '20261213133732_one_time_club_import.sql') {
      await db.exec('set role service_role')
      await db.query('select gym.initial_import($1)', [source])
      await db.exec('reset role')
    }
  }
  assert.equal(
    (
      await db.query(
        "select count(*)::int n from gym.members m join gym.organizations o on m.organization_id=o.id where o.slug='tejaswini'",
      )
    ).rows[0].n,
    0,
  )
  for (const [table, original] of Object.entries(source)) {
    const { rows } = await db.query(
      'select * from gym.' +
        table +
        " where organization_id=(select id from gym.organizations where slug='all-fitness')",
    )
    assert.equal(rows.length, original.length)
    for (const row of original) {
      const copy = rows.find((r) => table === 'settings' || r.id === row.id)
      for (const [field, value] of Object.entries(row)) {
        if (table === 'settings' && field === 'id') continue
        const saved = copy[field]
        const equal = saved instanceof Date ? saved.valueOf() === Date.parse(value) : value === saved
        if (!equal) throw Error(table + '.' + field + ' mismatch')
      }
    }
    console.log(table, rows.length, 'verified')
  }
  console.log('All source fields and financial checks verified')
} catch (e) {
  console.error('Import failed', e.code ?? e.message?.split(' ').slice(0, 2).join(' '), e.position ?? '')
  process.exitCode = 1
} finally {
  await db.close()
}
