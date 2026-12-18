import { supabase } from '@clubs/api/src/supabase'
import { MAX_REEL_UPLOAD_BYTES } from '@config/instagram'

const ALLOWED_VIDEO_TYPES = new Set(['video/mp4', 'video/webm', 'video/quicktime'])

function captureVideoPosterBlob(file: File): Promise<Blob | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const video = document.createElement('video')
    let settled = false
    const finish = (blob: Blob | null) => {
      if (settled) return
      settled = true
      URL.revokeObjectURL(url)
      resolve(blob)
    }
    const timer = window.setTimeout(() => finish(null), 5000)

    video.muted = true
    video.playsInline = true
    video.preload = 'metadata'
    video.onloadeddata = () => {
      try {
        video.currentTime = Math.min(0.6, Number.isFinite(video.duration) && video.duration > 0 ? video.duration * 0.15 : 0)
      } catch {
        window.clearTimeout(timer)
        finish(null)
      }
    }
    video.onseeked = () => {
      window.clearTimeout(timer)
      try {
        const w = Math.min(720, video.videoWidth || 540)
        const h = video.videoWidth && video.videoHeight ? Math.round((w * video.videoHeight) / video.videoWidth) : 960
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        if (!ctx) return finish(null)
        ctx.drawImage(video, 0, 0, w, h)
        canvas.toBlob((blob) => finish(blob), 'image/jpeg', 0.82)
      } catch {
        finish(null)
      }
    }
    video.onerror = () => {
      window.clearTimeout(timer)
      finish(null)
    }
    video.src = url
  })
}

export async function uploadClubReelVideo(orgId: string, file: File): Promise<{ videoUrl: string; posterUrl?: string }> {
  if (!ALLOWED_VIDEO_TYPES.has(file.type)) {
    throw new Error('Upload an MP4, MOV, or WebM vertical video')
  }
  if (file.size > MAX_REEL_UPLOAD_BYTES) {
    throw new Error('Reel video must be 25 MB or smaller for fast mobile autoplay')
  }

  const ext = file.type === 'video/webm' ? 'webm' : file.type === 'video/quicktime' ? 'mov' : 'mp4'
  const id = crypto.randomUUID()
  const videoPath = `${orgId}/reels/${id}.${ext}`

  const { error: uploadErr } = await supabase.storage.from('club-media').upload(videoPath, file, {
    contentType: file.type,
    cacheControl: '31536000',
    upsert: false,
  })
  if (uploadErr) {
    throw new Error(uploadErr.message || 'Could not upload video. Ensure the club-media storage bucket is enabled.')
  }

  const { data: videoPublic } = supabase.storage.from('club-media').getPublicUrl(videoPath)
  let posterUrl: string | undefined

  const posterBlob = await captureVideoPosterBlob(file)
  if (posterBlob) {
    const posterPath = `${orgId}/reels/${id}.jpg`
    const { error: posterErr } = await supabase.storage.from('club-media').upload(posterPath, posterBlob, {
      contentType: 'image/jpeg',
      cacheControl: '31536000',
      upsert: false,
    })
    if (!posterErr) {
      posterUrl = supabase.storage.from('club-media').getPublicUrl(posterPath).data.publicUrl
    }
  }

  return { videoUrl: videoPublic.publicUrl, posterUrl }
}
