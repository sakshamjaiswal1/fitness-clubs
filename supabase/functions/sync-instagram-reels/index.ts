import 'jsr:@supabase/functions-js/edge-runtime.d.ts'
import { createClient } from 'jsr:@supabase/supabase-js@2'

const MAX_CLUB_REELS = 6
const MAX_VIDEO_BYTES = 22 * 1024 * 1024
const MAX_POSTER_BYTES = 3 * 1024 * 1024
const SYNC_COOLDOWN_SECONDS = 60
const MAX_REDIRECTS = 3

const BEHOLD_RE = /^https:\/\/feeds\.behold\.so\/[A-Za-z0-9_-]{8,64}\/?$/
const IG_REEL_RE = /^https?:\/\/(?:www\.)?instagram\.com\/(?:reel|reels|p)\/([A-Za-z0-9_-]{5,40})/i

const ALLOWED_MEDIA_HOST_SUFFIXES = ['cdninstagram.com', 'fbcdn.net', 'behold.pictures', 'behold.so'] as const
const ALLOWED_FEED_HOST_SUFFIXES = ['feeds.behold.so'] as const

const STATIC_ALLOWED_ORIGINS = new Set<string>([
  'https://allfitness.shiftold.in',
  'https://tejaswinifitness.shiftold.in',
  'https://allfitnessclub.in',
  'https://www.allfitnessclub.in',
])

const ALLOWED_ORIGIN_PATTERNS = [
  /^https:\/\/[a-z0-9-]+\.shiftold\.in$/,
  /^https:\/\/(?:fitness-clubs|tejaswinifitness|tanyafitness)(?:-[a-z0-9-]+)?\.vercel\.app$/,
  /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d{2,5})?$/,
]

interface ClubReel {
  id: string
  title: string
  tag?: string
  postedOn?: string
  videoUrl?: string
  posterUrl?: string
  instagramUrl?: string
  source?: 'manual' | 'instagram'
  externalId?: string
  hidden?: boolean
}

interface UpstreamReel {
  externalId: string
  title: string
  postedOn?: string
  instagramUrl?: string
  sourceVideoUrl: string
  sourcePosterUrl?: string
}

function isAllowedOrigin(origin: string): boolean {
  if (STATIC_ALLOWED_ORIGINS.has(origin)) return true
  const extra = (Deno.env.get('ALLOWED_ORIGINS') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  if (extra.includes(origin)) return true
  return ALLOWED_ORIGIN_PATTERNS.some((re) => re.test(origin))
}

function buildCorsHeaders(origin: string | null): Record<string, string> {
  const base: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
  if (origin && isAllowedOrigin(origin)) {
    base['Access-Control-Allow-Origin'] = origin
  }
  return base
}

function jsonResponse(body: unknown, status: number, corsHeaders: Record<string, string>, extraHeaders?: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, ...extraHeaders, 'Content-Type': 'application/json' },
  })
}

function sanitizeErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : 'Instagram sync failed'
  const scrubbed = raw
    .replace(/access_token=[^&\s"']+/gi, 'access_token=[redacted]')
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [redacted]')
    .replace(/https?:\/\/[^\s"']+/gi, '[redacted-url]')
    .replace(/\s+/g, ' ')
    .trim()
  return (scrubbed || 'Instagram sync failed').slice(0, 240)
}

function isIpLiteral(host: string): boolean {
  if (host.includes(':')) return true // IPv6 or bracketed IPv6
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) return true // IPv4
  if (/^0x[0-9a-f]+$/i.test(host) || /^\d+$/.test(host)) return true // integer/hex IP
  return false
}

function assertAllowedHttpsUrl(rawUrl: string, allowedSuffixes: readonly string[]): string {
  let parsed: URL
  try {
    parsed = new URL(rawUrl)
  } catch {
    throw new Error('Rejected invalid media URL')
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('Only HTTPS media URLs are permitted')
  }
  if (parsed.username || parsed.password) {
    throw new Error('Credentials in media URL are not permitted')
  }
  if (parsed.port && parsed.port !== '443') {
    throw new Error('Non-standard port in media URL is not permitted')
  }
  const host = parsed.hostname.toLowerCase().replace(/\.$/, '')
  if (!host || host === 'localhost' || isIpLiteral(host)) {
    throw new Error('Disallowed media host')
  }
  const ok = allowedSuffixes.some((suffix) => host === suffix || host.endsWith(`.${suffix}`))
  if (!ok) {
    throw new Error('Media host is not in allowlist')
  }
  return parsed.toString()
}

async function fetchValidated(
  rawUrl: string,
  allowedSuffixes: readonly string[],
  timeoutMs = 20000,
  maxRedirects = MAX_REDIRECTS,
): Promise<Response> {
  let current = assertAllowedHttpsUrl(rawUrl, allowedSuffixes)
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    let res: Response
    try {
      res = await fetch(current, { signal: controller.signal, redirect: 'manual' })
    } finally {
      clearTimeout(timer)
    }

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location')
      await res.body?.cancel().catch(() => {})
      if (!loc) throw new Error('Upstream redirect missing location')
      if (hop === maxRedirects) throw new Error('Too many redirects from upstream host')
      const nextUrl = new URL(loc, current).toString()
      current = assertAllowedHttpsUrl(nextUrl, allowedSuffixes)
      continue
    }
    return res
  }
  throw new Error('Too many redirects from upstream host')
}

function detectVideoFormat(bytes: Uint8Array, headerCt: string): { mime: 'video/mp4' | 'video/webm'; ext: 'mp4' | 'webm' } | null {
  const ct = headerCt.split(';')[0].trim().toLowerCase()
  if (!ct.startsWith('video/')) return null
  // ISO BMFF / MP4 / MOV: 'ftyp' box at bytes 4..7
  if (bytes.byteLength >= 12 && bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    return { mime: 'video/mp4', ext: 'mp4' }
  }
  // WebM / Matroska EBML header: 1A 45 DF A3
  if (bytes.byteLength >= 4 && bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
    return { mime: 'video/webm', ext: 'webm' }
  }
  return null
}

function detectImageFormat(bytes: Uint8Array, headerCt: string): { mime: 'image/jpeg' | 'image/png' | 'image/webp'; ext: 'jpg' | 'png' | 'webp' } | null {
  const ct = headerCt.split(';')[0].trim().toLowerCase()
  if (!ct.startsWith('image/')) return null
  // JPEG: FF D8 FF
  if (bytes.byteLength >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' }
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.byteLength >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: 'png' }
  }
  // WebP: RIFF....WEBP
  if (
    bytes.byteLength >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { mime: 'image/webp', ext: 'webp' }
  }
  return null
}

function cleanCaption(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  const firstLine = raw
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l.length > 0 && !l.startsWith('#'))
  const text = (firstLine ?? raw.trim()).replace(/#\S+/g, '').replace(/\s+/g, ' ').trim()
  return text.slice(0, 80)
}

function toIsoDate(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(raw.trim())
  if (m) return m[1]
  const parsed = new Date(raw)
  if (Number.isNaN(parsed.getTime())) return undefined
  return parsed.toISOString().slice(0, 10)
}

function canonicalReelUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined
  const m = IG_REEL_RE.exec(raw.trim())
  return m ? `https://www.instagram.com/reel/${m[1]}/` : undefined
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 48)
}

async function readBoundedBytes(res: Response, maxBytes: number): Promise<Uint8Array | null> {
  const contentLength = Number(res.headers.get('content-length') || 0)
  if (contentLength > maxBytes) {
    await res.body?.cancel().catch(() => {})
    return null
  }
  const reader = res.body?.getReader()
  if (!reader) return null
  const chunks: Uint8Array[] = []
  let total = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    if (!value) continue
    total += value.byteLength
    if (total > maxBytes) {
      await reader.cancel().catch(() => {})
      return null
    }
    chunks.push(value)
  }
  const out = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    out.set(chunk, offset)
    offset += chunk.byteLength
  }
  return out
}

async function fetchBeholdReels(feedUrl: string): Promise<UpstreamReel[]> {
  if (!BEHOLD_RE.test(feedUrl)) {
    throw new Error('Invalid Behold feed URL')
  }
  const res = await fetchValidated(feedUrl, ALLOWED_FEED_HOST_SUFFIXES, 15000, 1)
  if (!res.ok) {
    throw new Error(`Behold feed returned HTTP ${res.status}`)
  }
  const payload = await res.json()
  const items: Record<string, unknown>[] = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.posts)
      ? payload.posts
      : []

  const reels: UpstreamReel[] = []
  for (const item of items) {
    const mediaType = String(item.mediaType ?? item.media_type ?? '').toUpperCase()
    const isReel = item.isReel === true || mediaType === 'VIDEO'
    const mediaUrl =
      typeof item.mediaUrl === 'string'
        ? item.mediaUrl
        : typeof item.media_url === 'string'
          ? item.media_url
          : ''
    if (!isReel || !mediaUrl) continue
    let safeVideo: string
    try {
      safeVideo = assertAllowedHttpsUrl(mediaUrl, ALLOWED_MEDIA_HOST_SUFFIXES)
    } catch {
      continue
    }
    const extId = sanitizeId(String(item.id ?? ''))
    if (!extId) continue
    const rawPoster =
      typeof item.thumbnailUrl === 'string'
        ? item.thumbnailUrl
        : typeof item.thumbnail_url === 'string'
          ? item.thumbnail_url
          : undefined
    let safePoster: string | undefined
    if (rawPoster) {
      try {
        safePoster = assertAllowedHttpsUrl(rawPoster, ALLOWED_MEDIA_HOST_SUFFIXES)
      } catch {
        safePoster = undefined
      }
    }
    reels.push({
      externalId: extId,
      title: cleanCaption(item.prunedCaption ?? item.caption) || 'Instagram Reel',
      postedOn: toIsoDate(item.timestamp),
      instagramUrl: canonicalReelUrl(item.permalink),
      sourceVideoUrl: safeVideo,
      sourcePosterUrl: safePoster,
    })
  }
  return reels
}

async function fetchMetaGraphReels(accessToken: string): Promise<UpstreamReel[]> {
  const fields = 'id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp'
  // Security: pass access token strictly in Authorization header (never in URL query string)
  const url = `https://graph.instagram.com/me/media?fields=${encodeURIComponent(fields)}&limit=18`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 15000)
  let res: Response
  try {
    res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: controller.signal,
      redirect: 'manual',
    })
  } catch {
    throw new Error('Could not reach Instagram Graph API')
  } finally {
    clearTimeout(timer)
  }

  if (res.status >= 300 && res.status < 400) {
    await res.body?.cancel().catch(() => {})
    throw new Error('Unexpected redirect from Instagram Graph API')
  }
  const payload = await res.json().catch(() => null)
  if (!res.ok || !Array.isArray(payload?.data)) {
    const apiMsg = typeof payload?.error?.message === 'string' ? payload.error.message : ''
    throw new Error(apiMsg ? sanitizeErrorMessage(apiMsg) : `Instagram API returned HTTP ${res.status}`)
  }

  const reels: UpstreamReel[] = []
  for (const item of payload.data as Record<string, unknown>[]) {
    const mediaType = String(item.media_type ?? '').toUpperCase()
    const mediaUrl = typeof item.media_url === 'string' ? item.media_url : ''
    if (mediaType !== 'VIDEO' || !mediaUrl) continue
    let safeVideo: string
    try {
      safeVideo = assertAllowedHttpsUrl(mediaUrl, ALLOWED_MEDIA_HOST_SUFFIXES)
    } catch {
      continue
    }
    const extId = sanitizeId(String(item.id ?? ''))
    if (!extId) continue
    const rawPoster = typeof item.thumbnail_url === 'string' ? item.thumbnail_url : undefined
    let safePoster: string | undefined
    if (rawPoster) {
      try {
        safePoster = assertAllowedHttpsUrl(rawPoster, ALLOWED_MEDIA_HOST_SUFFIXES)
      } catch {
        safePoster = undefined
      }
    }
    reels.push({
      externalId: extId,
      title: cleanCaption(item.caption) || 'Instagram Reel',
      postedOn: toIsoDate(item.timestamp),
      instagramUrl: canonicalReelUrl(item.permalink),
      sourceVideoUrl: safeVideo,
      sourcePosterUrl: safePoster,
    })
  }
  return reels
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get('Origin')
  if (origin && !isAllowedOrigin(origin)) {
    return new Response(JSON.stringify({ error: 'Origin not allowed' }), {
      status: 403,
      headers: { Vary: 'Origin', 'Content-Type': 'application/json' },
    })
  }
  const corsHeaders = buildCorsHeaders(origin)

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, corsHeaders)
  }

  const authHeader = req.headers.get('Authorization')
  if (!authHeader?.startsWith('Bearer ')) {
    return jsonResponse({ error: 'Missing authorization header' }, 401, corsHeaders)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? ''
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  if (!supabaseUrl || !anonKey || !serviceKey) {
    return jsonResponse({ error: 'Server environment is incomplete' }, 500, corsHeaders)
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    db: { schema: 'gym' },
    global: { headers: { Authorization: authHeader } },
  })

  const {
    data: { user },
    error: userErr,
  } = await userClient.auth.getUser()
  if (userErr || !user) {
    return jsonResponse({ error: 'Invalid or expired session' }, 401, corsHeaders)
  }

  // Enforces active owner session via club_private.owner() + auth.sessions check
  const { error: statusErr } = await userClient.rpc('instagram_sync_status')
  if (statusErr) {
    return jsonResponse({ error: statusErr.message || 'Owner access required' }, 403, corsHeaders)
  }

  const { data: settingsRow, error: settingsErr } = await userClient
    .from('settings')
    .select('organization_id, website, instagram_handle')
    .single()
  if (settingsErr || !settingsRow?.organization_id) {
    return jsonResponse({ error: 'Could not load club settings' }, 400, corsHeaders)
  }

  const orgId = String(settingsRow.organization_id)
  const body = await req.json().catch(() => ({}))
  const fallbackWebsite =
    body && typeof body.fallbackWebsite === 'object' && body.fallbackWebsite !== null
      ? (body.fallbackWebsite as Record<string, unknown>)
      : null

  const adminClient = createClient(supabaseUrl, serviceKey)

  try {
    // Atomically enforce per-org 60s cooldown and load decrypted sync credentials
    const { data: claim, error: claimErr } = await adminClient
      .schema('gym')
      .rpc('sync_claim_instagram_run', { p_org_id: orgId, p_cooldown_seconds: SYNC_COOLDOWN_SECONDS })
    if (claimErr) throw new Error(claimErr.message)

    const claimObj = claim && typeof claim === 'object' ? (claim as Record<string, unknown>) : null
    if (!claimObj || claimObj.connected === false) {
      return jsonResponse({ error: 'Connect a Behold feed or Instagram token in Settings first' }, 400, corsHeaders)
    }
    if (claimObj.allowed === false) {
      const retryAfter = Math.max(1, Number(claimObj.retry_after) || SYNC_COOLDOWN_SECONDS)
      return jsonResponse(
        { error: `Please wait ${retryAfter}s before syncing reels again.`, retryAfterSeconds: retryAfter },
        429,
        corsHeaders,
        { 'Retry-After': String(retryAfter) },
      )
    }

    const cfg = (claimObj.config ?? {}) as Record<string, unknown>
    const provider = String(cfg.provider ?? '')
    const feedUrl = String(cfg.feed_url ?? '')
    const accessToken = String(cfg.access_token ?? '')

    const upstream =
      provider === 'behold'
        ? await fetchBeholdReels(feedUrl)
        : provider === 'meta_graph'
          ? await fetchMetaGraphReels(accessToken)
          : []

    if (upstream.length === 0) {
      // Non-destructive guard: transient empty upstream must not wipe existing mirrored club media
      throw new Error('No eligible Instagram video reels returned by upstream feed; existing reels kept intact.')
    }

    const existingWebsite =
      settingsRow.website && typeof settingsRow.website === 'object' && Object.keys(settingsRow.website).length > 0
        ? (settingsRow.website as Record<string, unknown>)
        : fallbackWebsite

    const existingReels = Array.isArray(existingWebsite?.reels) ? (existingWebsite.reels as ClubReel[]) : []
    const manualReels = existingReels.filter((r) => r.source !== 'instagram')
    const hiddenByExtId = new Map<string, boolean>()
    const existingSyncedByExtId = new Map<string, ClubReel>()
    for (const r of existingReels) {
      if (r.source === 'instagram' && r.externalId) {
        existingSyncedByExtId.set(r.externalId, r)
        if (r.hidden) hiddenByExtId.set(r.externalId, true)
      }
    }

    const availableSlots = Math.max(0, MAX_CLUB_REELS - manualReels.length)
    const targetReels = upstream.slice(0, availableSlots)
    const mirroredReels: ClubReel[] = []
    const keptFileNames = new Set<string>()

    for (const item of targetReels) {
      const prior = existingSyncedByExtId.get(item.externalId)
      let videoUrl = prior?.videoUrl ?? ''
      let posterUrl = prior?.posterUrl ?? ''

      const priorVideoMatch = videoUrl ? /\/(ig-[A-Za-z0-9_-]+\.(?:mp4|webm))$/.exec(videoUrl) : null
      const priorPosterMatch = posterUrl ? /\/(ig-[A-Za-z0-9_-]+\.(?:jpg|png|webp))$/.exec(posterUrl) : null
      const alreadyCachedVideo = Boolean(priorVideoMatch && priorVideoMatch[1].startsWith(`ig-${item.externalId}.`))
      const alreadyCachedPoster = Boolean(priorPosterMatch && priorPosterMatch[1].startsWith(`ig-${item.externalId}.`))

      if (!alreadyCachedVideo) {
        const videoRes = await fetchValidated(item.sourceVideoUrl, ALLOWED_MEDIA_HOST_SUFFIXES, 25000).catch(() => null)
        if (videoRes?.ok) {
          const headerCt = videoRes.headers.get('content-type') || ''
          const bytes = await readBoundedBytes(videoRes, MAX_VIDEO_BYTES)
          const verified = bytes ? detectVideoFormat(bytes, headerCt) : null
          if (bytes && verified) {
            const videoFileName = `ig-${item.externalId}.${verified.ext}`
            const videoPath = `${orgId}/reels/${videoFileName}`
            const { error: upErr } = await adminClient.storage.from('club-media').upload(videoPath, bytes, {
              contentType: verified.mime,
              cacheControl: '31536000',
              upsert: true,
            })
            if (!upErr) {
              videoUrl = adminClient.storage.from('club-media').getPublicUrl(videoPath).data.publicUrl
              keptFileNames.add(videoFileName)
            }
          }
        }
      } else if (priorVideoMatch) {
        keptFileNames.add(priorVideoMatch[1])
      }

      if (item.sourcePosterUrl && !alreadyCachedPoster) {
        const posterRes = await fetchValidated(item.sourcePosterUrl, ALLOWED_MEDIA_HOST_SUFFIXES, 15000).catch(() => null)
        if (posterRes?.ok) {
          const headerCt = posterRes.headers.get('content-type') || ''
          const bytes = await readBoundedBytes(posterRes, MAX_POSTER_BYTES)
          const verified = bytes ? detectImageFormat(bytes, headerCt) : null
          if (bytes && verified) {
            const posterFileName = `ig-${item.externalId}.${verified.ext}`
            const posterPath = `${orgId}/reels/${posterFileName}`
            const { error: pErr } = await adminClient.storage.from('club-media').upload(posterPath, bytes, {
              contentType: verified.mime,
              cacheControl: '31536000',
              upsert: true,
            })
            if (!pErr) {
              posterUrl = adminClient.storage.from('club-media').getPublicUrl(posterPath).data.publicUrl
              keptFileNames.add(posterFileName)
            }
          }
        }
      } else if (priorPosterMatch) {
        keptFileNames.add(priorPosterMatch[1])
      }

      if (!videoUrl && !item.instagramUrl) continue

      const clean: ClubReel = {
        id: `ig-${item.externalId}`.slice(0, 48),
        title: item.title,
        source: 'instagram',
        externalId: item.externalId,
      }
      if (item.postedOn) clean.postedOn = item.postedOn
      if (videoUrl) clean.videoUrl = videoUrl
      if (posterUrl) clean.posterUrl = posterUrl
      if (item.instagramUrl) clean.instagramUrl = item.instagramUrl
      if (hiddenByExtId.get(item.externalId)) clean.hidden = true
      mirroredReels.push(clean)
    }

    if (targetReels.length > 0 && mirroredReels.length === 0) {
      throw new Error('Could not verify or mirror any reel videos from upstream; existing reels kept intact.')
    }

    // Only prune orphaned synced files when we have verified mirrored output (never wipe on empty/transient failure)
    if (mirroredReels.length > 0) {
      const { data: storedFiles } = await adminClient.storage.from('club-media').list(`${orgId}/reels`, { limit: 100 })
      if (Array.isArray(storedFiles)) {
        const stale = storedFiles
          .map((f) => f.name)
          .filter((name) => name.startsWith('ig-') && !keptFileNames.has(name))
          .map((name) => `${orgId}/reels/${name}`)
        if (stale.length > 0) {
          await adminClient.storage.from('club-media').remove(stale).catch(() => {})
        }
      }
    }

    const mergedReels = [...manualReels, ...mirroredReels].slice(0, MAX_CLUB_REELS)

    // Update gym.settings.website via userClient so gym.audit_logs.actor records the real authenticated owner
    if (existingWebsite && Object.keys(existingWebsite).length > 0) {
      const nextWebsite = { ...existingWebsite, reels: mergedReels }
      const { error: saveErr } = await userClient
        .from('settings')
        .update({ website: nextWebsite, updated_at: new Date().toISOString() })
        .eq('organization_id', orgId)
      if (saveErr) throw new Error(`Could not save synced reels: ${saveErr.message}`)
    }

    await adminClient
      .schema('gym')
      .rpc('sync_record_instagram_result', { p_org_id: orgId, p_synced_count: mirroredReels.length, p_error: '' })

    const { data: freshStatus } = await userClient.rpc('instagram_sync_status')
    return jsonResponse(
      {
        ok: true,
        synced: mirroredReels.length,
        totalReels: mergedReels.length,
        reels: mergedReels,
        status: freshStatus,
      },
      200,
      corsHeaders,
    )
  } catch (err) {
    const msg = sanitizeErrorMessage(err)
    await adminClient
      .schema('gym')
      .rpc('sync_record_instagram_result', { p_org_id: orgId, p_synced_count: 0, p_error: msg })
      .catch(() => {})
    return jsonResponse({ error: msg }, 400, corsHeaders)
  }
})
