import 'jsr:@supabase/functions-js/edge-runtime.d.ts'
import { createClient } from 'jsr:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const MAX_CLUB_REELS = 6
const MAX_VIDEO_BYTES = 22 * 1024 * 1024
const MAX_POSTER_BYTES = 3 * 1024 * 1024
const BEHOLD_RE = /^https:\/\/feeds\.behold\.so\/[A-Za-z0-9_-]{8,64}\/?$/
const IG_REEL_RE = /^https?:\/\/(?:www\.)?instagram\.com\/(?:reel|reels|p)\/([A-Za-z0-9_-]{5,40})/i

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

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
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

async function fetchWithTimeout(url: string, timeoutMs = 20000): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { signal: controller.signal, redirect: 'follow' })
  } finally {
    clearTimeout(timer)
  }
}

async function readBoundedBytes(res: Response, maxBytes: number): Promise<Uint8Array | null> {
  const contentLength = Number(res.headers.get('content-length') || 0)
  if (contentLength > maxBytes) return null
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
  const res = await fetchWithTimeout(feedUrl, 15000)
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
    const mediaUrl = typeof item.mediaUrl === 'string' ? item.mediaUrl : typeof item.media_url === 'string' ? item.media_url : ''
    if (!isReel || !mediaUrl.startsWith('https://')) continue
    const extId = sanitizeId(String(item.id ?? ''))
    if (!extId) continue
    const poster =
      typeof item.thumbnailUrl === 'string'
        ? item.thumbnailUrl
        : typeof item.thumbnail_url === 'string'
          ? item.thumbnail_url
          : undefined
    reels.push({
      externalId: extId,
      title: cleanCaption(item.prunedCaption ?? item.caption) || 'Instagram Reel',
      postedOn: toIsoDate(item.timestamp),
      instagramUrl: canonicalReelUrl(item.permalink),
      sourceVideoUrl: mediaUrl,
      sourcePosterUrl: poster && poster.startsWith('https://') ? poster : undefined,
    })
  }
  return reels
}

async function fetchMetaGraphReels(accessToken: string): Promise<UpstreamReel[]> {
  const fields = 'id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp'
  const url = `https://graph.instagram.com/me/media?fields=${encodeURIComponent(fields)}&limit=18&access_token=${encodeURIComponent(accessToken)}`
  const res = await fetchWithTimeout(url, 15000)
  const payload = await res.json().catch(() => null)
  if (!res.ok || !Array.isArray(payload?.data)) {
    const msg = payload?.error?.message || `Instagram API returned HTTP ${res.status}`
    throw new Error(msg)
  }

  const reels: UpstreamReel[] = []
  for (const item of payload.data as Record<string, unknown>[]) {
    const mediaType = String(item.media_type ?? '').toUpperCase()
    const mediaUrl = typeof item.media_url === 'string' ? item.media_url : ''
    if (mediaType !== 'VIDEO' || !mediaUrl.startsWith('https://')) continue
    const extId = sanitizeId(String(item.id ?? ''))
    if (!extId) continue
    const poster = typeof item.thumbnail_url === 'string' ? item.thumbnail_url : undefined
    reels.push({
      externalId: extId,
      title: cleanCaption(item.caption) || 'Instagram Reel',
      postedOn: toIsoDate(item.timestamp),
      instagramUrl: canonicalReelUrl(item.permalink),
      sourceVideoUrl: mediaUrl,
      sourcePosterUrl: poster && poster.startsWith('https://') ? poster : undefined,
    })
  }
  return reels
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405)
  }

  const authHeader = req.headers.get('Authorization')
  if (!authHeader?.startsWith('Bearer ')) {
    return jsonResponse({ error: 'Missing authorization header' }, 401)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? ''
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  if (!supabaseUrl || !anonKey || !serviceKey) {
    return jsonResponse({ error: 'Server environment is incomplete' }, 500)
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
    return jsonResponse({ error: 'Invalid or expired session' }, 401)
  }

  // Enforces active owner session via club_private.owner() + auth.sessions check
  const { error: statusErr } = await userClient.rpc('instagram_sync_status')
  if (statusErr) {
    return jsonResponse({ error: statusErr.message || 'Owner access required' }, 403)
  }

  const { data: settingsRow, error: settingsErr } = await userClient
    .from('settings')
    .select('organization_id, website, instagram_handle')
    .single()
  if (settingsErr || !settingsRow?.organization_id) {
    return jsonResponse({ error: 'Could not load club settings' }, 400)
  }

  const orgId = String(settingsRow.organization_id)
  const body = await req.json().catch(() => ({}))
  const fallbackWebsite =
    body && typeof body.fallbackWebsite === 'object' && body.fallbackWebsite !== null
      ? (body.fallbackWebsite as Record<string, unknown>)
      : null

  const adminClient = createClient(supabaseUrl, serviceKey)

  try {
    const { data: cfg, error: cfgErr } = await adminClient
      .schema('gym')
      .rpc('sync_read_instagram_config', { p_org_id: orgId })
    if (cfgErr) throw new Error(cfgErr.message)
    if (!cfg || typeof cfg !== 'object') {
      return jsonResponse({ error: 'Connect a Behold feed or Instagram token in Settings first' }, 400)
    }

    const provider = String((cfg as Record<string, unknown>).provider ?? '')
    const feedUrl = String((cfg as Record<string, unknown>).feed_url ?? '')
    const accessToken = String((cfg as Record<string, unknown>).access_token ?? '')

    const upstream =
      provider === 'behold'
        ? await fetchBeholdReels(feedUrl)
        : provider === 'meta_graph'
          ? await fetchMetaGraphReels(accessToken)
          : []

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
      const videoFileName = `ig-${item.externalId}.mp4`
      const posterFileName = `ig-${item.externalId}.jpg`
      const videoPath = `${orgId}/reels/${videoFileName}`
      const posterPath = `${orgId}/reels/${posterFileName}`
      const prior = existingSyncedByExtId.get(item.externalId)

      let videoUrl = prior?.videoUrl ?? ''
      let posterUrl = prior?.posterUrl ?? ''

      // Mirror video into Supabase Storage if not already cached for this externalId
      if (!videoUrl || !videoUrl.includes(videoFileName)) {
        const videoRes = await fetchWithTimeout(item.sourceVideoUrl, 25000).catch(() => null)
        if (videoRes?.ok) {
          const ct = (videoRes.headers.get('content-type') || 'video/mp4').split(';')[0].trim()
          const bytes = await readBoundedBytes(videoRes, MAX_VIDEO_BYTES)
          if (bytes && bytes.byteLength > 0) {
            const { error: upErr } = await adminClient.storage.from('club-media').upload(videoPath, bytes, {
              contentType: ct.startsWith('video/') ? ct : 'video/mp4',
              cacheControl: '31536000',
              upsert: true,
            })
            if (!upErr) {
              videoUrl = adminClient.storage.from('club-media').getPublicUrl(videoPath).data.publicUrl
            }
          }
        }
      }

      if (item.sourcePosterUrl && (!posterUrl || !posterUrl.includes(posterFileName))) {
        const posterRes = await fetchWithTimeout(item.sourcePosterUrl, 15000).catch(() => null)
        if (posterRes?.ok) {
          const bytes = await readBoundedBytes(posterRes, MAX_POSTER_BYTES)
          if (bytes && bytes.byteLength > 0) {
            const { error: pErr } = await adminClient.storage.from('club-media').upload(posterPath, bytes, {
              contentType: 'image/jpeg',
              cacheControl: '31536000',
              upsert: true,
            })
            if (!pErr) {
              posterUrl = adminClient.storage.from('club-media').getPublicUrl(posterPath).data.publicUrl
            }
          }
        }
      }

      if (!videoUrl && !item.instagramUrl) continue
      if (videoUrl.includes(videoFileName)) keptFileNames.add(videoFileName)
      if (posterUrl.includes(posterFileName)) keptFileNames.add(posterFileName)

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

    // Prune orphaned synced files from Storage so club storage never grows unbounded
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

    const mergedReels = [...manualReels, ...mirroredReels].slice(0, MAX_CLUB_REELS)

    if (existingWebsite && Object.keys(existingWebsite).length > 0) {
      const nextWebsite = { ...existingWebsite, reels: mergedReels }
      const { error: saveErr } = await adminClient
        .schema('gym')
        .from('settings')
        .update({ website: nextWebsite, updated_at: new Date().toISOString() })
        .eq('organization_id', orgId)
      if (saveErr) throw new Error(`Could not save synced reels: ${saveErr.message}`)
    }

    await adminClient
      .schema('gym')
      .rpc('sync_record_instagram_result', { p_org_id: orgId, p_synced_count: mirroredReels.length, p_error: '' })

    const { data: freshStatus } = await userClient.rpc('instagram_sync_status')
    return jsonResponse({
      ok: true,
      synced: mirroredReels.length,
      totalReels: mergedReels.length,
      reels: mergedReels,
      status: freshStatus,
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Instagram sync failed'
    await adminClient
      .schema('gym')
      .rpc('sync_record_instagram_result', { p_org_id: orgId, p_synced_count: 0, p_error: msg })
      .catch(() => {})
    return jsonResponse({ error: msg }, 400)
  }
})
