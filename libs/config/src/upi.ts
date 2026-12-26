/**
 * Pure TypeScript ISO/IEC 18004 QR Code encoder (Byte mode, EC Level M, Versions 1–10)
 * + UPI deep-link & public /pay-upi URL builder.
 * Zero external dependencies — works offline in React UI, Canvas PDF/PNG export, and Node tests.
 */

export interface UpiPaymentLinkInput {
  upiId: string
  payeeName: string
  amount?: number
  note?: string
  transactionRef?: string
  currency?: string
}

export interface PublicUpiPayUrlInput {
  upiId?: string
  payeeName?: string
  amount?: number
  refCode?: string
  memberName?: string
  memberCode?: string
  planName?: string
  dueDate?: string
  baseOrigin?: string
}

export const UPI_ID_REGEX = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9]{2,64}$/

export function isValidUpiId(upiId: string | null | undefined): boolean {
  return UPI_ID_REGEX.test((upiId ?? '').trim())
}

function buildUpiQuery({
  upiId,
  payeeName,
  amount,
  note,
  transactionRef,
  currency = 'INR',
}: UpiPaymentLinkInput): string {
  const cleanId = upiId.trim()
  const cleanPayee = payeeName.trim().slice(0, 60) || 'Fitness Club'
  const params = new URLSearchParams()
  params.set('pa', cleanId)
  params.set('pn', cleanPayee)
  const roundedAmount = typeof amount === 'number' && Number.isFinite(amount) ? Math.round(amount * 100) / 100 : 0
  if (roundedAmount >= 0.01 && roundedAmount <= 1_000_000) {
    params.set('am', roundedAmount.toFixed(2))
  }
  params.set('cu', currency || 'INR')
  if (note && note.trim()) {
    params.set('tn', note.trim().replace(/\s+/g, ' ').slice(0, 80))
  }
  if (transactionRef && transactionRef.trim()) {
    const safeRef = transactionRef.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 35)
    if (safeRef) params.set('tr', safeRef)
  }
  return params.toString()
}

export function buildUpiDeepLink(input: UpiPaymentLinkInput): string {
  return `upi://pay?${buildUpiQuery(input)}`
}

export function buildGpayDeepLink(input: UpiPaymentLinkInput): string {
  return `tez://upi/pay?${buildUpiQuery(input)}`
}

export function buildPhonePeDeepLink(input: UpiPaymentLinkInput): string {
  return `phonepe://pay?${buildUpiQuery(input)}`
}

export function buildPaytmDeepLink(input: UpiPaymentLinkInput): string {
  return `paytmmp://pay?${buildUpiQuery(input)}`
}

/**
 * Builds a clean, WhatsApp-clickable HTTPS URL pointing to this club's whitelabeled /pay-upi page.
 * WhatsApp auto-linkifies https:// URLs (unlike raw upi:// links), launching a branded Pay Now
 * screen with 1-tap GPay / PhonePe / Paytm / Any UPI buttons + scannable QR.
 */
export function buildPublicUpiPayUrl(input: PublicUpiPayUrlInput): string {
  let origin = ''
  if (input.baseOrigin && /^https?:\/\//i.test(input.baseOrigin)) {
    origin = input.baseOrigin.replace(/\/+$/, '')
  } else if (typeof window !== 'undefined' && /^https?:\/\//i.test(window.location.origin)) {
    origin = window.location.origin.replace(/\/+$/, '')
  }

  // Security: never put payee UPI ID (`pa`) or payee name (`pn`) in public URL params.
  // /pay-upi resolves the club's official UPI ID and club name exclusively from gym.catalog.
  const params = new URLSearchParams()
  const roundedAmount =
    typeof input.amount === 'number' && Number.isFinite(input.amount) ? Math.round(input.amount * 100) / 100 : 0
  if (roundedAmount >= 0.01 && roundedAmount <= 1_000_000) {
    params.set('am', Number.isInteger(roundedAmount) ? String(roundedAmount) : roundedAmount.toFixed(2))
  }
  if (input.refCode?.trim()) params.set('ref', input.refCode.trim().slice(0, 35))
  if (input.memberName?.trim()) params.set('member', input.memberName.trim().slice(0, 60))
  if (input.memberCode?.trim()) params.set('code', input.memberCode.trim().slice(0, 20))
  if (input.planName?.trim()) params.set('plan', input.planName.trim().slice(0, 60))
  if (input.dueDate?.trim()) params.set('due', input.dueDate.trim().slice(0, 20))

  const qs = params.toString()
  return `${origin}/pay-upi${qs ? `?${qs}` : ''}`
}

// ---------------------------------------------------------------------------
// ISO/IEC 18004 QR Code Encoder (Byte Mode, EC Level M, Versions 1..10)
// ---------------------------------------------------------------------------

interface QrVersionSpec {
  version: number
  size: number
  totalData: number
  ecPerBlock: number
  g1Blocks: number
  g1Data: number
  g2Blocks: number
  g2Data: number
  align: number[]
}

const VERSION_SPECS_M: QrVersionSpec[] = [
  { version: 1, size: 21, totalData: 16, ecPerBlock: 10, g1Blocks: 1, g1Data: 16, g2Blocks: 0, g2Data: 0, align: [] },
  { version: 2, size: 25, totalData: 28, ecPerBlock: 16, g1Blocks: 1, g1Data: 28, g2Blocks: 0, g2Data: 0, align: [6, 18] },
  { version: 3, size: 29, totalData: 44, ecPerBlock: 26, g1Blocks: 1, g1Data: 44, g2Blocks: 0, g2Data: 0, align: [6, 22] },
  { version: 4, size: 33, totalData: 64, ecPerBlock: 18, g1Blocks: 2, g1Data: 32, g2Blocks: 0, g2Data: 0, align: [6, 26] },
  { version: 5, size: 37, totalData: 86, ecPerBlock: 24, g1Blocks: 2, g1Data: 43, g2Blocks: 0, g2Data: 0, align: [6, 30] },
  { version: 6, size: 41, totalData: 108, ecPerBlock: 16, g1Blocks: 4, g1Data: 27, g2Blocks: 0, g2Data: 0, align: [6, 34] },
  { version: 7, size: 45, totalData: 124, ecPerBlock: 18, g1Blocks: 4, g1Data: 31, g2Blocks: 0, g2Data: 0, align: [6, 22, 38] },
  { version: 8, size: 49, totalData: 154, ecPerBlock: 22, g1Blocks: 2, g1Data: 38, g2Blocks: 2, g2Data: 39, align: [6, 24, 42] },
  { version: 9, size: 53, totalData: 182, ecPerBlock: 22, g1Blocks: 3, g1Data: 36, g2Blocks: 2, g2Data: 37, align: [6, 26, 46] },
  { version: 10, size: 57, totalData: 216, ecPerBlock: 26, g1Blocks: 4, g1Data: 43, g2Blocks: 1, g2Data: 44, align: [6, 28, 50] },
]

const VERSION_INFO_BITS: Record<number, number> = {
  7: 0x07c94,
  8: 0x085bc,
  9: 0x09a99,
  10: 0x0a4d3,
}

const GF_EXP = new Uint8Array(512)
const GF_LOG = new Uint8Array(256)
{
  let x = 1
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x
    GF_LOG[x] = i
    x <<= 1
    if (x & 0x100) x ^= 0x11d
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255]!
  }
}

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0
  return GF_EXP[GF_LOG[a]! + GF_LOG[b]!]!
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly: Uint8Array = new Uint8Array([1])
  for (let i = 0; i < degree; i += 1) {
    const next = new Uint8Array(poly.length + 1)
    const factor = GF_EXP[i]!
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j]!
      next[j + 1] ^= gfMul(poly[j]!, factor)
    }
    poly = next
  }
  return poly
}

function rsComputeEc(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGeneratorPoly(ecCount)
  const rem = new Uint8Array(ecCount)
  for (let i = 0; i < data.length; i += 1) {
    const factor = data[i]! ^ rem[0]!
    for (let j = 0; j < ecCount - 1; j += 1) rem[j] = rem[j + 1]!
    rem[ecCount - 1] = 0
    if (factor !== 0) {
      for (let j = 0; j < ecCount; j += 1) {
        rem[j] ^= gfMul(gen[j + 1]!, factor)
      }
    }
  }
  return rem
}

function computeFormatBits(mask: number): number {
  const data = (0b00 << 3) | mask // EC Level M = 00
  let rem = data << 10
  for (let i = 14; i >= 10; i -= 1) {
    if ((rem >> i) & 1) rem ^= 0x537 << (i - 10)
  }
  return ((data << 10) | rem) ^ 0x5412
}

function applyMaskBit(maskId: number, r: number, c: number): boolean {
  switch (maskId) {
    case 0:
      return (r + c) % 2 === 0
    case 1:
      return r % 2 === 0
    case 2:
      return c % 3 === 0
    case 3:
      return (r + c) % 3 === 0
    case 4:
      return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0
    case 5:
      return ((r * c) % 2) + ((r * c) % 3) === 0
    case 6:
      return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0
    case 7:
      return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0
    default:
      return false
  }
}

function writeFormatBits(grid: boolean[][], maskId: number): void {
  const n = grid.length
  const fmt = computeFormatBits(maskId)
  for (let i = 0; i < 6; i += 1) {
    const bit = ((fmt >> i) & 1) === 1
    grid[i]![8] = bit
    grid[8]![n - 1 - i] = bit
  }
  grid[7]![8] = ((fmt >> 6) & 1) === 1
  grid[8]![n - 7] = ((fmt >> 6) & 1) === 1
  grid[8]![8] = ((fmt >> 7) & 1) === 1
  grid[8]![n - 8] = ((fmt >> 7) & 1) === 1
  grid[8]![7] = ((fmt >> 8) & 1) === 1
  grid[n - 7]![8] = ((fmt >> 8) & 1) === 1
  for (let i = 9; i < 15; i += 1) {
    const bit = ((fmt >> i) & 1) === 1
    grid[8]![14 - i] = bit
    grid[n - 15 + i]![8] = bit
  }
}

function scoreQrMask(grid: boolean[][]): number {
  const n = grid.length
  let penalty = 0

  // Rule 1: 5+ consecutive same-color modules in rows or columns
  for (let i = 0; i < n; i += 1) {
    let rowRun = 1
    let colRun = 1
    for (let j = 1; j < n; j += 1) {
      if (grid[i]![j] === grid[i]![j - 1]) {
        rowRun += 1
        if (rowRun === 5) penalty += 3
        else if (rowRun > 5) penalty += 1
      } else {
        rowRun = 1
      }
      if (grid[j]![i] === grid[j - 1]![i]) {
        colRun += 1
        if (colRun === 5) penalty += 3
        else if (colRun > 5) penalty += 1
      } else {
        colRun = 1
      }
    }
  }

  // Rule 2: 2x2 same-color blocks
  for (let r = 0; r < n - 1; r += 1) {
    for (let c = 0; c < n - 1; c += 1) {
      const v = grid[r]![c]
      if (v === grid[r]![c + 1] && v === grid[r + 1]![c] && v === grid[r + 1]![c + 1]) {
        penalty += 3
      }
    }
  }

  // Rule 3: Finder-like 1:1:3:1:1 patterns (0x5d0 = 10111010000, 0x05d = 00001011101)
  for (let i = 0; i < n; i += 1) {
    let rowBits = 0
    let colBits = 0
    for (let j = 0; j < n; j += 1) {
      rowBits = ((rowBits << 1) | (grid[i]![j] ? 1 : 0)) & 0x7ff
      colBits = ((colBits << 1) | (grid[j]![i] ? 1 : 0)) & 0x7ff
      if (j >= 10) {
        if (rowBits === 0x5d0 || rowBits === 0x05d) penalty += 40
        if (colBits === 0x5d0 || colBits === 0x05d) penalty += 40
      }
    }
  }

  // Rule 4: Balance of dark vs light modules
  let dark = 0
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (grid[r]![c]) dark += 1
    }
  }
  const pct = (dark * 100) / (n * n)
  penalty += Math.floor(Math.abs(pct - 50) / 5) * 10
  return penalty
}

export function generateQrMatrix(text: string): boolean[][] {
  const bytes = new TextEncoder().encode(text)
  const spec =
    VERSION_SPECS_M.find((s) => {
      const countBits = s.version <= 9 ? 8 : 16
      return 4 + countBits + bytes.length * 8 <= s.totalData * 8
    }) ?? VERSION_SPECS_M[VERSION_SPECS_M.length - 1]!

  const countBits = spec.version <= 9 ? 8 : 16
  const maxBytes = Math.floor((spec.totalData * 8 - 4 - countBits) / 8)
  const payload = bytes.slice(0, maxBytes)

  const bits: number[] = []
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i -= 1) bits.push((val >> i) & 1)
  }
  pushBits(0b0100, 4)
  pushBits(payload.length, countBits)
  for (const b of payload) pushBits(b, 8)

  const totalBits = spec.totalData * 8
  pushBits(0, Math.min(4, totalBits - bits.length))
  while (bits.length % 8 !== 0) bits.push(0)

  const dataBytes = new Uint8Array(spec.totalData)
  for (let i = 0; i < bits.length / 8; i += 1) {
    let byte = 0
    for (let b = 0; b < 8; b += 1) byte = (byte << 1) | bits[i * 8 + b]!
    dataBytes[i] = byte
  }
  const padBytes = [0xec, 0x11]
  for (let i = bits.length / 8, p = 0; i < spec.totalData; i += 1, p = (p + 1) % 2) {
    dataBytes[i] = padBytes[p]!
  }

  const blocks: Uint8Array[] = []
  const ecBlocks: Uint8Array[] = []
  let offset = 0
  for (let i = 0; i < spec.g1Blocks; i += 1) {
    const chunk = dataBytes.slice(offset, offset + spec.g1Data)
    blocks.push(chunk)
    ecBlocks.push(rsComputeEc(chunk, spec.ecPerBlock))
    offset += spec.g1Data
  }
  for (let i = 0; i < spec.g2Blocks; i += 1) {
    const chunk = dataBytes.slice(offset, offset + spec.g2Data)
    blocks.push(chunk)
    ecBlocks.push(rsComputeEc(chunk, spec.ecPerBlock))
    offset += spec.g2Data
  }

  const finalBytes: number[] = []
  const maxBlockLen = Math.max(spec.g1Data, spec.g2Data)
  for (let i = 0; i < maxBlockLen; i += 1) {
    for (const blk of blocks) {
      if (i < blk.length) finalBytes.push(blk[i]!)
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i += 1) {
    for (const ec of ecBlocks) finalBytes.push(ec[i]!)
  }

  const n = spec.size
  const modules: boolean[][] = Array.from({ length: n }, () => Array<boolean>(n).fill(false))
  const isFunction: boolean[][] = Array.from({ length: n }, () => Array<boolean>(n).fill(false))

  const setFn = (r: number, c: number, dark: boolean) => {
    if (r < 0 || c < 0 || r >= n || c >= n) return
    modules[r]![c] = dark
    isFunction[r]![c] = true
  }

  const drawFinder = (tr: number, tc: number) => {
    for (let dr = -1; dr <= 7; dr += 1) {
      for (let dc = -1; dc <= 7; dc += 1) {
        const r = tr + dr
        const c = tc + dc
        if (r < 0 || c < 0 || r >= n || c >= n) continue
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6
        const dark =
          inOuter &&
          (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4))
        setFn(r, c, dark)
      }
    }
  }
  drawFinder(0, 0)
  drawFinder(0, n - 7)
  drawFinder(n - 7, 0)

  for (const ar of spec.align) {
    for (const ac of spec.align) {
      if (isFunction[ar]![ac]) continue
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          setFn(ar + dr, ac + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1)
        }
      }
    }
  }

  for (let i = 8; i < n - 8; i += 1) {
    if (!isFunction[6]![i]) setFn(6, i, i % 2 === 0)
    if (!isFunction[i]![6]) setFn(i, 6, i % 2 === 0)
  }

  setFn(n - 8, 8, true)
  for (let i = 0; i < 9; i += 1) {
    if (i !== 6) {
      isFunction[8]![i] = true
      isFunction[i]![8] = true
    }
  }
  for (let i = 0; i < 8; i += 1) {
    isFunction[8]![n - 1 - i] = true
    isFunction[n - 1 - i]![8] = true
  }

  const verBits = VERSION_INFO_BITS[spec.version]
  if (verBits !== undefined) {
    for (let i = 0; i < 18; i += 1) {
      const bit = ((verBits >> i) & 1) === 1
      const a = Math.floor(i / 3)
      const b = n - 11 + (i % 3)
      setFn(a, b, bit)
      setFn(b, a, bit)
    }
  }

  let bitIndex = 0
  const totalDataBits = finalBytes.length * 8
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    const upward = ((n - 1 - right) & 2) === 0
    for (let step = 0; step < n; step += 1) {
      const r = upward ? n - 1 - step : step
      for (let colOffset = 0; colOffset < 2; colOffset += 1) {
        const c = right - colOffset
        if (isFunction[r]![c]) continue
        const bit =
          bitIndex < totalDataBits ? ((finalBytes[bitIndex >> 3]! >> (7 - (bitIndex & 7))) & 1) === 1 : false
        bitIndex += 1
        modules[r]![c] = bit
      }
    }
  }

  // Evaluate all 8 ISO/IEC 18004 masks and pick the lowest-penalty pattern for best scanner reliability
  let bestGrid: boolean[][] = modules
  let bestPenalty = Number.POSITIVE_INFINITY
  for (let maskId = 0; maskId < 8; maskId += 1) {
    const candidate = modules.map((row, r) =>
      row.map((val, c) => (!isFunction[r]![c] && applyMaskBit(maskId, r, c) ? !val : val)),
    )
    writeFormatBits(candidate, maskId)
    const penalty = scoreQrMask(candidate)
    if (penalty < bestPenalty) {
      bestPenalty = penalty
      bestGrid = candidate
    }
  }

  return bestGrid
}

const SAFE_SVG_COLOR_RE = /^(?:#[0-9a-fA-F]{3,8}|[a-zA-Z]{3,20}|rgba?\([\d.,\s/%-]+\))$/

function safeSvgColor(color: string | undefined, fallback: string): string {
  const c = (color ?? '').trim()
  return SAFE_SVG_COLOR_RE.test(c) ? c : fallback
}

export function generateQrSvg(
  text: string,
  options?: { fgColor?: string; bgColor?: string; sizePx?: number; quietZone?: number },
): string {
  const fg = safeSvgColor(options?.fgColor, 'black')
  const bg = safeSvgColor(options?.bgColor, 'white')
  const rawSize = options?.sizePx
  const sizePx = typeof rawSize === 'number' && Number.isFinite(rawSize) ? Math.max(16, Math.min(4096, Math.round(rawSize))) : 200
  const rawQuiet = options?.quietZone
  const quiet = typeof rawQuiet === 'number' && Number.isFinite(rawQuiet) ? Math.max(0, Math.min(16, Math.round(rawQuiet))) : 4
  const matrix = generateQrMatrix(text)
  const n = matrix.length
  const total = n + quiet * 2
  const rects: string[] = []
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (matrix[r]![c]) {
        rects.push(`<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1"/>`)
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${sizePx}" height="${sizePx}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="${bg}"/><g fill="${fg}">${rects.join('')}</g></svg>`
}
