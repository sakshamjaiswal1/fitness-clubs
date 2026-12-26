export const MAX_CLUB_REELS = 6
export const MAX_REEL_UPLOAD_BYTES = 25 * 1024 * 1024 // 25 MB

export type ClubReelSource = 'manual' | 'instagram'
export type InstagramSyncProvider = 'behold' | 'meta_graph'

export interface ClubReel {
  id: string
  title: string
  tag?: string
  postedOn?: string
  videoUrl?: string
  posterUrl?: string
  instagramUrl?: string
  source?: ClubReelSource
  externalId?: string
  hidden?: boolean
}

export interface InstagramSyncStatus {
  connected: boolean
  provider: InstagramSyncProvider | null
  last_synced_at: string | null
  last_error: string
  synced_count: number
}

const HANDLE_RE = /^[A-Za-z0-9._]{1,30}$/
const REEL_URL_RE = /^(?:https?:\/\/)?(?:www\.)?instagram\.com\/(?:reel|reels|p)\/([A-Za-z0-9_-]{5,40})(?:\/|\?|$)/i
const PROFILE_URL_RE = /^(?:https?:\/\/)?(?:www\.)?instagram\.com\/([A-Za-z0-9._]{1,30})(?:\/|\?|$)/i
const RAW_CODE_RE = /^[A-Za-z0-9_-]{8,24}$/
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const BEHOLD_FEED_RE = /^https:\/\/feeds\.behold\.so\/[A-Za-z0-9_-]{8,64}\/?$/

const MONTH_NAMES = [
  'JANUARY',
  'FEBRUARY',
  'MARCH',
  'APRIL',
  'MAY',
  'JUNE',
  'JULY',
  'AUGUST',
  'SEPTEMBER',
  'OCTOBER',
  'NOVEMBER',
  'DECEMBER',
] as const

/**
 * Formats an ISO date ("2025-07-09") into the editorial reel stamp ("09 JULY 2025").
 */
export function formatReelDate(iso: string | null | undefined): string {
  if (!iso || !ISO_DATE_RE.test(iso)) return ''
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || m < 1 || m > 12 || d < 1 || d > 31) return ''
  const dt = new Date(Date.UTC(y, m - 1, d))
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return ''
  return `${String(d).padStart(2, '0')} ${MONTH_NAMES[m - 1]} ${y}`
}

export function isValidBeholdFeedUrl(raw: string | null | undefined): boolean {
  return BEHOLD_FEED_RE.test((raw ?? '').trim())
}

/**
 * Accepts "@vickysardar2551", "vickysardar2551", or "https://www.instagram.com/vickysardar2551/"
 * and normalizes to a clean Instagram handle without "@".
 */
export function normalizeInstagramHandle(raw: string | null | undefined): string {
  const trimmed = (raw ?? '').trim()
  if (!trimmed) return ''

  const profileMatch = PROFILE_URL_RE.exec(trimmed)
  if (profileMatch) {
    const candidate = profileMatch[1]
    if (!['reel', 'reels', 'p', 'explore', 'stories'].includes(candidate.toLowerCase())) {
      return candidate
    }
  }

  const withoutDomain = trimmed
    .replace(/^(?:https?:\/\/)?(?:www\.)?instagram\.com\//i, '')
    .replace(/^@+/, '')
    .split(/[/?#]/)[0]
    .trim()

  return withoutDomain
}

export function isValidInstagramHandle(raw: string | null | undefined): boolean {
  const norm = normalizeInstagramHandle(raw)
  return norm === '' || HANDLE_RE.test(norm)
}

export function validateInstagramHandle(raw: string | null | undefined): string | null {
  const trimmed = (raw ?? '').trim()
  if (!trimmed) return null
  const norm = normalizeInstagramHandle(trimmed)
  if (!norm || !HANDLE_RE.test(norm)) {
    return 'Enter a valid Instagram username (letters, numbers, dots or underscores, max 30 chars)'
  }
  return null
}

export function instagramProfileUrl(raw: string | null | undefined): string {
  const handle = normalizeInstagramHandle(raw)
  if (!handle || !HANDLE_RE.test(handle)) return ''
  return `https://www.instagram.com/${handle}/`
}

export function instagramReelsTabUrl(raw: string | null | undefined): string {
  const handle = normalizeInstagramHandle(raw)
  if (!handle || !HANDLE_RE.test(handle)) return ''
  return `https://www.instagram.com/${handle}/reels/`
}

export function extractInstagramReelCode(raw: string | null | undefined): string | null {
  const trimmed = (raw ?? '').trim()
  if (!trimmed) return null
  const match = REEL_URL_RE.exec(trimmed)
  if (match) return match[1]
  if (RAW_CODE_RE.test(trimmed)) return trimmed
  return null
}

export function canonicalInstagramReelUrl(raw: string | null | undefined): string {
  const code = extractInstagramReelCode(raw)
  if (!code) return ''
  return `https://www.instagram.com/reel/${code}/`
}

export function isSafeMediaUrl(raw: string | null | undefined, kind: 'video' | 'poster' = 'poster'): boolean {
  const v = (raw ?? '').trim()
  if (!v) return true
  if (v.length > 500) return false
  if (/[<>\s]|javascript:/i.test(v)) return false
  // Disallow protocol-relative URLs (//evil.example/...)
  if (v.startsWith('//')) return false
  if (v.startsWith('/')) return true
  try {
    const u = new URL(v)
    if (u.protocol !== 'https:' || u.username || u.password) return false
    if (kind === 'video') {
      // Align with CSP media-src ('self' blob: https://*.supabase.co)
      return /^[a-z0-9-]+\.supabase\.co$/i.test(u.hostname)
    }
    return true
  } catch {
    return false
  }
}

export function sanitizeClubReels(value: unknown): ClubReel[] {
  if (!Array.isArray(value)) return []
  const out: ClubReel[] = []
  for (const item of value) {
    if (out.length >= MAX_CLUB_REELS) break
    if (!item || typeof item !== 'object') continue
    const r = item as Partial<ClubReel>
    const id = typeof r.id === 'string' ? r.id.trim().slice(0, 48) : ''
    const title = typeof r.title === 'string' ? r.title.trim().slice(0, 80) : ''
    const tag = typeof r.tag === 'string' ? r.tag.trim().slice(0, 28) : undefined
    const postedOn = typeof r.postedOn === 'string' && ISO_DATE_RE.test(r.postedOn.trim()) ? r.postedOn.trim() : undefined
    const videoUrl = typeof r.videoUrl === 'string' ? r.videoUrl.trim() : ''
    const posterUrl = typeof r.posterUrl === 'string' ? r.posterUrl.trim() : ''
    const instagramUrl = typeof r.instagramUrl === 'string' ? canonicalInstagramReelUrl(r.instagramUrl) : ''
    const source = r.source === 'manual' || r.source === 'instagram' ? r.source : undefined
    const externalId = typeof r.externalId === 'string' ? r.externalId.trim().slice(0, 80) : undefined
    const hidden = typeof r.hidden === 'boolean' ? r.hidden : undefined
    if (!id) continue
    if (!videoUrl && !instagramUrl) continue
    if (!isSafeMediaUrl(videoUrl, 'video') || !isSafeMediaUrl(posterUrl, 'poster')) continue
    const clean: ClubReel = { id, title }
    if (tag) clean.tag = tag
    if (postedOn) clean.postedOn = postedOn
    if (videoUrl) clean.videoUrl = videoUrl
    if (posterUrl) clean.posterUrl = posterUrl
    if (instagramUrl) clean.instagramUrl = instagramUrl
    if (source) clean.source = source
    if (externalId) clean.externalId = externalId
    if (hidden) clean.hidden = true
    out.push(clean)
  }
  return out
}
