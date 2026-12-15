/**
 * Standards-compliant ISO/IEC 18004 QR Code encoder (Byte mode, ECC Level L, Versions 1–6).
 * Pure TypeScript with zero external dependencies — produces scannable QR matrices for
 * member digital ID passes and front-desk camera check-in.
 */

const VERSIONS = [
  { version: 1, size: 21, totalCodewords: 26, ecCodewords: 7, dataCap: 17, align: [] as number[] },
  { version: 2, size: 25, totalCodewords: 44, ecCodewords: 10, dataCap: 32, align: [6, 18] },
  { version: 3, size: 29, totalCodewords: 70, ecCodewords: 15, dataCap: 53, align: [6, 22] },
  { version: 4, size: 33, totalCodewords: 100, ecCodewords: 20, dataCap: 78, align: [6, 26] },
  { version: 5, size: 37, totalCodewords: 134, ecCodewords: 26, dataCap: 106, align: [6, 30] },
  { version: 6, size: 41, totalCodewords: 172, ecCodewords: 36, dataCap: 134, align: [6, 34] },
]

// GF(256) exp/log tables with primitive polynomial 0x11d
const GF_EXP = new Uint8Array(512)
const GF_LOG = new Uint8Array(256)
{
  let x = 1
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x
    GF_LOG[x] = i
    x <<= 1
    if (x & 0x100) x ^= 0x11d
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255]!
}

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0
  return GF_EXP[GF_LOG[a]! + GF_LOG[b]!]!
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly: Uint8Array = new Uint8Array([1])
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1)
    const root = GF_EXP[i]!
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j]!
      next[j + 1] ^= gfMul(poly[j]!, root)
    }
    poly = next
  }
  return poly
}

function rsRemainder(data: Uint8Array, ecLen: number): Uint8Array {
  const gen = rsGeneratorPoly(ecLen)
  const rem = new Uint8Array(ecLen)
  for (let i = 0; i < data.length; i++) {
    const factor = data[i]! ^ rem[0]!
    for (let j = 0; j < ecLen - 1; j++) rem[j] = rem[j + 1]!
    rem[ecLen - 1] = 0
    if (factor !== 0) {
      for (let j = 0; j < ecLen; j++) {
        rem[j] ^= gfMul(gen[j + 1]!, factor)
      }
    }
  }
  return rem
}

/** 15-bit format info for ECC Level L (01) and Mask 0 (000) -> 0x77c4 */
const FORMAT_L_MASK0 = 0x77c4

export function encodeQrMatrix(text: string): boolean[][] {
  const bytes = new TextEncoder().encode(text)
  const spec = VERSIONS.find((v) => bytes.length <= v.dataCap)
  if (!spec) throw new Error('QR payload too long (max 134 bytes)')

  const dataCount = spec.totalCodewords - spec.ecCodewords
  const bits: number[] = []
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1)
  }

  // Mode indicator 0100 (Byte), length (8 bits for v1..v6), payload bytes, terminator
  pushBits(0b0100, 4)
  pushBits(bytes.length, 8)
  for (const b of bytes) pushBits(b, 8)
  pushBits(0, Math.min(4, dataCount * 8 - bits.length))
  while (bits.length % 8 !== 0) bits.push(0)

  const dataCodewords = new Uint8Array(dataCount)
  for (let i = 0; i < bits.length / 8; i++) {
    let val = 0
    for (let b = 0; b < 8; b++) val = (val << 1) | bits[i * 8 + b]!
    dataCodewords[i] = val
  }
  const padBytes = [0xec, 0x11]
  for (let i = bits.length / 8, p = 0; i < dataCount; i++, p++) {
    dataCodewords[i] = padBytes[p & 1]!
  }

  // Version 1–5 Level L uses 1 EC block; Version 6 Level L uses 2 equal blocks (68+18 each)
  const blocks = spec.version === 6 ? 2 : 1
  const blockDataLen = dataCount / blocks
  const blockEcLen = spec.ecCodewords / blocks
  const dataBlocks: Uint8Array[] = []
  const ecBlocks: Uint8Array[] = []
  for (let b = 0; b < blocks; b++) {
    const slice = dataCodewords.slice(b * blockDataLen, (b + 1) * blockDataLen)
    dataBlocks.push(slice)
    ecBlocks.push(rsRemainder(slice, blockEcLen))
  }

  const finalCodewords: number[] = []
  for (let i = 0; i < blockDataLen; i++) {
    for (let b = 0; b < blocks; b++) finalCodewords.push(dataBlocks[b]![i]!)
  }
  for (let i = 0; i < blockEcLen; i++) {
    for (let b = 0; b < blocks; b++) finalCodewords.push(ecBlocks[b]![i]!)
  }

  const size = spec.size
  const mat: boolean[][] = Array.from({ length: size }, () => Array<boolean>(size).fill(false))
  const reserved: boolean[][] = Array.from({ length: size }, () => Array<boolean>(size).fill(false))

  const setModule = (r: number, c: number, dark: boolean) => {
    if (r < 0 || r >= size || c < 0 || c >= size) return
    mat[r]![c] = dark
    reserved[r]![c] = true
  }

  // Finder patterns + separators
  const drawFinder = (r0: number, c0: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr
        const c = c0 + dc
        if (r < 0 || r >= size || c < 0 || c >= size) continue
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6
        const border = dr === 0 || dr === 6 || dc === 0 || dc === 6
        const inner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4
        setModule(r, c, inOuter && (border || inner))
      }
    }
  }
  drawFinder(0, 0)
  drawFinder(0, size - 7)
  drawFinder(size - 7, 0)

  // Alignment patterns
  for (const ar of spec.align) {
    for (const ac of spec.align) {
      if (reserved[ar]![ac]) continue
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc))
          setModule(ar + dr, ac + dc, dist !== 1)
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    if (!reserved[6]![i]) setModule(6, i, i % 2 === 0)
    if (!reserved[i]![6]) setModule(i, 6, i % 2 === 0)
  }

  // Dark module & reserve format info positions
  setModule(size - 8, 8, true)
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      reserved[8]![i] = true
      reserved[i]![8] = true
    }
  }
  for (let i = size - 8; i < size; i++) {
    reserved[8]![i] = true
    reserved[i]![8] = true
  }

  // Place data bits in upward/downward 2-column zig-zag with Mask 0 ((r + c) % 2 === 0)
  const stream: number[] = []
  for (const cw of finalCodewords) {
    for (let b = 7; b >= 0; b--) stream.push((cw >> b) & 1)
  }

  let bitIdx = 0
  let up = true
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col--
    for (let step = 0; step < size; step++) {
      const r = up ? size - 1 - step : step
      for (let dx = 0; dx < 2; dx++) {
        const c = col - dx
        if (reserved[r]![c]) continue
        const bit = bitIdx < stream.length ? stream[bitIdx++]! : 0
        const masked = (r + c) % 2 === 0 ? bit ^ 1 : bit
        mat[r]![c] = masked === 1
      }
    }
    up = !up
  }

  // Write format bits (Level L, Mask 0)
  const fmtBits = Array.from({ length: 15 }, (_, i) => ((FORMAT_L_MASK0 >> i) & 1) === 1)
  const coordsA: [number, number][] = [
    [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
    [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  ]
  const coordsB: [number, number][] = [
    [size - 1, 8], [size - 2, 8], [size - 3, 8], [size - 4, 8], [size - 5, 8], [size - 6, 8], [size - 7, 8],
    [8, size - 8], [8, size - 7], [8, size - 6], [8, size - 5], [8, size - 4], [8, size - 3], [8, size - 2], [8, size - 1],
  ]
  for (let i = 0; i < 15; i++) {
    const bit = fmtBits[14 - i]!
    const [r1, c1] = coordsA[i]!
    const [r2, c2] = coordsB[i]!
    mat[r1]![c1] = bit
    mat[r2]![c2] = bit
  }

  return mat
}

export function buildMemberQrPayload(clubSlug: string, code: string, memberId: string): string {
  return `CLUBPASS:${clubSlug}:${code}:${memberId.slice(0, 8)}`
}

export function parseMemberQrPayload(raw: string): { code: string; idPrefix?: string; clubSlug?: string } | null {
  const trimmed = raw.trim()
  const structured = /^CLUBPASS:([a-z0-9-]+):([A-Z]{2,5}-\d{4,6}):([a-f0-9]{8})$/i.exec(trimmed)
  if (structured) {
    return { clubSlug: structured[1]!.toLowerCase(), code: structured[2]!.toUpperCase(), idPrefix: structured[3]!.toLowerCase() }
  }
  const plain = /^([A-Z]{2,5}-\d{4,6})$/i.exec(trimmed)
  if (plain) return { code: plain[1]!.toUpperCase() }
  return null
}
