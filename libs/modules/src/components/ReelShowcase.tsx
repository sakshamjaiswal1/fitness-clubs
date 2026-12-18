import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Maximize2,
  Pause,
  Play,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import InstagramIcon from './InstagramIcon'
import {
  formatReelDate,
  instagramProfileUrl,
  instagramReelsTabUrl,
  normalizeInstagramHandle,
  type ClubReel,
} from '@config/instagram'

const FALLBACK_POSTERS = [
  '/images/deadlift.jpg',
  '/images/training.jpg',
  '/images/dumbbells.jpg',
  '/images/squat.jpg',
  '/images/equipment.jpg',
  '/images/cardio.jpg',
]

const SPOTLIGHT_CARDS = [
  {
    id: 'spotlight-1',
    meta: 'TRAINING FLOOR',
    title: 'Daily lifts, heavy sets & real club energy',
    poster: '/images/deadlift.jpg',
  },
  {
    id: 'spotlight-2',
    meta: 'COACHING',
    title: 'Form cues, progressions & personal training',
    poster: '/images/training.jpg',
  },
  {
    id: 'spotlight-3',
    meta: 'COMMUNITY',
    title: 'Transformations, PR sessions & floor highlights',
    poster: '/images/dumbbells.jpg',
  },
]

function reelCodeLabel(index: number) {
  return `REEL / ${String(index + 1).padStart(2, '0')}`
}

function VideoReelItem({
  reel,
  index,
  handle,
  motion,
  unmuted,
  lightboxOpen,
  onToggleMute,
  onOpenLightbox,
}: {
  reel: ClubReel
  index: number
  handle: string
  motion: boolean
  unmuted: boolean
  lightboxOpen: boolean
  onToggleMute: () => void
  onOpenLightbox: () => void
}) {
  const cardRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [inView, setInView] = useState(false)
  const [userPaused, setUserPaused] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    const el = cardRef.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        setInView(entries.some((entry) => entry.isIntersecting))
      },
      { threshold: 0.25 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    video.muted = !unmuted
  }, [unmuted])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    const shouldPlay = inView && motion && !userPaused && !lightboxOpen
    if (shouldPlay) {
      video.play().catch(() => {})
    } else {
      video.pause()
    }
  }, [inView, motion, userPaused, lightboxOpen])

  const togglePlay = () => {
    const video = videoRef.current
    if (!video) return
    if (video.paused) {
      setUserPaused(false)
      video.play().catch(() => {})
    } else {
      setUserPaused(true)
      video.pause()
    }
  }

  const targetHref = reel.instagramUrl || instagramReelsTabUrl(handle)
  const poster = reel.posterUrl || FALLBACK_POSTERS[index % FALLBACK_POSTERS.length]
  const stamp = formatReelDate(reel.postedOn) || reel.tag?.toUpperCase() || (handle ? `@${handle}` : reelCodeLabel(index))

  return (
    <article className="reel-item">
      <div ref={cardRef} className={'reel-card' + (playing ? ' is-playing' : '')}>
        <div className="reel-progress" aria-hidden="true">
          <span style={{ transform: `scaleX(${progress})` }} />
        </div>

        <video
          ref={videoRef}
          className="reel-media"
          src={reel.videoUrl}
          poster={poster}
          autoPlay={motion}
          muted={!unmuted}
          loop
          playsInline
          preload="metadata"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onTimeUpdate={(e) => {
            const v = e.currentTarget
            if (v.duration && Number.isFinite(v.duration)) {
              setProgress(Math.min(1, Math.max(0, v.currentTime / v.duration)))
            }
          }}
          onClick={togglePlay}
        />

        <div className="reel-top">
          <span className="reel-index-pill">{reelCodeLabel(index)}</span>
          <button
            type="button"
            className="reel-expand-btn"
            aria-label={`Open ${reel.title || reelCodeLabel(index)} fullscreen`}
            onClick={onOpenLightbox}
          >
            <Maximize2 size={14} />
          </button>
        </div>

        <div className="reel-bottom-controls">
          <button
            type="button"
            className="reel-pill-btn"
            aria-label={playing ? 'Pause reel' : 'Play reel'}
            onClick={togglePlay}
          >
            {playing ? <Pause size={13} /> : <Play size={13} fill="currentColor" />}
            <span>{playing ? 'Pause' : 'Play'}</span>
          </button>
          <button
            type="button"
            className={'reel-pill-btn' + (unmuted ? ' is-active' : '')}
            aria-label={unmuted ? 'Mute reel' : 'Unmute reel'}
            aria-pressed={unmuted}
            onClick={() => {
              if (userPaused) setUserPaused(false)
              onToggleMute()
            }}
          >
            {unmuted ? <Volume2 size={13} /> : <VolumeX size={13} />}
            <span>{unmuted ? 'Sound on' : 'Sound off'}</span>
          </button>
        </div>
      </div>

      <div className="reel-caption-bar">
        <div className="reel-caption-copy">
          <span className="reel-date-stamp">{stamp}</span>
          <h3>{reel.title || 'Club highlight reel'}</h3>
        </div>
        {targetHref && (
          <a
            className="reel-caption-arrow"
            href={targetHref}
            target="_blank"
            rel="noreferrer"
            aria-label={`Open ${reel.title || reelCodeLabel(index)} on Instagram`}
          >
            <ArrowUpRight size={18} />
          </a>
        )}
      </div>
    </article>
  )
}

function LinkReelItem({
  reel,
  index,
  handle,
  motion,
}: {
  reel: ClubReel
  index: number
  handle: string
  motion: boolean
}) {
  const poster = reel.posterUrl || FALLBACK_POSTERS[index % FALLBACK_POSTERS.length]
  const href = reel.instagramUrl || instagramReelsTabUrl(handle)
  const stamp = formatReelDate(reel.postedOn) || reel.tag?.toUpperCase() || (handle ? `@${handle}` : reelCodeLabel(index))

  return (
    <article className="reel-item">
      <a
        className={'reel-card reel-card-link' + (motion ? ' is-ambient' : '')}
        href={href}
        target="_blank"
        rel="noreferrer"
      >
        <div className="reel-progress" aria-hidden="true">
          <span className="reel-progress-idle" style={{ animationDelay: `${index * 1.3}s` }} />
        </div>
        <img className="reel-media reel-poster-zoom" loading="lazy" src={poster} alt={reel.title || 'Club reel'} />
        <div className="reel-top">
          <span className="reel-index-pill">{reelCodeLabel(index)}</span>
        </div>
        <div className="reel-bottom-controls">
          <span className="reel-pill-btn">
            <Play size={13} fill="currentColor" />
            <span>Watch Reel</span>
          </span>
          {handle && (
            <span className="reel-pill-btn">
              <InstagramIcon size={13} />
              <span>@{handle}</span>
            </span>
          )}
        </div>
      </a>
      <div className="reel-caption-bar">
        <div className="reel-caption-copy">
          <span className="reel-date-stamp">{stamp}</span>
          <h3>{reel.title || 'Watch on Instagram'}</h3>
        </div>
        {href && (
          <a
            className="reel-caption-arrow"
            href={href}
            target="_blank"
            rel="noreferrer"
            aria-label={`Open ${reel.title || reelCodeLabel(index)} on Instagram`}
          >
            <ArrowUpRight size={18} />
          </a>
        )}
      </div>
    </article>
  )
}

export default function ReelShowcase({
  clubName,
  instagramHandle,
  reels,
  motion,
  studio,
  onBookTrial,
}: {
  clubName: string
  instagramHandle: string
  reels: ClubReel[]
  motion: boolean
  studio: boolean
  onBookTrial?: () => void
}) {
  const handle = normalizeInstagramHandle(instagramHandle)
  const profileUrl = instagramProfileUrl(handle)
  const reelsTabUrl = instagramReelsTabUrl(handle)
  const deckRef = useRef<HTMLDivElement>(null)
  const [unmutedId, setUnmutedId] = useState<string | null>(null)
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null)
  const [lightboxMuted, setLightboxMuted] = useState(false)

  const visibleReels = reels.filter((r) => !r.hidden)
  const playableReels = visibleReels.filter((r) => Boolean(r.videoUrl))
  const hasVideoReels = playableReels.length > 0
  const activeLightboxReel = lightboxIdx !== null ? playableReels[lightboxIdx] : null

  useEffect(() => {
    if (lightboxIdx === null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null)
      else if (e.key === 'ArrowRight' && playableReels.length > 1) {
        setLightboxIdx((i) => (i === null ? null : (i + 1) % playableReels.length))
      } else if (e.key === 'ArrowLeft' && playableReels.length > 1) {
        setLightboxIdx((i) => (i === null ? null : (i - 1 + playableReels.length) % playableReels.length))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [lightboxIdx, playableReels.length])

  if (!handle && visibleReels.length === 0) return null

  const scrollDeck = (dir: -1 | 1) => {
    const el = deckRef.current
    if (!el) return
    const step = Math.max(280, Math.round(el.clientWidth * 0.72))
    el.scrollBy({ left: dir * step, behavior: motion ? 'smooth' : 'auto' })
  }

  return (
    <div className={'reels-showcase' + (studio ? ' is-studio' : ' is-arena')}>
      <div className="reels-bar">
        <div className="reels-identity">
          <div className="reels-avatar" aria-hidden="true">
            <InstagramIcon size={19} />
          </div>
          <div>
            <div className="reels-handle-row">
              <strong>{handle ? `@${handle}` : clubName}</strong>
              <span className="reels-live-pill">
                <i />
                {hasVideoReels ? 'Autoplay HD Reels' : 'Instagram Reels'}
              </span>
            </div>
            <p>
              {hasVideoReels
                ? `Live floor clips, lifts and coaching energy from ${clubName}.`
                : `Follow @${handle} for daily workout reels and floor updates from ${clubName}.`}
            </p>
          </div>
        </div>
        <div className="reels-bar-actions">
          {profileUrl && (
            <a className="club-button reels-follow-btn" href={reelsTabUrl || profileUrl} target="_blank" rel="noreferrer">
              <InstagramIcon size={16} />
              Follow @{handle}
              <ArrowUpRight size={16} />
            </a>
          )}
          {onBookTrial && (
            <button type="button" className="club-secondary reels-trial-btn" onClick={onBookTrial}>
              <Sparkles size={15} />
              Book free trial
            </button>
          )}
          {visibleReels.length > 3 && (
            <div className="reels-nav-arrows">
              <button type="button" aria-label="Scroll reels left" onClick={() => scrollDeck(-1)}>
                <ArrowLeft size={16} />
              </button>
              <button type="button" aria-label="Scroll reels right" onClick={() => scrollDeck(1)}>
                <ArrowRight size={16} />
              </button>
            </div>
          )}
        </div>
      </div>

      <div
        ref={deckRef}
        className={
          'reels-deck' +
          (visibleReels.length === 1 ? ' is-single' : visibleReels.length === 2 ? ' is-pair' : '')
        }
      >
        {visibleReels.length > 0
          ? visibleReels.map((reel, idx) =>
              reel.videoUrl ? (
                <VideoReelItem
                  key={reel.id}
                  reel={reel}
                  index={idx}
                  handle={handle}
                  motion={motion}
                  unmuted={unmutedId === reel.id}
                  lightboxOpen={lightboxIdx !== null}
                  onToggleMute={() => setUnmutedId((curr) => (curr === reel.id ? null : reel.id))}
                  onOpenLightbox={() => {
                    const pIdx = playableReels.findIndex((p) => p.id === reel.id)
                    setUnmutedId(null)
                    setLightboxMuted(false)
                    setLightboxIdx(pIdx >= 0 ? pIdx : 0)
                  }}
                />
              ) : (
                <LinkReelItem key={reel.id} reel={reel} index={idx} handle={handle} motion={motion} />
              ),
            )
          : SPOTLIGHT_CARDS.map((card, idx) => (
              <article key={card.id} className="reel-item">
                <a
                  className={'reel-card reel-card-link' + (motion ? ' is-ambient' : '')}
                  href={reelsTabUrl || profileUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  <div className="reel-progress" aria-hidden="true">
                    <span className="reel-progress-idle" style={{ animationDelay: `${idx * 1.4}s` }} />
                  </div>
                  <img className="reel-media reel-poster-zoom" loading="lazy" src={card.poster} alt={card.title} />
                  <div className="reel-top">
                    <span className="reel-index-pill">{reelCodeLabel(idx)}</span>
                  </div>
                  <div className="reel-bottom-controls">
                    <span className="reel-pill-btn">
                      <Play size={13} fill="currentColor" />
                      <span>Watch Reels</span>
                    </span>
                    <span className="reel-pill-btn">
                      <InstagramIcon size={13} />
                      <span>@{handle}</span>
                    </span>
                  </div>
                </a>
                <div className="reel-caption-bar">
                  <div className="reel-caption-copy">
                    <span className="reel-date-stamp">{card.meta}</span>
                    <h3>{card.title}</h3>
                  </div>
                  <a
                    className="reel-caption-arrow"
                    href={reelsTabUrl || profileUrl}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Watch ${card.title} on Instagram`}
                  >
                    <ArrowUpRight size={18} />
                  </a>
                </div>
              </article>
            ))}
      </div>

      {activeLightboxReel && (
        <div
          className="reel-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={activeLightboxReel.title || 'Club reel player'}
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxIdx(null)
          }}
        >
          <div className="reel-lightbox-stage">
            <div className="reel-lightbox-head">
              <div className="reel-handle-chip">
                <InstagramIcon size={14} />
                {handle ? `@${handle}` : clubName}
              </div>
              <div className="reel-controls">
                <button
                  type="button"
                  className="reel-pill-btn"
                  aria-label={lightboxMuted ? 'Unmute video' : 'Mute video'}
                  onClick={() => setLightboxMuted((m) => !m)}
                >
                  {lightboxMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                  <span>{lightboxMuted ? 'Sound off' : 'Sound on'}</span>
                </button>
                <button
                  type="button"
                  className="reel-expand-btn"
                  aria-label="Close reel viewer"
                  onClick={() => setLightboxIdx(null)}
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <video
              key={activeLightboxReel.id}
              className="reel-lightbox-video"
              src={activeLightboxReel.videoUrl}
              poster={activeLightboxReel.posterUrl}
              autoPlay
              loop
              playsInline
              controls
              muted={lightboxMuted}
            />

            <div className="reel-lightbox-foot">
              <div>
                {activeLightboxReel.postedOn && (
                  <span className="reel-date-stamp">{formatReelDate(activeLightboxReel.postedOn)}</span>
                )}
                {activeLightboxReel.title && <p>{activeLightboxReel.title}</p>}
              </div>
              <div className="reel-lightbox-actions">
                {playableReels.length > 1 && (
                  <>
                    <button
                      type="button"
                      className="reel-expand-btn"
                      aria-label="Previous reel"
                      onClick={() =>
                        setLightboxIdx((i) =>
                          i === null ? 0 : (i - 1 + playableReels.length) % playableReels.length,
                        )
                      }
                    >
                      <ArrowLeft size={16} />
                    </button>
                    <button
                      type="button"
                      className="reel-expand-btn"
                      aria-label="Next reel"
                      onClick={() => setLightboxIdx((i) => (i === null ? 0 : (i + 1) % playableReels.length))}
                    >
                      <ArrowRight size={16} />
                    </button>
                  </>
                )}
                {(activeLightboxReel.instagramUrl || reelsTabUrl) && (
                  <a
                    className="club-button"
                    href={activeLightboxReel.instagramUrl || reelsTabUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Watch on Instagram <ArrowUpRight size={16} />
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
