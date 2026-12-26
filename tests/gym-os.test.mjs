import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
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
import { parseRupeeInt, sanitizeRupeeInput } from '../libs/config/src/money.ts'
import {
  DEFAULT_SHIFT_POLICY,
  formatClock12,
  getSessionShiftInfo,
  isSessionPastAutoCheckout,
  validateShiftPolicy,
} from '../libs/config/src/attendanceShift.ts'
import jsQR from 'jsqr'
import { buildMemberPassQrUrl, buildMemberQrPayload, encodeQrMatrix, parseMemberQrPayload } from '../apps/web/src/lib/qr.ts'
import {
  buildGpayDeepLink,
  buildPaytmDeepLink,
  buildPhonePeDeepLink,
  buildPublicUpiPayUrl,
  buildUpiDeepLink,
  generateQrMatrix,
  generateQrSvg,
  isValidUpiId,
} from '../libs/config/src/upi.ts'
import {
  MAX_CLUB_REELS,
  canonicalInstagramReelUrl,
  extractInstagramReelCode,
  formatReelDate,
  instagramProfileUrl,
  instagramReelsTabUrl,
  isSafeMediaUrl,
  isValidBeholdFeedUrl,
  normalizeInstagramHandle,
  sanitizeClubReels,
  validateInstagramHandle,
} from '../libs/config/src/instagram.ts'
import { jpegBytesToPdf, jpegPagesToPdf } from '../libs/config/src/pdfWriter.ts'
import {
  calculateDailyNutritionTargets,
  INDIAN_FOODS,
  macroPct,
  scaleFoodToEntry,
  searchIndianFoods,
  sumLoggedFoods,
} from '../libs/config/src/nutritionEngine.ts'
import {
  estimateWalkingBurnKcal,
  EXERCISE_LIBRARY,
  EXERCISE_MODELS,
  EXERCISE_VIDEOS,
  formatExerciseLine,
  INDIAN_RECIPES,
  inferExerciseAnimation,
  inferExerciseDetails,
  inferExerciseModelId,
  inferExerciseVideo,
  programCoverImage,
  searchExercises,
  stepsToKm,
  WALKING_PLANS,
} from '../libs/config/src/exerciseAndRecipeLibrary.ts'
import {
  DB_LIMITS,
  getQuotaStatus,
  memberPlanLimitForKind,
  templateLimitForKind,
} from '../libs/config/src/dbLimits.ts'
import {
  SUPPLEMENT_GUIDES,
  SUPPLEMENT_SAFETY_CHECKLIST,
  SUPPLEMENT_STACKS,
  SUPPLEMENT_TIER_LABELS,
} from '../libs/config/src/supplementLibrary.ts'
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

test('CSV export neutralizes formula injection prefixes including CR/LF and leading spaces', () => {
  assert.equal(escapeCsvCell('=HYPERLINK("http://evil")'), `"'=HYPERLINK(""http://evil"")"`)
  assert.equal(escapeCsvCell('+1+2'), `'+1+2`)
  assert.equal(escapeCsvCell('-cmd'), `'-cmd`)
  assert.equal(escapeCsvCell('@SUM(A1)'), `'@SUM(A1)`)
  assert.equal(escapeCsvCell('\r=SUM(1,1)'), `"'` + '\n' + `=SUM(1,1)"`)
  assert.equal(escapeCsvCell('\n=SUM(1,1)'), `"'` + '\n' + `=SUM(1,1)"`)
  assert.equal(escapeCsvCell(' =SUM(1,1)'), `"' =SUM(1,1)"`)
  assert.equal(escapeCsvCell('\t+1'), `'\t+1`)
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
  assert.notEqual(validateSafeText('<img src=x onerror=alert(1)>', 200), null)
  assert.notEqual(validateSafeText('<svg onload=alert(1)>', 200), null)
  assert.equal(validateSafeText('Regular workout note: 3x10 bench press @ 60kg', 200), null)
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

  // NaN / Infinity safety
  assert.equal(plateBreakdown(Number.NaN).actualKg, 20)
  const nanRm = calculate1RM(Number.NaN, Number.NaN)
  assert(Number.isFinite(nanRm.oneRm) && nanRm.zones.every((z) => Number.isFinite(z.kg)))
  const nanProf = calculateFitnessProfile({
    goal: 'fat_loss',
    sex: 'male',
    age: Number.NaN,
    heightCm: Number.NaN,
    weightKg: Number.POSITIVE_INFINITY,
    daysPerWeek: Number.NaN,
  })
  assert(Number.isFinite(nanProf.bmi) && Number.isFinite(nanProf.bmr) && Number.isFinite(nanProf.targetCalories))
})

function decodeMatrixWithJsQr(matrix, quiet = 4, scale = 4) {
  const n = matrix.length
  const total = (n + quiet * 2) * scale
  const rgba = new Uint8ClampedArray(total * total * 4)
  rgba.fill(255)
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (!matrix[r][c]) continue
      for (let dy = 0; dy < scale; dy += 1) {
        for (let dx = 0; dx < scale; dx += 1) {
          const idx = (((r + quiet) * scale + dy) * total + ((c + quiet) * scale + dx)) * 4
          rgba[idx] = 0
          rgba[idx + 1] = 0
          rgba[idx + 2] = 0
          rgba[idx + 3] = 255
        }
      }
    }
  }
  return jsQR(rgba, total, total)?.data ?? null
}

test('QR encoder generates standards-compliant matrices and parses member payloads', () => {
  const payload = buildMemberQrPayload('all-fitness', 'AF-0042', '12345678-aaaa-bbbb-cccc-1234567890ab')
  assert.equal(payload, 'CLUBPASS:all-fitness:AF-0042:12345678')
  const parsed = parseMemberQrPayload(payload)
  assert.deepEqual(parsed, { clubSlug: 'all-fitness', code: 'AF-0042', idPrefix: '12345678' })
  assert.deepEqual(parseMemberQrPayload('tf-0007'), { code: 'TF-0007' })
  assert.equal(parseMemberQrPayload('random-garbage'), null)

  // Scannable HTTPS check-in URL works with both native Phone Camera and in-app QR parser
  const passUrl = buildMemberPassQrUrl(
    'tejaswini',
    'TF-0015',
    'da28e150-aaaa-bbbb-cccc-1234567890ab',
    'https://tejaswinifitness.shiftold.in/',
  )
  assert.equal(passUrl, 'https://tejaswinifitness.shiftold.in/admin/check-in?p=tejaswini:TF-0015:da28e150')
  assert.deepEqual(parseMemberQrPayload(passUrl, 'https://tejaswinifitness.shiftold.in'), {
    clubSlug: 'tejaswini',
    code: 'TF-0015',
    idPrefix: 'da28e150',
  })
  // Cross-origin URLs and wrong paths are rejected by the QR parser
  assert.equal(parseMemberQrPayload(passUrl, 'https://allfitness.shiftold.in'), null)
  assert.equal(
    parseMemberQrPayload(
      'https://tejaswinifitness.shiftold.in/pay-upi?p=tejaswini:TF-0015:da28e150',
      'https://tejaswinifitness.shiftold.in',
    ),
    null,
  )
  // Legacy ?scan=CLUBPASS:... links on same origin also parse cleanly
  assert.deepEqual(
    parseMemberQrPayload(
      'https://allfitnessclub.in/admin/check-in?scan=CLUBPASS:all-fitness:AF-0042:12345678',
      'https://allfitnessclub.in',
    ),
    { clubSlug: 'all-fitness', code: 'AF-0042', idPrefix: '12345678' },
  )
  // Without an HTTP(S) origin (Node / SSR), falls back to CLUBPASS payload
  assert.equal(
    buildMemberPassQrUrl('tejaswini', 'TF-0015', 'da28e150-aaaa-bbbb-cccc-1234567890ab'),
    'CLUBPASS:tejaswini:TF-0015:da28e150',
  )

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

  // Real-world independent QR decoder (jsQR) round-trip across versions 1..9
  assert.equal(decodeMatrixWithJsQr(encodeQrMatrix('Hello, world!')), 'Hello, world!')
  assert.equal(decodeMatrixWithJsQr(mat), payload)
  assert.equal(decodeMatrixWithJsQr(encodeQrMatrix(passUrl)), passUrl)
  const longUpi =
    'upi://pay?pa=allfitnesshealthclub.official@okhdfcbank&pn=All%20Fitness%20Health%20Club&am=4800.00&cu=INR&tn=AF-0124%20Renewal&tr=AF0124'
  assert.equal(decodeMatrixWithJsQr(encodeQrMatrix(longUpi)), longUpi)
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

test('attendanceShift classifies IST morning/evening/late shifts and validates shift order', () => {
  assert.equal(formatClock12('11:00'), '11:00 AM')
  assert.equal(formatClock12('12:00'), '12:00 PM')
  assert.equal(formatClock12('22:30:00'), '10:30 PM')

  // Morning check-in strictly before 11:00 AM IST -> 12:00 PM IST
  const morning = getSessionShiftInfo('2026-12-16T08:15:00+05:30', DEFAULT_SHIFT_POLICY)
  assert.equal(morning.shift, 'morning')
  assert.equal(morning.autoCheckoutAt, '2026-12-16T12:00:00+05:30')
  assert.equal(morning.autoCheckoutLabel, '12:00 PM')
  assert.equal(isSessionPastAutoCheckout('2026-12-16T08:15:00+05:30', DEFAULT_SHIFT_POLICY, Date.parse('2026-12-16T11:59:59+05:30')), false)
  assert.equal(isSessionPastAutoCheckout('2026-12-16T08:15:00+05:30', DEFAULT_SHIFT_POLICY, Date.parse('2026-12-16T12:00:00+05:30')), true)

  // Boundary: 10:59:59 IST is still morning; 11:00:00 IST is evening
  assert.equal(getSessionShiftInfo('2026-12-16T10:59:59+05:30').shift, 'morning')
  const atEleven = getSessionShiftInfo('2026-12-16T11:00:00+05:30')
  assert.equal(atEleven.shift, 'evening')
  assert.equal(atEleven.autoCheckoutAt, '2026-12-16T22:30:00+05:30')
  assert.equal(atEleven.autoCheckoutLabel, '10:30 PM')

  // Evening check-in -> 10:30 PM IST
  const evening = getSessionShiftInfo('2026-12-16T18:45:00+05:30')
  assert.equal(evening.shift, 'evening')
  assert.equal(evening.autoCheckoutAt, '2026-12-16T22:30:00+05:30')
  assert.equal(isSessionPastAutoCheckout('2026-12-16T18:45:00+05:30', DEFAULT_SHIFT_POLICY, Date.parse('2026-12-16T22:29:59+05:30')), false)
  assert.equal(isSessionPastAutoCheckout('2026-12-16T18:45:00+05:30', DEFAULT_SHIFT_POLICY, Date.parse('2026-12-16T22:30:00+05:30')), true)

  // Late check-in after 10:30 PM -> 23:59:59 IST
  const late = getSessionShiftInfo('2026-12-16T22:45:00+05:30')
  assert.equal(late.shift, 'late')
  assert.equal(late.autoCheckoutAt, '2026-12-16T23:59:59+05:30')

  // Invalid timestamps never throw RangeError
  assert.equal(getSessionShiftInfo('').autoCheckoutAt, '')
  assert.equal(getSessionShiftInfo('not-a-date').autoCheckoutAt, '')
  assert.equal(isSessionPastAutoCheckout(''), false)

  // Validation
  assert.equal(validateShiftPolicy(DEFAULT_SHIFT_POLICY), null)
  assert.notEqual(validateShiftPolicy({ morning_cutoff: '12:00', morning_checkout: '12:00', close_time: '22:30' }), null)
  assert.notEqual(validateShiftPolicy({ morning_cutoff: '11:00', morning_checkout: '23:00', close_time: '22:30' }), null)
  assert.notEqual(validateShiftPolicy({ morning_cutoff: 'bad', morning_checkout: '12:00', close_time: '22:30' }), null)
})

test('UPI deep links, public /pay-upi URLs, and Versions 1-10 QR matrices work for long payloads', () => {
  assert.equal(isValidUpiId('tejaswini.fitness@upi'), true)
  assert.equal(isValidUpiId('9355771777@pytes'), true)
  assert.equal(isValidUpiId('javascript:alert(1)'), false)
  assert.equal(isValidUpiId('not-a-vpa'), false)

  const input = {
    upiId: 'tejaswini.fitness@upi',
    payeeName: 'Tejaswini Fitness',
    amount: 2400,
    note: 'TF-0008 Ananya Joshi Complete 3 months',
    transactionRef: 'TF-0008-FEE',
  }
  const upi = buildUpiDeepLink(input)
  assert(upi.startsWith('upi://pay?'))
  assert(upi.includes('pa=tejaswini.fitness%40upi'))
  assert(upi.includes('am=2400.00'))
  assert(upi.includes('cu=INR'))
  assert(upi.includes('tr=TF-0008-FEE'))
  assert(buildGpayDeepLink(input).startsWith('tez://upi/pay?'))
  assert(buildPhonePeDeepLink(input).startsWith('phonepe://pay?'))
  assert(buildPaytmDeepLink(input).startsWith('paytmmp://pay?'))

  const payUrl = buildPublicUpiPayUrl({
    upiId: 'tejaswini.fitness@upi',
    payeeName: 'Tejaswini Fitness',
    amount: 2400,
    refCode: 'TF-0008-FEE',
    memberName: 'Ananya Joshi',
    memberCode: 'TF-0008',
    planName: 'Complete',
    dueDate: '2026-12-20',
    baseOrigin: 'https://tejaswini.shiftold.in/',
  })
  assert(payUrl.startsWith('https://tejaswini.shiftold.in/pay-upi?'))
  assert(payUrl.includes('am=2400'))
  assert(payUrl.includes('member=Ananya+Joshi'))
  // P0-1: /pay-upi URLs must never embed spoofable pa/pn query parameters
  assert.equal(payUrl.includes('pa='), false)
  assert.equal(payUrl.includes('pn='), false)
  assert.equal(payUrl.includes('vpa='), false)

  // Long UPI URI (~160 bytes) uses Version 8..10 cleanly without truncating or throwing
  const longUpi = buildUpiDeepLink({
    upiId: 'allfitnesshealthclub.official@okhdfcbank',
    payeeName: 'All Fitness Health Club Shaktifarm',
    amount: 4800,
    note: 'AF-0124 Vikram Singh Bisht Complete Cardio and Strength 6 months renewal',
    transactionRef: 'AF-0124-RENEWAL-2026',
  })
  assert(longUpi.length > 150)
  const longMat = generateQrMatrix(longUpi)
  assert(longMat.length >= 45 && longMat.length <= 57)
  assert.equal(longMat[0][0], true)
  assert.equal(longMat[longMat.length - 8][8], true)

  // Sub-paise amounts (< 0.01) must never emit am=0.00
  const tinyUpi = buildUpiDeepLink({ upiId: 'a@icici', payeeName: 'Gym', amount: 0.001 })
  assert.equal(tinyUpi.includes('am='), false)
  assert.equal(buildPublicUpiPayUrl({ amount: 0.001, baseOrigin: 'https://tejaswini.shiftold.in' }).includes('am='), false)
  assert(buildUpiDeepLink({ upiId: 'a@icici', payeeName: 'Gym', amount: 499.5 }).includes('am=499.50'))

  const svg = generateQrSvg(upi, { sizePx: 220 })
  assert(svg.startsWith('<svg '))
  assert(svg.includes('width="220"'))
  // Unsafe SVG color attributes are rejected and fall back safely
  const safeSvg = generateQrSvg(upi, { fgColor: '" onload="alert(1)', bgColor: '"><script>' })
  assert.equal(safeSvg.includes('onload'), false)
  assert.equal(safeSvg.includes('<script'), false)
  assert(safeSvg.includes('fill="white"') && safeSvg.includes('fill="black"'))
})

test('pdfWriter produces a standards-compliant PDF 1.4 binary with exact xref offsets', () => {
  const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0xff, 0xd9])
  const pdf = jpegBytesToPdf(fakeJpeg, 1240, 1754, {
    title: 'Tejaswini Fitness Fee Bill (Test)',
    author: 'Tejaswini Fitness',
  })
  const text = new TextDecoder('latin1').decode(pdf)
  assert(text.startsWith('%PDF-1.4\n'))
  assert(text.includes('/Subtype /Image /Width 1240 /Height 1754'))
  assert(text.includes('/Filter /DCTDecode /Length 12'))
  assert(text.includes('/Title (Tejaswini Fitness Fee Bill \\(Test\\))'))
  assert(text.trimEnd().endsWith('%%EOF'))

  // Verify xref table points to actual object headers in the byte stream
  const startXrefMatch = /startxref\n(\d+)\n%%EOF/.exec(text)
  assert(startXrefMatch, 'startxref offset present')
  const xrefPos = Number(startXrefMatch[1])
  assert.equal(text.slice(xrefPos, xrefPos + 4), 'xref')
  const objOffsets = [...text.slice(xrefPos).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]))
  assert.equal(objOffsets.length, 6)
  objOffsets.forEach((off, idx) => {
    assert(text.slice(off, off + 10).startsWith(`${idx + 1} 0 obj`), `Object ${idx + 1} offset mismatch`)
  })

  // Multi-page PDF verification (2 pages -> 9 objects + /Count 2)
  const multi = jpegPagesToPdf(
    [
      { jpegBytes: fakeJpeg, widthPx: 1240, heightPx: 1754 },
      { jpegBytes: fakeJpeg, widthPx: 1240, heightPx: 1754 },
    ],
    { title: '6-Day PPL Split', author: 'All Fitness' },
  )
  const multiText = new TextDecoder('latin1').decode(multi)
  assert(multiText.includes('/Kids [3 0 R 6 0 R] /Count 2'))
  const mStart = /startxref\n(\d+)\n%%EOF/.exec(multiText)
  assert(mStart)
  const mOffsets = [...multiText.slice(Number(mStart[1])).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]))
  assert.equal(mOffsets.length, 9)
  mOffsets.forEach((off, idx) => {
    assert(multiText.slice(off, off + 10).startsWith(`${idx + 1} 0 obj`), `Multi-page object ${idx + 1} offset mismatch`)
  })
})

test('nutritionEngine provides Indian local food database, Hindi search, macro totals, and TDEE targets', () => {
  assert(INDIAN_FOODS.length >= 40, 'Should provide 40+ Indian local foods')
  const paneerHits = searchIndianFoods('पनीर', 'veg')
  assert(paneerHits.length >= 1)
  assert(paneerHits.every((f) => f.diet === 'veg'))
  assert.equal(searchIndianFoods('chicken', 'veg').length, 0)
  assert(searchIndianFoods('chicken', 'non_veg').length >= 2)

  const paneer = INDIAN_FOODS.find((f) => f.id === 'paneer-100')
  const roti = INDIAN_FOODS.find((f) => f.id === 'roti-wheat')
  assert(paneer && roti)
  const entries = [scaleFoodToEntry(paneer, 'Lunch', 1.5), scaleFoodToEntry(roti, 'Lunch', 2)]
  const totals = sumLoggedFoods(entries)
  assert.equal(totals.kcal, Math.round(paneer.kcal * 1.5) + roti.kcal * 2)
  assert.equal(totals.protein_g, Math.round(paneer.protein_g * 1.5) + roti.protein_g * 2)

  const cut = calculateDailyNutritionTargets({
    weightKg: 78,
    heightCm: 175,
    age: 28,
    sex: 'male',
    goal: 'fat_loss',
    daysPerWeek: 5,
  })
  const bulk = calculateDailyNutritionTargets({
    weightKg: 78,
    heightCm: 175,
    age: 28,
    sex: 'male',
    goal: 'muscle_gain',
    daysPerWeek: 5,
  })
  assert(cut.target_kcal < bulk.target_kcal)
  assert(cut.target_protein_g >= 150)
  assert(cut.target_water_l >= 3.5)
  assert.equal(macroPct(100, 200), 50)
  assert.equal(macroPct(300, 200), 100)
  assert.equal(macroPct(Number.NaN, 100), 0)
  assert.equal(macroPct(50, Number.NaN), 0)
  const nanEntry = scaleFoodToEntry(paneer, 'Lunch', Number.NaN)
  assert.equal(nanEntry.serving.includes('NaN'), false)
  assert(Number.isFinite(nanEntry.kcal))
})

test('exerciseAndRecipeLibrary maps exercises to 3D animations, recipes, and walking burn math', () => {
  assert(EXERCISE_LIBRARY.length >= 35, 'Should provide 35+ structured exercises')
  assert(INDIAN_RECIPES.length >= 10, 'Should provide 10+ authentic Indian fitness recipes')
  assert(WALKING_PLANS.length >= 6, 'Should provide 6+ walking and daily step protocols')

  assert.equal(inferExerciseAnimation('Barbell Back Squat — 4 × 8'), 'squat')
  assert.equal(inferExerciseAnimation('Incline Dumbbell Bench Press'), 'bench')
  assert.equal(inferExerciseAnimation('Romanian Deadlift (RDL) — 3 × 10'), 'deadlift')
  assert.equal(inferExerciseAnimation('Wide-Grip Lat Pulldown'), 'pulldown')
  assert.equal(inferExerciseAnimation('Seated Cable Row — 4 × 12'), 'row')
  assert.equal(inferExerciseAnimation('Standing Overhead Press'), 'ohp')
  assert.equal(inferExerciseAnimation('EZ-Bar Bicep Curl'), 'curl')
  assert.equal(inferExerciseAnimation('Bulgarian Split Squat / Walking Lunges'), 'lunge')
  assert.equal(inferExerciseAnimation('Forearm Plank Hold — 3 × 60s'), 'plank')
  assert.equal(inferExerciseAnimation('12-3-30 Incline Treadmill Walk'), 'walk')

  const details = inferExerciseDetails('Barbell Back Squat — 4 × 8 · Rest 150s')
  assert.equal(details.anim, 'squat')
  assert.equal(details.modelId, 'back_squat')
  assert.equal(details.modelUrl, '/models/exercises/back_squat.glb')
  assert.equal(details.thumbUrl, '/models/thumbs/back_squat.png')
  assert.equal(details.muscleGroup, 'Legs')
  assert(details.cue.length > 10)

  // Verify all 19 open-source GLB models and Cycles studio thumbnails exist on disk
  const models = Object.values(EXERCISE_MODELS)
  assert(models.length >= 19)
  for (const m of models) {
    assert(existsSync(`apps/web/public${m.modelUrl}`), `Missing GLB: ${m.modelUrl}`)
    assert(existsSync(`apps/web/public${m.thumbUrl}`), `Missing thumb: ${m.thumbUrl}`)
  }
  assert.equal(inferExerciseModelId('Romanian Deadlift (RDL)'), 'romanian_deadlift')
  assert.equal(inferExerciseModelId('Dumbbell Hammer Curls'), 'hammer_curl')
  assert.equal(inferExerciseModelId('Seated Dumbbell Shoulder Press'), 'dumbbell_shoulder_press')
  assert.equal(inferExerciseModelId('12-3-30 Incline Treadmill Walk'), 'walk')
  assert.equal(inferExerciseModelId('Zone-2 Treadmill Jog'), 'run')
  assert.equal(inferExerciseModelId('Kettlebell Swing'), 'kettlebell_swing')

  assert.equal(programCoverImage('diet', 'Desi Veg Cut'), '/images/foods/paneer_bhurji.jpg')
  assert.equal(programCoverImage('diet', 'Eggetarian Recomp'), '/images/foods/egg_bhurji.jpg')
  assert.equal(programCoverImage('diet', 'Non-Veg High Protein'), '/images/foods/tandoori_chicken.jpg')
  assert.equal(programCoverImage('workout', '12-3-30 Walk & Fat Loss'), '/images/cardio.jpg')

  // Verify all 13 open-source exercise videos, 44 Indian food photos, and 10 recipe photos exist on disk
  const videos = Object.values(EXERCISE_VIDEOS)
  assert(videos.length >= 13)
  for (const v of videos) {
    assert(existsSync(`apps/web/public${v.videoUrl}`), `Missing video: ${v.videoUrl}`)
  }
  for (const f of INDIAN_FOODS) {
    assert(f.image.startsWith('/images/foods/'), `Food ${f.id} missing /images/foods/ photo`)
    assert(existsSync(`apps/web/public${f.image}`), `Missing food photo: ${f.image}`)
  }
  for (const r of INDIAN_RECIPES) {
    assert(r.image.startsWith('/images/foods/'), `Recipe ${r.id} missing /images/foods/ photo`)
    assert(existsSync(`apps/web/public${r.image}`), `Missing recipe photo: ${r.image}`)
    assert(r.hindiTitle && r.hindiTitle.length > 2, `Recipe ${r.id} missing hindiTitle`)
    assert(Array.isArray(r.hindiIngredients) && r.hindiIngredients.length === r.ingredients.length, `Recipe ${r.id} missing full hindiIngredients`)
    assert(Array.isArray(r.hindiSteps) && r.hindiSteps.length === r.steps.length, `Recipe ${r.id} missing full hindiSteps`)
    assert(r.hindiCoachTip && r.hindiCoachTip.length > 5, `Recipe ${r.id} missing hindiCoachTip`)
  }
  for (const w of WALKING_PLANS) {
    assert(w.hindiTitle && w.hindiTitle.length > 2, `Walking plan ${w.id} missing hindiTitle`)
    assert(Array.isArray(w.hindiSchedule) && w.hindiSchedule.length === w.schedule.length, `Walking plan ${w.id} missing full hindiSchedule`)
    assert(Array.isArray(w.hindiCoachTips) && w.hindiCoachTips.length === w.coachTips.length, `Walking plan ${w.id} missing full hindiCoachTips`)
  }
  for (const ex of EXERCISE_LIBRARY) {
    assert(ex.hindiName && ex.hindiName.length > 2, `Exercise ${ex.id} missing hindiName`)
    assert(ex.hindiCue && ex.hindiCue.length > 5, `Exercise ${ex.id} missing hindiCue`)
  }
  assert.equal(inferExerciseVideo('Barbell Bench Press').id, 'bench_press')
  assert.equal(inferExerciseVideo('Wide-Grip Lat Pulldown').id, 'lat_pulldown')
  assert.equal(inferExerciseVideo('Incline Dumbbell Press').id, 'incline_press')
  assert.equal(searchExercises('squat', 'Legs').length >= 2, true)
  assert.equal(formatExerciseLine({ name: 'Lat Pulldown', sets: 4, reps: '10', rest: '75s' }), 'Lat Pulldown — 4 × 10 · Rest 75s')

  // Walking physics
  assert.equal(stepsToKm(10000), 7.6)
  const flatBurn = estimateWalkingBurnKcal(10000, 70, 0)
  const inclineBurn = estimateWalkingBurnKcal(10000, 70, 12)
  assert.equal(flatBurn, 400)
  assert(inclineBurn > flatBurn * 1.5, '12% incline should burn substantially more calories than flat ground')
})

test('dbLimits computes cost-guard quotas and near-limit / at-limit flags accurately', () => {
  assert.equal(DB_LIMITS.workoutTemplatesPerClub, 15)
  assert.equal(DB_LIMITS.dietTemplatesPerClub, 15)
  assert.equal(DB_LIMITS.trainersPerClub, 10)
  assert.equal(DB_LIMITS.memberWorkoutsPerMember, 3)
  assert.equal(DB_LIMITS.memberDietsPerMember, 3)
  assert.equal(DB_LIMITS.scheduleBlocksPerPlan, 14)
  assert.equal(DB_LIMITS.mealsPerDailyLog, 25)
  assert.equal(templateLimitForKind('workout'), 15)
  assert.equal(templateLimitForKind('diet'), 15)
  assert.equal(memberPlanLimitForKind('workout'), 3)
  assert.equal(memberPlanLimitForKind('diet'), 3)

  const ok = getQuotaStatus(5, 10)
  assert.equal(ok.pct, 50)
  assert.equal(ok.remaining, 5)
  assert.equal(ok.nearLimit, false)
  assert.equal(ok.atLimit, false)

  const near = getQuotaStatus(8, 10)
  assert.equal(near.nearLimit, true)
  assert.equal(near.atLimit, false)

  const full = getQuotaStatus(15, 15)
  assert.equal(full.remaining, 0)
  assert.equal(full.nearLimit, false)
  assert.equal(full.atLimit, true)
})

test('supplementLibrary provides bilingual EN+Hindi guides, stacks, safety checklist, and valid cover photos', () => {
  assert(SUPPLEMENT_GUIDES.length >= 8, 'Should provide 8+ supplement guides')
  assert(SUPPLEMENT_STACKS.length >= 4, 'Should provide 4+ goal stacks')
  assert(SUPPLEMENT_SAFETY_CHECKLIST.length >= 5, 'Should provide 5+ FSSAI safety checks')
  assert.equal(Object.keys(SUPPLEMENT_TIER_LABELS).length, 3)

  for (const g of SUPPLEMENT_GUIDES) {
    assert(g.image.startsWith('/images/foods/'), `Supplement ${g.id} missing /images/foods/ cover`)
    assert(existsSync(`apps/web/public${g.image}`), `Missing supplement cover photo: ${g.image}`)
    assert(g.hindiTitle.length > 2, `Supplement ${g.id} missing hindiTitle`)
    assert(g.hindiDosage.length > 2, `Supplement ${g.id} missing hindiDosage`)
    assert(g.hindiTiming.length > 2, `Supplement ${g.id} missing hindiTiming`)
    assert(g.hindiSummary.length > 10, `Supplement ${g.id} missing hindiSummary`)
    assert.equal(g.hindiBenefits.length, g.benefits.length, `Supplement ${g.id} hindiBenefits length mismatch`)
    assert.equal(g.hindiCautions.length, g.cautions.length, `Supplement ${g.id} hindiCautions length mismatch`)
    assert(g.hindiDesiFoodSwap.length > 5, `Supplement ${g.id} missing hindiDesiFoodSwap`)
  }

  for (const st of SUPPLEMENT_STACKS) {
    assert(st.image.startsWith('/images/foods/'), `Stack ${st.id} missing /images/foods/ cover`)
    assert(existsSync(`apps/web/public${st.image}`), `Missing stack cover photo: ${st.image}`)
    assert(st.hindiTitle.length > 2, `Stack ${st.id} missing hindiTitle`)
    assert(st.items.length >= 2, `Stack ${st.id} must have at least 2 items`)
    assert.equal(st.hindiCoachTips.length, st.coachTips.length, `Stack ${st.id} hindiCoachTips length mismatch`)
  }

  for (const check of SUPPLEMENT_SAFETY_CHECKLIST) {
    assert(check.title.length > 3 && check.hindiTitle.length > 3)
    assert(check.detail.length > 10 && check.hindiDetail.length > 10)
  }
})

test('instagram helpers normalize handles, parse reel URLs, and sanitize club reels safely', () => {
  assert.equal(normalizeInstagramHandle('@vickysardar2551'), 'vickysardar2551')
  assert.equal(normalizeInstagramHandle('https://www.instagram.com/vickysardar2551/?hl=en'), 'vickysardar2551')
  assert.equal(normalizeInstagramHandle('instagram.com/vickysardar2551/'), 'vickysardar2551')
  assert.equal(normalizeInstagramHandle('   '), '')

  assert.equal(validateInstagramHandle(''), null)
  assert.equal(validateInstagramHandle('@vickysardar2551'), null)
  assert.notEqual(validateInstagramHandle('bad handle with spaces!'), null)
  assert.equal(instagramProfileUrl('@vickysardar2551'), 'https://www.instagram.com/vickysardar2551/')
  assert.equal(instagramReelsTabUrl('vickysardar2551'), 'https://www.instagram.com/vickysardar2551/reels/')

  assert.equal(extractInstagramReelCode('https://www.instagram.com/reel/C8xYz123AbC/?igsh=xyz'), 'C8xYz123AbC')
  assert.equal(extractInstagramReelCode('https://instagram.com/reels/D9aBc456XyZ/'), 'D9aBc456XyZ')
  assert.equal(canonicalInstagramReelUrl('https://www.instagram.com/p/C8xYz123AbC/'), 'https://www.instagram.com/reel/C8xYz123AbC/')
  assert.equal(canonicalInstagramReelUrl('https://evil.example/reel/C8xYz123AbC/'), '')

  assert.equal(isSafeMediaUrl('https://abc.supabase.co/storage/v1/object/public/club-media/a.mp4', 'video'), true)
  assert.equal(isSafeMediaUrl('/reels/intro.mp4', 'video'), true)
  assert.equal(isSafeMediaUrl('//evil.example/a.mp4', 'video'), false)
  assert.equal(isSafeMediaUrl('//evil.example/a.jpg', 'poster'), false)
  assert.equal(isSafeMediaUrl('https://evil.example/a.mp4', 'video'), false)
  assert.equal(isSafeMediaUrl('https://cdn.example/poster.jpg', 'poster'), true)
  assert.equal(isSafeMediaUrl('javascript:alert(1)'), false)
  assert.equal(isSafeMediaUrl('data:text/html,<script>'), false)

  assert.equal(formatReelDate('2025-07-09'), '09 JULY 2025')
  assert.equal(formatReelDate('2025-06-27'), '27 JUNE 2025')
  assert.equal(formatReelDate('2026-02-31'), '')
  assert.equal(formatReelDate('2026-02-29'), '')
  assert.equal(formatReelDate('2024-02-29'), '29 FEBRUARY 2024')
  assert.equal(formatReelDate('invalid'), '')
  assert.equal(isValidBeholdFeedUrl('https://feeds.behold.so/AbCdEf123456'), true)
  assert.equal(isValidBeholdFeedUrl('https://evil.example/AbCdEf123456'), false)

  const cleaned = sanitizeClubReels([
    {
      id: 'ok-1',
      title: 'Deadlift PR',
      tag: 'PR',
      postedOn: '2025-07-09',
      source: 'instagram',
      externalId: 'ig123',
      hidden: true,
      videoUrl: 'https://abc.supabase.co/storage/v1/object/public/club-media/a.mp4',
      instagramUrl: 'https://www.instagram.com/reel/C8xYz123AbC/',
    },
    { id: 'bad-host', title: 'Off-host video', videoUrl: 'https://evil.example/a.mp4' },
    { id: 'bad-proto-rel', title: 'Protocol relative', videoUrl: '//evil.example/a.mp4' },
    { id: 'bad-js', title: 'XSS', videoUrl: 'javascript:alert(1)' },
    { id: 'empty', title: 'No links' },
    ...Array.from({ length: 10 }, (_, i) => ({
      id: `extra-${i}`,
      title: `Reel ${i}`,
      instagramUrl: `https://www.instagram.com/reel/Code1234${i}/`,
    })),
  ])
  assert.equal(cleaned.length, MAX_CLUB_REELS)
  assert.equal(cleaned[0].id, 'ok-1')
  assert.equal(cleaned[0].postedOn, '2025-07-09')
  assert.equal(cleaned[0].source, 'instagram')
  assert.equal(cleaned[0].externalId, 'ig123')
  assert.equal(cleaned[0].hidden, true)
  assert(!cleaned.some((r) => ['bad-js', 'bad-host', 'bad-proto-rel', 'empty'].includes(r.id)))
})

test('rupee input helpers prevent 100x inflation on decimal pastes', () => {
  assert.equal(sanitizeRupeeInput('1,500.00'), '1500.00')
  assert.equal(sanitizeRupeeInput('₹ 2,499.60'), '2499.60')
  assert.equal(sanitizeRupeeInput('1,50,000.999'), '150000.99')
  assert.equal(parseRupeeInt('1,500.00'), 1500)
  assert.equal(parseRupeeInt('₹ 2,499.60'), 2500)
  assert.equal(parseRupeeInt('1500'), 1500)
  assert.equal(parseRupeeInt('-500'), 0)
  assert.equal(parseRupeeInt('abc'), 0)
  assert.equal(parseRupeeInt(''), 0)
})
