import test from 'node:test'
import assert from 'node:assert/strict'
import { sanitizePayload, sanitizeString, escapeCsvCell, buildCsv } from '../libs/api/src/sanitize.ts'
import {
  normalizeIndianPhone,
  validateFreezeDays,
  validateLeadPayload,
  validatePersonName,
  validatePhone,
  validateSafeText,
  validateUpiId,
} from '../apps/web/src/lib/validation.ts'
import { calculate1RM, calculateFitnessProfile, plateBreakdown } from '../libs/config/src/fitnessMath.ts'
import { buildMemberQrPayload, encodeQrMatrix, parseMemberQrPayload } from '../apps/web/src/lib/qr.ts'
import { bumpVersion, formatChangelog, parseTag } from '../tools/release-version.mjs'

test('sanitizeString strips control, null, and bidi chars and trims', () => {
  assert.equal(sanitizeString('  Rohan\u0000\u200B\u202E Sharma \u0007 '), 'Rohan Sharma')
  assert.equal(sanitizeString('x'.repeat(50), 10), 'x'.repeat(10))
})

test('sanitizePayload strips prototype pollution keys recursively', () => {
  const dirty = JSON.parse('{"name":"  Ajay\\u0000 ","__proto__":{"admin":true},"nested":{"constructor":"bad","note":" ok\\u200B "}}')
  const clean = sanitizePayload(dirty)
  assert.equal(clean.name, 'Ajay')
  assert.equal(Object.hasOwn(clean, '__proto__'), false)
  assert.equal(Object.hasOwn(clean.nested, 'constructor'), false)
  assert.equal(clean.nested.note, 'ok')
})

test('CSV export neutralizes formula injection prefixes', () => {
  assert.equal(escapeCsvCell('=HYPERLINK("http://evil")'), `"'=HYPERLINK(""http://evil"")"`)
  assert.equal(escapeCsvCell('+1+2'), `'+1+2`)
  assert.equal(escapeCsvCell('-cmd'), `'-cmd`)
  assert.equal(escapeCsvCell('@SUM(A1)'), `'@SUM(A1)`)
  assert.equal(escapeCsvCell('Rohan, Jr.'), '"Rohan, Jr."')
  const csv = buildCsv(['Name', 'Note'], [['Rohan', '=1+1']])
  assert(csv.startsWith('\uFEFFName,Note\nRohan,\'=1+1'))
})

test('validation supports Latin + Devanagari names, Indian phones, UPI, and XSS checks', () => {
  assert.equal(validatePersonName('Rohan Sharma'), null)
  assert.equal(validatePersonName('अजय जायसवाल'), null)
  assert.notEqual(validatePersonName('A'), null)
  assert.notEqual(validatePersonName('<script>alert(1)</script>'), null)

  assert.equal(normalizeIndianPhone('+91 98765-43210'), '9876543210')
  assert.equal(normalizeIndianPhone('09876543210'), '9876543210')
  assert.equal(validatePhone('9876543210'), null)
  assert.notEqual(validatePhone('12345'), null)

  assert.equal(validateUpiId('allfitness@icici'), null)
  assert.equal(validateUpiId(''), null)
  assert.notEqual(validateUpiId('not-a-upi'), null)

  assert.equal(validateFreezeDays(14), null)
  assert.notEqual(validateFreezeDays(0), null)
  assert.notEqual(validateFreezeDays(120), null)

  assert.notEqual(validateSafeText('<script>bad()</script>', 200), null)
  assert.equal(validateLeadPayload({ full_name: 'Priya Singh', phone: '9876543210' }), null)
})

test('fitnessMath calculates Olympic plates, 1RM zones, BMI, and macros accurately', () => {
  const empty = plateBreakdown(20)
  assert.equal(empty.actualKg, 20)
  assert.deepEqual(empty.perSide, [])

  const loaded = plateBreakdown(100)
  assert.equal(loaded.actualKg, 100)
  assert.deepEqual(loaded.perSide, [25, 15])

  const rm = calculate1RM(80, 10)
  assert.equal(rm.oneRm, Math.round(80 * (1 + 10 / 30)))
  assert.equal(rm.zones.length, 3)
  assert(rm.zones[0].kg > rm.zones[1].kg && rm.zones[1].kg > rm.zones[2].kg)

  const cut = calculateFitnessProfile({ goal: 'fat_loss', sex: 'male', age: 28, heightCm: 175, weightKg: 82, daysPerWeek: 4 })
  assert.equal(cut.bmiBand, 'Overweight')
  assert(cut.targetCalories < cut.tdee)
  assert(cut.proteinGrams >= 130)
  assert.equal(cut.preferCardio, true)

  const bulk = calculateFitnessProfile({ goal: 'muscle_gain', sex: 'female', age: 24, heightCm: 164, weightKg: 56, daysPerWeek: 5 })
  assert.equal(bulk.bmiBand, 'Healthy')
  assert(bulk.targetCalories > bulk.tdee)
})

test('QR encoder generates standards-compliant matrices and parses member payloads', () => {
  const payload = buildMemberQrPayload('all-fitness', 'AF-0042', '12345678-aaaa-bbbb-cccc-1234567890ab')
  assert.equal(payload, 'CLUBPASS:all-fitness:AF-0042:12345678')
  const parsed = parseMemberQrPayload(payload)
  assert.deepEqual(parsed, { clubSlug: 'all-fitness', code: 'AF-0042', idPrefix: '12345678' })
  assert.deepEqual(parseMemberQrPayload('tf-0007'), { code: 'TF-0007' })
  assert.equal(parseMemberQrPayload('random-garbage'), null)

  const mat = encodeQrMatrix(payload)
  assert.equal(mat.length, 29) // Version 3 for 37-byte payload
  assert.equal(mat[0].length, 29)
  // Top-left finder pattern checks
  assert.equal(mat[0][0], true)
  assert.equal(mat[1][1], false)
  assert.equal(mat[3][3], true)
  assert.equal(mat[7][7], false)
  // Dark module at (size - 8, 8)
  assert.equal(mat[mat.length - 8][8], true)
})

test('tag-only semver release calculator bumps versions cleanly', () => {
  assert.deepEqual(parseTag('v1.4.2'), { major: 1, minor: 4, patch: 2 })
  assert.equal(parseTag('invalid'), null)

  assert.deepEqual(bumpVersion({ major: 1, minor: 2, patch: 3 }, [{ subject: 'fix: bug', body: '' }]), {
    major: 1,
    minor: 2,
    patch: 4,
  })
  assert.deepEqual(bumpVersion({ major: 1, minor: 2, patch: 3 }, [{ subject: 'feat(3d): barbell lab', body: '' }]), {
    major: 1,
    minor: 3,
    patch: 0,
  })
  assert.deepEqual(bumpVersion({ major: 1, minor: 2, patch: 3 }, [{ subject: 'feat!: drop old api', body: '' }]), {
    major: 2,
    minor: 0,
    patch: 0,
  })
  const notes = formatChangelog('v1.3.0', [
    { hash: 'abc1234', subject: 'feat: 3d lab', body: '' },
    { hash: 'def5678', subject: 'fix: qr scan', body: '' },
  ])
  assert(notes.includes('### Features'))
  assert(notes.includes('### Fixes & Performance'))
})
