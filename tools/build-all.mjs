import { readdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

const clients = readdirSync('libs/config/src/clients')
  .filter((f) => f.endsWith('.json'))
  .map((f) => f.slice(0, -5))
  .sort()

if (clients.length === 0) {
  console.error('No client configs found in libs/config/src/clients')
  process.exit(1)
}

console.log(`Building ${clients.length} club apps: ${clients.join(', ')}`)
const started = Date.now()

console.log('\n▶ Typechecking apps/web (tsc -b)...')
const tsc = spawnSync('npx', ['tsc', '-b', 'apps/web'], { stdio: 'inherit', env: process.env })
if (tsc.status !== 0) {
  process.exit(tsc.status ?? 1)
}

for (const slug of clients) {
  const t0 = Date.now()
  console.log(`\n▶ Building prod.${slug}...`)
  const res = spawnSync('npx', ['vite', 'build', 'apps/web', `--mode=prod.${slug}`], {
    stdio: 'inherit',
    env: process.env,
  })
  if (res.status !== 0) {
    console.error(`✖ Build failed for ${slug}`)
    process.exit(res.status ?? 1)
  }
  console.log(`✔ Built dist/${slug} in ${((Date.now() - t0) / 1000).toFixed(1)}s`)
}

console.log('\n▶ Verifying built bundles & cross-brand isolation...')
const verify = spawnSync('node', ['tools/verify.mjs', '--built'], { stdio: 'inherit', env: process.env })
if (verify.status !== 0) {
  process.exit(verify.status ?? 1)
}
console.log(`\n✔ All ${clients.length} club builds verified in ${((Date.now() - started) / 1000).toFixed(1)}s`)
