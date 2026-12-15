import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const issues = []

function walk(dir) {
  const out = []
  if (!existsSync(dir)) return out
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name.startsWith('.')) continue
    const full = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...walk(full))
    else if (/\.(ts|tsx|js|mjs|css)$/.test(entry.name)) out.push(full)
  }
  return out
}

const forbiddenPatterns = [
  { name: 'dangerouslySetInnerHTML', re: /\bdangerouslySetInnerHTML\b/ },
  { name: 'innerHTML assignment', re: /\.innerHTML\s*=/ },
  { name: 'document.write', re: /\bdocument\.write\s*\(/ },
  { name: 'eval()', re: /\beval\s*\(/ },
  { name: 'new Function', re: /\bnew\s+Function\s*\(/ },
  { name: 'javascript: URL', re: /['"`]\s*javascript:/i },
  { name: 'hardcoded JWT / secret', re: /eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.[A-Za-z0-9_-]{20,}/ },
  { name: 'hardcoded Stripe/Google secret', re: /\b(?:sk_live_|AIza[0-9A-Za-z_-]{30,})\b/ },
]

for (const root of ['apps/web/src', 'libs']) {
  for (const file of walk(root)) {
    const content = readFileSync(file, 'utf8')
    for (const rule of forbiddenPatterns) {
      if (rule.re.test(content)) {
        issues.push(`${file}: matched forbidden pattern "${rule.name}"`)
      }
    }
  }
}

// Verify Supabase client enforces payload sanitization
const supabaseSrc = readFileSync('libs/api/src/supabase.ts', 'utf8')
if (!supabaseSrc.includes('sanitizePayload')) {
  issues.push('libs/api/src/supabase.ts must sanitize payloads via sanitizePayload')
}

// Verify Vercel HTTP security headers
const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'))
const headerEntries = (vercel.headers ?? []).flatMap((h) => h.headers ?? [])
const headerMap = new Map(headerEntries.map((h) => [h.key.toLowerCase(), h.value]))
const requiredHeaders = [
  'content-security-policy',
  'x-content-type-options',
  'x-frame-options',
  'referrer-policy',
  'permissions-policy',
  'strict-transport-security',
]
for (const key of requiredHeaders) {
  if (!headerMap.has(key)) {
    issues.push(`vercel.json is missing required HTTP security header: ${key}`)
  }
}

// Verify raw colors remain banned in apps/web/src and libs/modules/src
for (const dir of ['apps/web/src', 'libs/modules/src']) {
  for (const file of walk(dir)) {
    if (file.endsWith('.test.ts')) continue
    const content = readFileSync(file, 'utf8')
    if (/#[\da-f]{3,8}\b|\b(?:rgb|hsl)a?\(/i.test(content)) {
      issues.push(`${file}: raw color detected outside libs/theme/src`)
    }
  }
}

assert.equal(issues.length, 0, 'Security audit failed:\n- ' + issues.join('\n- '))
console.log('Security & hygiene scan passed (0 issues across apps/web/src, libs, and vercel.json)')
