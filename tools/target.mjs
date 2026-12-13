import { parseEnv } from 'node:util'
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
const env = (f) => parseEnv(readFileSync(f, 'utf8'))
export const ops = env('.env.ops')
const url = ops.SUPABASE_URL
if (
  !ops.SUPABASE_SECRET_KEY ||
  url !== env('.env').VITE_SUPABASE_URL ||
  url === env('.env.lucky').SUPABASE_URL ||
  !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url)
)
  throw Error('Unverified target')
export const admin = createClient(url, ops.SUPABASE_SECRET_KEY, {
  db: { schema: 'gym' },
  auth: { persistSession: false, autoRefreshToken: false },
})
