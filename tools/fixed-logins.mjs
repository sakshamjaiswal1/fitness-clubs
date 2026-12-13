import { admin, ops } from './target.mjs'
import { emails } from './logins.mjs'
import { randomInt } from 'node:crypto'
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

const file = '.env.handoff/club-logins.txt'
const pending = file + '.pending'
const lookup = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 })
if (lookup.error) throw Error('Cannot list reserved accounts')
const accounts = Object.entries(emails).map(([id, email]) => {
  const user = lookup.data.users.find((u) => u.app_metadata.club_login === id)
  if (
    !user ||
    ![email, id.toLowerCase() + '@clubs.invalid'].includes(user.email) ||
    lookup.data.users.some((u) => u.email === email && u.id !== user.id)
  )
    throw Error('Identity conflict for ' + id)
  return { user, email }
})
mkdirSync('.env.handoff', { recursive: true, mode: 0o700 })
const changing = accounts.some(({ user, email }) => user.email !== email)
if (!existsSync(pending) && (changing || !existsSync(file))) {
  if (!changing && accounts.some(({ user }) => user.last_sign_in_at))
    throw Error('Refusing to overwrite existing logins')
  const words =
    'River Maple Coral Tiger Honey Panda Berry Lemon Mango Lotus Cedar Cloud Swift Eagle Sunny Ocean Hazel Stone Robin Bloom Peach Cedar Tulip Olive'.split(
      ' ',
    )
  const pick = () => words[randomInt(words.length)]
  const rows = accounts.map(({ email }) => email + '  ' + pick() + pick() + '#' + randomInt(1000, 10000))
  writeFileSync(pending, rows.join('\n') + '\n', { flag: 'wx', mode: 0o600 })
}
const source = existsSync(pending) ? pending : file
const passwords = new Map(
  readFileSync(source, 'utf8')
    .trim()
    .split('\n')
    .map((row) => row.split(/\s+/)),
)
for (const { user, email } of accounts) {
  const password = passwords.get(email)
  if (!password) throw Error('Missing password for ' + email)
  if (source === pending && (user.email !== email || !user.last_sign_in_at)) {
    const { error } = await admin.auth.admin.updateUserById(user.id, { email, email_confirm: true, password })
    if (error) throw Error('Update failed for ' + email + ' ' + error.code)
  }
  const client = createClient(ops.SUPABASE_URL, ops.SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data, error } = await client.auth.signInWithPassword({ email, password })
  if (error || data.user.id !== user.id) throw Error('Sign-in failed for ' + email + ' ' + error?.code)
  const result = await client.auth.signOut({ scope: 'local' })
  if (result.error) throw Error('Sign-out failed')
  console.log(email, 'verified')
}
if (source === pending) renameSync(pending, file)
