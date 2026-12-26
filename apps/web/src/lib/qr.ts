import { generateQrMatrix } from '../../../../libs/config/src/upi.ts'

export { generateQrMatrix as encodeQrMatrix }

export interface ParsedMemberQr {
  code: string
  idPrefix?: string
  clubSlug?: string
}

export function buildMemberQrPayload(clubSlug: string, code: string, memberId: string): string {
  return `CLUBPASS:${clubSlug}:${code}:${memberId.slice(0, 8)}`
}

/**
 * Builds a scannable HTTPS check-in URL so both native Phone Camera apps (iOS/Android)
 * and the in-app QR scanner can read the member pass. Falls back to the raw CLUBPASS
 * payload when no HTTP(S) origin is available.
 */
export function buildMemberPassQrUrl(
  clubSlug: string,
  code: string,
  memberId: string,
  baseOrigin?: string,
): string {
  let origin = ''
  if (baseOrigin && /^https?:\/\//i.test(baseOrigin)) {
    origin = baseOrigin.replace(/\/+$/, '')
  } else if (typeof window !== 'undefined' && /^https?:\/\//i.test(window.location.origin)) {
    origin = window.location.origin.replace(/\/+$/, '')
  }
  if (!origin) return buildMemberQrPayload(clubSlug, code, memberId)
  const token = `${clubSlug.trim().toLowerCase()}:${code.trim().toUpperCase()}:${memberId.slice(0, 8).toLowerCase()}`
  return `${origin}/admin/check-in?p=${token}`
}

function parseToken(candidate: string): ParsedMemberQr | null {
  const trimmed = candidate.trim()
  const structured = /^(?:CLUBPASS:)?([a-z0-9-]+):([A-Z]{2,5}-\d{4,6}):([a-f0-9]{8})$/i.exec(trimmed)
  if (structured) {
    return {
      clubSlug: structured[1]!.toLowerCase(),
      code: structured[2]!.toUpperCase(),
      idPrefix: structured[3]!.toLowerCase(),
    }
  }
  const plain = /^([A-Z]{2,5}-\d{4,6})$/i.exec(trimmed)
  if (plain) return { code: plain[1]!.toUpperCase() }
  return null
}

export function parseMemberQrPayload(raw: string, expectedOrigin?: string): ParsedMemberQr | null {
  const trimmed = raw.trim()
  if (!trimmed) return null

  const direct = parseToken(trimmed)
  if (direct) return direct

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed)
      const originRaw =
        expectedOrigin ?? (typeof window !== 'undefined' && /^https?:\/\//i.test(window.location.origin) ? window.location.origin : '')
      if (!originRaw) return null
      const allowedOrigin = new URL(originRaw).origin
      if (url.origin !== allowedOrigin) return null
      if (url.pathname !== '/admin/check-in') return null
      const param = url.searchParams.get('p') ?? url.searchParams.get('scan') ?? url.searchParams.get('code')
      if (param) return parseToken(param)
    } catch {
      return null
    }
  }
  return null
}
