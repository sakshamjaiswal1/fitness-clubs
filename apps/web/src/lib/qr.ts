import { generateQrMatrix } from '../../../../libs/config/src/upi.ts'

export { generateQrMatrix as encodeQrMatrix }

export function buildMemberQrPayload(clubSlug: string, code: string, memberId: string): string {
  return `CLUBPASS:${clubSlug}:${code}:${memberId.slice(0, 8)}`
}

export function parseMemberQrPayload(raw: string): { code: string; idPrefix?: string; clubSlug?: string } | null {
  const trimmed = raw.trim()
  const structured = /^CLUBPASS:([a-z0-9-]+):([A-Z]{2,5}-\d{4,6}):([a-f0-9]{8})$/i.exec(trimmed)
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
