import assert from 'node:assert/strict'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
const read = (file) => readFileSync(file, 'utf8')
const clients = readdirSync('libs/config/src/clients')
  .filter((f) => f.endsWith('.json'))
  .map((file) => ({
    id: file.slice(0, -5),
    ...JSON.parse(read('libs/config/src/clients/' + file)),
  }))
assert.equal(new Set(clients.map((c) => c.prefix)).size, clients.length, 'Member prefixes must be unique')
let keys
for (const club of clients) {
  const theme = 'libs/theme/src/clients/' + club.id
  const css = read(theme + '/brand.css')
  const tokens = css.match(/--[\w-]+(?=:)/g).sort()
  keys ??= tokens
  assert.deepEqual(tokens, keys, club.id + ' theme contract')
  const extraFiles = Object.values(club.extraPhotos ?? {}).map((p) => p.file)
  for (const file of [club.logo, club.icon, club.cover, 'campaign.jpg', ...extraFiles])
    assert(existsSync(theme + '/' + file), file)
  assert.deepEqual(
    [...club.design.order].sort(),
    ['gallery', 'lab', 'plans', 'reels', 'services', 'ticker', 'visit', 'why', 'zones'],
  )
  assert(['studio', 'arena'].includes(club.design.layout))
  assert(club.services.length > 0)
  if (club.coaching) assert(existsSync('apps/web/public' + club.coaching.image))
  assert.equal(club.benefits.length, 4)
  for (const img of [`/images/${club.hero}.jpg`, ...club.services.map((s) => s.img)])
    assert(existsSync('apps/web/public' + img), img)
  assert(!club.whatsapp || /^\d{10,15}$/.test(club.whatsapp), 'Invalid WhatsApp number')
  assert(club.plans.every((plan) => Number.isInteger(plan.monthly) && plan.monthly > 0))
  if (process.argv.includes('--built')) {
    const root = 'dist/' + club.id
    const files = readdirSync(root, { recursive: true })
    assert.deepEqual(
      files.filter((f) => f.endsWith('.html')),
      ['index.html'],
    )
    assert(read(root + '/index.html').includes(club.name))
    assert(read(root + '/_redirects').includes('/index.html 200'))
    for (const asset of [club.logo, club.icon, club.cover, 'campaign.jpg', ...extraFiles])
      assert(existsSync(root + '/' + asset), root + '/' + asset)
    const data = files
      .filter((f) => /\.(html|js|css)$/.test(f))
      .map((f) => read(root + '/' + f))
      .join('\n')
    assert(data.includes('/admin'))
    for (const other of clients.filter((c) => c.id !== club.id)) {
      for (const value of [other.shortName, other.email, other.whatsapp, other.instagramHandle].filter(Boolean))
        assert(!data.includes(value), club.id + ' contains ' + other.id + ' data')
      for (const otherPhoto of Object.values(other.extraPhotos ?? {}).map((p) => p.file))
        assert(!existsSync(root + '/' + otherPhoto), club.id + ' contains ' + other.id + ' asset ' + otherPhoto)
    }
  }
  console.log(club.id, 'passed')
}
for (const dir of ['apps/web/src', 'libs/modules/src']) {
  for (const f of readdirSync(dir, { recursive: true }).filter((f) => /\.(tsx?|css)$/.test(f)))
    assert.doesNotMatch(read(dir + '/' + f), /#[\da-f]{3,8}\b|\b(?:rgb|hsl)a?\(/i, f + ' needs a color token')
}
