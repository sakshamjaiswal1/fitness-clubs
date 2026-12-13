import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto'
export const read = (f) => parseEnv(readFileSync(f, 'utf8'))
const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = read('.env.lucky')
if (
  !key ||
  url !== read('.env.lucky').VITE_SUPABASE_URL ||
  url === read('.env').VITE_SUPABASE_URL ||
  !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url)
)
  throw Error('Source mismatch')
export const tables = ['settings', 'plans', 'members', 'memberships', 'payments', 'attendance']
export async function snapshot() {
  return Object.fromEntries(
    await Promise.all(
      tables.map(async (table) => {
        const rows = []
        let total
        do {
          const r = await fetch(url + '/rest/v1/' + table + '?select=*&order=id&offset=' + rows.length + '&limit=500', {
            redirect: 'error',
            headers: { apikey: key, 'Accept-Profile': 'gym', Prefer: 'count=exact' },
          })
          if (!r.ok) throw Error('Cannot read ' + table + ' ' + r.status)
          total = Number(r.headers.get('content-range')?.split('/')[1])
          const page = await r.json()
          if (!Number.isSafeInteger(total) || (!page.length && rows.length < total)) throw Error('Incomplete ' + table)
          rows.push(...page)
        } while (rows.length < total)
        if (rows.length !== total) throw Error('Count mismatch')
        return [table, rows]
      }),
    ),
  )
}
export function backup(data) {
  const salt = randomBytes(16),
    iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', scryptSync(key, salt, 32), iv)
  const bytes = Buffer.concat([cipher.update(JSON.stringify(data)), cipher.final()])
  const file = '.env.backups/all-fitness-' + Date.now() + '.enc'
  mkdirSync('.env.backups', { recursive: true, mode: 0o700 })
  writeFileSync(file, Buffer.concat([salt, iv, cipher.getAuthTag(), bytes]), { flag: 'wx', mode: 0o600 })
  if (JSON.stringify(restore(file)) !== JSON.stringify(data)) throw Error('Backup verification failed')
  return file
}
export function restore(file) {
  const b = readFileSync(file)
  const decipher = createDecipheriv('aes-256-gcm', scryptSync(key, b.subarray(0, 16), 32), b.subarray(16, 28))
  decipher.setAuthTag(b.subarray(28, 44))
  return JSON.parse(Buffer.concat([decipher.update(b.subarray(44)), decipher.final()]).toString())
}
