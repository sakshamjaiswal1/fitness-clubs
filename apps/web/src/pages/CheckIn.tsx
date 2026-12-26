import client from '#client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { toast } from 'sonner'
import {
  AlertTriangle,
  Camera,
  CameraOff,
  Check,
  CheckSquare,
  Clock,
  DoorOpen,
  Flame,
  LogOut,
  Moon,
  QrCode,
  RefreshCw,
  Search,
  Square,
  Sun,
  Timer,
  Upload,
  Users,
  UserX,
  X,
} from 'lucide-react'
import { slug } from '@clubs/api/src/supabase'
import {
  formatClock12,
  getSessionShiftInfo,
  resolveShiftPolicy,
  type ShiftPolicy,
} from '@config/attendanceShift'
import { PageHeader } from '@/components/AppShell'
import { Button, Empty, Input, PlateAvatar, SectionTitle, Skeleton, Stamp } from '@/components/ui'
import { GlideTabs, HoldToConfirmButton, ProgressButton, SkeletonHandoff } from '@/components/interactions'
import {
  useAutoCheckout,
  useBulkCheckIn,
  useBulkCheckOut,
  useCheckIn,
  useCheckOut,
  useHourlyAttendance,
  useMembers,
  useSettings,
  useTodayAttendance,
} from '@/lib/queries'
import { elapsed, fmtTime, inr, memberCode } from '@/lib/format'
import { parseMemberQrPayload } from '@/lib/qr'
import type { MemberOverview } from '@/lib/types'
import { cn } from '@/lib/utils'

function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(id)
  }, [ms])
  return now
}

type DeskFilter = 'regulars' | 'active' | 'all'

function ShiftPolicyStrip({
  policy,
  now,
  onSync,
}: {
  policy: ShiftPolicy
  now: number
  onSync: () => Promise<void> | void
}) {
  const currentShift = useMemo(() => getSessionShiftInfo(new Date(now).toISOString(), policy), [now, policy])

  return (
    <div className="panel mb-3.5 flex min-w-0 flex-col gap-2.5 overflow-hidden px-3.5 py-2.5 sm:mb-4 sm:flex-row sm:items-center sm:justify-between sm:px-4 sm:py-3">
      <div className="no-scrollbar -mx-1 flex touch-pan-x items-center gap-2 overflow-x-auto px-1 sm:mx-0 sm:flex-wrap sm:gap-3 sm:px-0">
        <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[10.5px] font-medium tracking-wider text-mute uppercase sm:text-[11px]">
          <Clock className="size-3.5 text-primary" />
          Auto Out · IST
        </span>
        <span
          className={cn(
            'inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2 py-1 font-mono text-[11px] whitespace-nowrap sm:px-2.5 sm:text-[11.5px]',
            currentShift.shift === 'morning'
              ? 'border-primary/50 bg-primary/15 text-white'
              : 'border-line-soft bg-ink/60 text-silver',
          )}
        >
          <Sun className="size-3 text-amber sm:size-3.5" />
          AM (&lt;{formatClock12(policy.morning_cutoff)}) → {formatClock12(policy.morning_checkout)}
        </span>
        <span
          className={cn(
            'inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2 py-1 font-mono text-[11px] whitespace-nowrap sm:px-2.5 sm:text-[11.5px]',
            currentShift.shift === 'evening'
              ? 'border-primary/50 bg-primary/15 text-white'
              : 'border-line-soft bg-ink/60 text-silver',
          )}
        >
          <Moon className="size-3 text-lime sm:size-3.5" />
          PM ({formatClock12(policy.morning_cutoff)}+) → {formatClock12(policy.close_time)}
        </span>
      </div>
      <ProgressButton size="sm" variant="outline" doneLabel="Synced" onAction={onSync} className="w-full shrink-0 sm:w-auto">
        <RefreshCw className="size-3.5" />
        Sync shifts
      </ProgressButton>
    </div>
  )
}

function MemberTile({
  m,
  selected,
  onToggleSelect,
  onCheckIn,
  busy,
}: {
  m: MemberOverview
  selected: boolean
  onToggleSelect: () => void
  onCheckIn: () => void
  busy: boolean
}) {
  const blocked = m.status === 'expired' || m.status === 'new'
  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.18 }}
      className={cn(
        'panel flex min-w-0 items-center gap-2.5 p-3 transition-colors',
        selected && 'border-primary/60 bg-primary/[0.08]',
      )}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={selected}
        aria-label={`Select ${m.full_name} for bulk check-in`}
        onClick={onToggleSelect}
        className={cn(
          'grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg border transition-colors',
          selected
            ? 'border-primary bg-primary text-white'
            : 'border-line bg-ink/70 text-transparent hover:border-primary/60',
        )}
      >
        <Check className="size-4" />
      </button>
      <div
        role="button"
        tabIndex={0}
        onClick={onToggleSelect}
        onKeyDown={(e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault()
            onToggleSelect()
          }
        }}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 outline-none"
      >
        <PlateAvatar name={m.full_name} gender={m.gender} size={42} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[14.5px] font-medium text-white">{m.full_name}</div>
          <div className="mt-1 flex min-w-0 flex-wrap items-center gap-1.5">
            <span className="shrink-0 font-mono text-[11px] text-dim">{memberCode(m.member_no)}</span>
            {blocked ? (
              <Stamp status={m.status === 'new' ? 'new' : 'expired'}>{m.status === 'new' ? 'No plan' : 'Expired'}</Stamp>
            ) : m.overdue_amount > 0 ? (
              <Stamp status="overdue">{inr(m.overdue_amount)}</Stamp>
            ) : m.status === 'expiring' ? (
              <Stamp status="expiring">{m.days_left}d left</Stamp>
            ) : null}
          </div>
        </div>
      </div>
      <Button onClick={onCheckIn} loading={busy} variant={blocked ? 'outline' : 'primary'} className="shrink-0 px-3">
        <DoorOpen className="size-4" />
        In
      </Button>
    </motion.div>
  )
}

const DOW_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const HOURS = Array.from({ length: 18 }, (_, i) => i + 5) // 5 AM – 10 PM

function PeakHoursGrid() {
  const hourly = useHourlyAttendance()
  const lookup = useMemo(() => {
    const map = new Map<string, number>()
    let max = 0
    for (const row of hourly.data ?? []) {
      map.set(`${row.dow}-${row.hour}`, row.visits)
      if (row.visits > max) max = row.visits
    }
    return { map, max: Math.max(max, 1) }
  }, [hourly.data])

  if (hourly.isLoading) return <Skeleton className="h-64" />
  if (!hourly.data?.length) return <Empty icon={<Flame className="size-5" />} label="Not enough check-in history yet" />

  return (
    <section className="panel min-w-0 overflow-hidden p-4 sm:p-5">
      <SectionTitle action={<span className="label-caps">Last 90 days · IST</span>}>Peak Hours Occupancy</SectionTitle>
      <p className="mt-2 text-xs text-mute">
        Darker / glowing cells highlight rush hours so you can schedule floor trainers and maintenance smartly.
      </p>
      <div className="mt-4 touch-pan-x overflow-x-auto pb-2">
        <div className="min-w-[680px]">
          <div className="grid grid-cols-[44px_repeat(18,minmax(0,1fr))] gap-1">
            <div />
            {HOURS.map((h) => (
              <div key={h} className="text-center font-mono text-[10px] text-dim">
                {h > 12 ? `${h - 12}p` : h === 12 ? '12p' : `${h}a`}
              </div>
            ))}
            {DOW_LABELS.map((day, dow) => (
              <div key={day} className="contents">
                <div className="flex items-center font-mono text-[11px] text-mute">{day}</div>
                {HOURS.map((h) => {
                  const count = lookup.map.get(`${dow}-${h}`) ?? 0
                  const intensity = count / lookup.max
                  return (
                    <div
                      key={`${dow}-${h}`}
                      title={`${day} ${h}:00 — ${count} check-in${count === 1 ? '' : 's'}`}
                      className={cn(
                        'grid h-7 place-items-center rounded-md font-mono text-[10px] transition-colors',
                        count === 0
                          ? 'bg-ink/70 text-transparent'
                          : intensity > 0.65
                            ? 'bg-primary text-white font-semibold'
                            : intensity > 0.3
                              ? 'bg-primary/45 text-white'
                              : 'bg-primary/20 text-silver',
                      )}
                    >
                      {count || ''}
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

type BarcodeDetectorInstance = {
  detect: (src: HTMLVideoElement) => Promise<{ rawValue?: string }[]>
}

type BarcodeDetectorCtor = {
  new (opts?: { formats?: string[] }): BarcodeDetectorInstance
  getSupportedFormats?: () => Promise<string[]>
}

type QrScanFeedback = {
  tone: 'success' | 'warning' | 'error'
  action: 'checkin' | 'checkout' | 'error'
  title: string
  detail: string
  memberCode?: string
  memberName?: string
  at: string
}

function QrScannerPanel({ onCode }: { onCode: (raw: string) => Promise<QrScanFeedback | null> }) {
  const [camActive, setCamActive] = useState(false)
  const [camStarting, setCamStarting] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [camError, setCamError] = useState('')
  const [scanAlert, setScanAlert] = useState<QrScanFeedback | null>(null)
  const [manual, setManual] = useState('')
  const videoRef = useRef<HTMLVideoElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const rafRef = useRef<number | null>(null)
  const aliveRef = useRef(false)
  const camGenRef = useRef(0)
  const onCodeRef = useRef(onCode)
  useEffect(() => {
    onCodeRef.current = onCode
  }, [onCode])

  const stopCamera = useCallback(() => {
    camGenRef.current += 1
    aliveRef.current = false
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    const stream = videoRef.current?.srcObject as MediaStream | null
    stream?.getTracks().forEach((t) => t.stop())
    if (videoRef.current) videoRef.current.srcObject = null
    setCamActive(false)
    setCamStarting(false)
  }, [])

  const processRawCode = useCallback(
    async (raw: string, closeCameraFirst: boolean) => {
      if (closeCameraFirst) stopCamera()
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(60)
        } catch {
          /* ignore unsupported vibrate */
        }
      }
      setProcessing(true)
      try {
        const feedback = await onCodeRef.current(raw)
        if (feedback) setScanAlert(feedback)
      } finally {
        setProcessing(false)
      }
    },
    [stopCamera],
  )

  useEffect(() => () => stopCamera(), [stopCamera])

  const startCamera = async () => {
    setCamError('')
    setScanAlert(null)
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamError('Camera API is unavailable on this browser. Use Scan Photo, a USB scanner, or type the member code below.')
      return
    }
    stopCamera()
    const myGen = ++camGenRef.current
    setCamStarting(true)
    try {
      let stream: MediaStream
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        })
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
      }
      const video = videoRef.current
      if (myGen !== camGenRef.current || !video) {
        stream.getTracks().forEach((t) => t.stop())
        if (myGen === camGenRef.current) setCamStarting(false)
        return
      }
      video.srcObject = stream
      setCamActive(true)
      await video.play()
      if (myGen !== camGenRef.current || videoRef.current?.srcObject !== stream) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      setCamStarting(false)

      // Lazy-load universal pure-JS decoder (works on iOS Safari, iPhone Chrome/Brave, macOS Safari, Firefox, Windows, Android)
      const [{ default: jsQR }, nativeDetector] = await Promise.all([
        import('jsqr'),
        (async (): Promise<BarcodeDetectorInstance | null> => {
          const Detector = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector
          if (!Detector) return null
          try {
            const supported = Detector.getSupportedFormats ? await Detector.getSupportedFormats() : ['qr_code']
            return supported.includes('qr_code') ? new Detector({ formats: ['qr_code'] }) : null
          } catch {
            return null
          }
        })(),
      ])

      if (myGen !== camGenRef.current || !videoRef.current || videoRef.current.srcObject !== stream) return

      let detector: BarcodeDetectorInstance | null = nativeDetector
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d', { willReadFrequently: true })

      aliveRef.current = true
      let lastTick = 0
      const loop = async (ts: number) => {
        if (!aliveRef.current || !videoRef.current || !videoRef.current.srcObject) return
        const el = videoRef.current
        if (ts - lastTick >= 120 && el.readyState >= 2 && el.videoWidth > 0 && el.videoHeight > 0) {
          lastTick = ts
          let raw: string | undefined
          if (detector) {
            try {
              const hits = await detector.detect(el)
              raw = hits[0]?.rawValue
            } catch {
              // Fall back seamlessly to jsQR if native BarcodeDetector fails on this platform
              detector = null
            }
          }
          if (!raw && ctx) {
            const maxDim = 640
            const scale = Math.min(1, maxDim / Math.max(el.videoWidth, el.videoHeight))
            const w = Math.max(1, Math.round(el.videoWidth * scale))
            const h = Math.max(1, Math.round(el.videoHeight * scale))
            if (canvas.width !== w || canvas.height !== h) {
              canvas.width = w
              canvas.height = h
            }
            ctx.drawImage(el, 0, 0, w, h)
            const img = ctx.getImageData(0, 0, w, h)
            const hit = jsQR(img.data, w, h, { inversionAttempts: 'attemptBoth' })
            if (hit?.data) raw = hit.data
          }
          if (raw) {
            // Immediately close the camera so staff get clear confirmation and cannot accidentally double-scan
            void processRawCode(raw, true)
            return
          }
        }
        if (aliveRef.current && videoRef.current?.srcObject) {
          rafRef.current = requestAnimationFrame(loop)
        }
      }
      rafRef.current = requestAnimationFrame(loop)
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        stopCamera()
      })
    } catch {
      if (myGen === camGenRef.current) {
        stopCamera()
        setCamError('Camera permission denied or unavailable. Use Scan Photo, manual code, or USB scanner below.')
      }
    }
  }

  const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setCamError('')
    setScanAlert(null)
    try {
      const { default: jsQR } = await import('jsqr')
      const url = URL.createObjectURL(file)
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image()
          el.onload = () => resolve(el)
          el.onerror = () => reject(new Error('Could not read image'))
          el.src = url
        })
        const maxDim = 1280
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1))
        const w = Math.max(1, Math.round(img.naturalWidth * scale))
        const h = Math.max(1, Math.round(img.naturalHeight * scale))
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        if (!ctx) throw new Error('Canvas unavailable')
        ctx.drawImage(img, 0, 0, w, h)
        const data = ctx.getImageData(0, 0, w, h)
        const hit = jsQR(data.data, w, h, { inversionAttempts: 'attemptBoth' })
        if (!hit?.data) {
          setCamError('No QR code found in that image. Try cropping closer to the QR pass or use live camera.')
          return
        }
        await processRawCode(hit.data, true)
      } finally {
        URL.revokeObjectURL(url)
      }
    } catch {
      setCamError('Could not decode that image. Try another photo or enter the member code below.')
    }
  }

  const submitManual = (e: React.FormEvent) => {
    e.preventDefault()
    if (!manual.trim()) return
    const val = manual.trim()
    setManual('')
    void processRawCode(val, camActive)
  }

  return (
    <section className="panel flex flex-col gap-4 p-4 sm:p-5">
      <SectionTitle
        action={
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleImageFile}
            />
            <Button size="sm" variant="outline" onClick={() => fileInputRef.current?.click()}>
              <Upload className="size-4" /> Scan Photo
            </Button>
            {camActive ? (
              <Button size="sm" variant="outline" onClick={stopCamera}>
                <CameraOff className="size-4" /> Stop Camera
              </Button>
            ) : (
              <Button size="sm" loading={camStarting} onClick={startCamera}>
                <Camera className="size-4" /> {scanAlert ? 'Scan Next' : 'Start Camera Scan'}
              </Button>
            )}
          </div>
        }
      >
        QR Pass Scanner
      </SectionTitle>

      {scanAlert && !camActive && (
        <div
          role="alert"
          className={cn(
            'flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between',
            scanAlert.tone === 'success' && 'border-lime/50 bg-lime/10',
            scanAlert.tone === 'warning' && 'border-amber/50 bg-amber/10',
            scanAlert.tone === 'error' && 'border-primary/50 bg-primary/10',
          )}
        >
          <div className="flex min-w-0 items-start gap-3">
            <div
              className={cn(
                'grid size-10 shrink-0 place-items-center rounded-xl border',
                scanAlert.tone === 'success' && 'border-lime/40 bg-lime/15 text-lime',
                scanAlert.tone === 'warning' && 'border-amber/40 bg-amber/15 text-amber',
                scanAlert.tone === 'error' && 'border-primary/40 bg-primary/15 text-ember',
              )}
            >
              {scanAlert.tone === 'success' ? (
                <Check className="size-5" />
              ) : (
                <AlertTriangle className="size-5" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    'font-display text-base font-bold tracking-wide uppercase',
                    scanAlert.tone === 'success' && 'text-lime',
                    scanAlert.tone === 'warning' && 'text-amber',
                    scanAlert.tone === 'error' && 'text-ember',
                  )}
                >
                  {scanAlert.title}
                </span>
                {scanAlert.memberCode && (
                  <span className="rounded-md border border-line bg-ink/60 px-2 py-0.5 font-mono text-[11px] text-silver">
                    {scanAlert.memberCode}
                  </span>
                )}
                <span className="font-mono text-[11px] text-dim">{scanAlert.at}</span>
              </div>
              {scanAlert.memberName && (
                <div className="mt-0.5 truncate text-sm font-semibold text-white">{scanAlert.memberName}</div>
              )}
              <p className="mt-0.5 text-xs text-silver">{scanAlert.detail}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button size="sm" variant="ghost" onClick={() => setScanAlert(null)}>
              Dismiss
            </Button>
            <Button size="sm" onClick={startCamera}>
              <Camera className="size-4" /> Scan Next
            </Button>
          </div>
        </div>
      )}

      <div className="relative h-64 overflow-hidden rounded-2xl border border-line-soft bg-ink/80">
        <video
          ref={videoRef}
          muted
          playsInline
          autoPlay
          className={cn(
            'absolute inset-0 h-full w-full object-cover transition-opacity duration-200',
            camActive ? 'opacity-100' : 'pointer-events-none opacity-0',
          )}
        />
        {camActive && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="relative size-44 rounded-2xl border-2 border-primary/80 shadow-[0_0_0_9999px_color-mix(in_srgb,var(--color-ink)_45%,transparent)]" />
            <span className="absolute bottom-3 rounded-full border border-line bg-ink/80 px-3 py-1 font-mono text-[10.5px] tracking-wider text-lime uppercase">
              Scanning live · align QR inside frame
            </span>
          </div>
        )}
        {!camActive && (
          <div className="relative flex h-full flex-col items-center justify-center gap-3 p-4 text-center text-mute">
            <div
              className={cn(
                'grid size-14 place-items-center rounded-2xl border',
                scanAlert?.tone === 'success'
                  ? 'border-lime/40 bg-lime/15 text-lime'
                  : 'border-line bg-steel text-primary',
              )}
            >
              {processing ? (
                <RefreshCw className="size-6 animate-spin" />
              ) : scanAlert?.tone === 'success' ? (
                <Check className="size-7" />
              ) : (
                <QrCode className="size-7" />
              )}
            </div>
            <p className="max-w-xs text-xs">
              {processing
                ? 'Completing check-in…'
                : scanAlert?.tone === 'success'
                  ? `Camera closed after ${scanAlert.action === 'checkout' ? 'check-out' : 'check-in'}. Tap Scan Next for the next member.`
                  : 'Start live camera scan on any phone or laptop, upload a pass photo, or focus the input below for a desk USB scanner.'}
            </p>
          </div>
        )}
      </div>

      {camError && <p className="text-xs text-amber">{camError}</p>}

      <form onSubmit={submitManual} className="flex gap-2">
        <Input
          autoFocus
          value={manual}
          onChange={(e) => setManual(e.target.value)}
          placeholder={`Scan QR payload or enter ${client.prefix}-0001...`}
          className="font-mono"
        />
        <Button type="submit">Scan</Button>
      </form>
    </section>
  )
}

export default function CheckIn() {
  const members = useMembers()
  const today = useTodayAttendance()
  const settings = useSettings()
  const checkIn = useCheckIn()
  const checkOut = useCheckOut()
  const bulkCheckIn = useBulkCheckIn()
  const bulkCheckOut = useBulkCheckOut()
  const autoCheckout = useAutoCheckout()
  const [params, setParams] = useSearchParams()
  const mode = (params.get('m') as 'desk' | 'qr' | 'peak') || 'desk'
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<DeskFilter>('regulars')
  const [pending, setPending] = useState<string | null>(null)
  const [selectedIn, setSelectedIn] = useState<Set<string>>(() => new Set())
  const [selectedOut, setSelectedOut] = useState<Set<string>>(() => new Set())
  const [mobilePane, setMobilePane] = useState<'desk' | 'floor'>('desk')
  const input = useRef<HTMLInputElement>(null)
  const now = useNow()

  const shiftPolicy = useMemo(() => resolveShiftPolicy(settings.data), [settings.data])

  const openMap = useMemo(
    () => new Map((today.data ?? []).filter((a) => !a.check_out).map((a) => [a.member_id, a])),
    [today.data],
  )
  const floor = useMemo(() => (today.data ?? []).filter((a) => !a.check_out), [today.data])
  const done = useMemo(() => (today.data ?? []).filter((a) => a.check_out), [today.data])

  const memberById = useMemo(() => new Map((members.data ?? []).map((m) => [m.id, m])), [members.data])

  const results = useMemo(() => {
    const list = (members.data ?? []).filter((m) => !m.archived && !openMap.has(m.id))
    const needle = q.trim().toLowerCase()
    if (needle) {
      const digits = needle.replace(/\D/g, '')
      return list
        .filter(
          (m) =>
            m.full_name.toLowerCase().includes(needle) ||
            (digits.length >= 3 && (m.phone.includes(digits) || String(m.member_no) === digits.replace(/^0+/, ''))) ||
            memberCode(m.member_no).toLowerCase() === needle,
        )
        .slice(0, 40)
    }
    if (filter === 'active') {
      return list
        .filter((m) => m.status === 'active' || m.status === 'expiring')
        .sort((a, b) => a.full_name.localeCompare(b.full_name))
        .slice(0, 60)
    }
    if (filter === 'all') {
      return list.slice(0, 60)
    }
    return list
      .filter((m) => m.last_check_in && (m.status === 'active' || m.status === 'expiring'))
      .sort((a, b) => (b.last_check_in ?? '').localeCompare(a.last_check_in ?? ''))
      .slice(0, 16)
  }, [members.data, openMap, q, filter])

  // Prune selections that are no longer eligible (e.g. checked in or checked out externally)
  const activeSelectedIn = useMemo(() => {
    const next: string[] = []
    for (const id of selectedIn) {
      const m = memberById.get(id)
      if (m && !m.archived && !openMap.has(id)) next.push(id)
    }
    return next
  }, [selectedIn, memberById, openMap])

  const activeSelectedInSet = useMemo(() => new Set(activeSelectedIn), [activeSelectedIn])

  const selectedBlockedCount = useMemo(
    () =>
      activeSelectedIn.filter((id) => {
        const m = memberById.get(id)
        return m && (m.status === 'expired' || m.status === 'new')
      }).length,
    [activeSelectedIn, memberById],
  )

  const floorIdSet = useMemo(() => new Set(floor.map((a) => a.id)), [floor])
  const activeSelectedOut = useMemo(() => {
    const next: string[] = []
    for (const id of selectedOut) {
      if (floorIdSet.has(id)) next.push(id)
    }
    return next
  }, [selectedOut, floorIdSet])

  const activeSelectedOutSet = useMemo(() => new Set(activeSelectedOut), [activeSelectedOut])

  const allVisibleSelected = results.length > 0 && results.every((m) => activeSelectedInSet.has(m.id))
  const allFloorSelected = floor.length > 0 && floor.every((a) => activeSelectedOutSet.has(a.id))

  const toggleSelectIn = (memberId: string) => {
    setSelectedIn((prev) => {
      const next = new Set(prev)
      if (next.has(memberId)) next.delete(memberId)
      else next.add(memberId)
      return next
    })
  }

  const toggleSelectVisible = () => {
    setSelectedIn((prev) => {
      const next = new Set(prev)
      if (allVisibleSelected) {
        for (const m of results) next.delete(m.id)
      } else {
        for (const m of results) next.add(m.id)
      }
      return next
    })
  }

  const toggleSelectOut = (attendanceId: string) => {
    setSelectedOut((prev) => {
      const next = new Set(prev)
      if (next.has(attendanceId)) next.delete(attendanceId)
      else next.add(attendanceId)
      return next
    })
  }

  const toggleSelectAllFloor = () => {
    if (allFloorSelected) {
      setSelectedOut(new Set())
    } else {
      setSelectedOut(new Set(floor.map((a) => a.id)))
    }
  }

  const doIn = async (m: MemberOverview): Promise<boolean> => {
    setPending(m.id)
    try {
      await checkIn.mutateAsync(m.id)
      setSelectedIn((prev) => {
        if (!prev.has(m.id)) return prev
        const next = new Set(prev)
        next.delete(m.id)
        return next
      })
      if (m.status === 'expired' || m.status === 'new') {
        toast.warning(`${m.full_name} checked in — plan is ${m.status === 'new' ? 'not started' : 'expired'}!`)
      } else if (m.overdue_amount > 0) {
        toast.warning(`${m.full_name} checked in — ${inr(m.overdue_amount)} overdue`)
      } else {
        toast.success(`${m.full_name} checked in`)
      }
      setQ('')
      input.current?.focus()
      return true
    } catch (e) {
      toast.error((e as Error).message)
      return false
    } finally {
      setPending(null)
    }
  }

  const doBulkIn = async () => {
    if (activeSelectedIn.length === 0) return
    try {
      const res = await bulkCheckIn.mutateAsync(activeSelectedIn)
      const checkedMembers = res.member_ids.map((id) => memberById.get(id)).filter((m): m is MemberOverview => !!m)
      const blocked = checkedMembers.filter((m) => m.status === 'expired' || m.status === 'new').length
      const parts = [`Checked in ${res.checked_in} member${res.checked_in === 1 ? '' : 's'}`]
      if (res.already_in > 0) parts.push(`${res.already_in} already on floor`)
      if (res.skipped > 0) parts.push(`${res.skipped} skipped`)
      if (blocked > 0) {
        toast.warning(`${parts.join(' · ')} (${blocked} with expired/no plan)`)
      } else if (res.checked_in > 0) {
        toast.success(parts.join(' · '))
      } else {
        toast.info(parts.join(' · '))
      }
      setSelectedIn(new Set())
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  const doBulkOut = async (ids: string[]) => {
    if (ids.length === 0) return
    try {
      const res = await bulkCheckOut.mutateAsync(ids)
      toast.success(`Checked out ${res.checked_out} member${res.checked_out === 1 ? '' : 's'}`)
      setSelectedOut(new Set())
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  const doSyncAutoCheckout = async () => {
    try {
      const count = await autoCheckout.mutateAsync()
      if (count > 0) {
        toast.success(`Auto checked out ${count} shift-expired visit${count === 1 ? '' : 's'}`)
      } else {
        toast.info('All open visits are within their shift window')
      }
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  const scanBusyRef = useRef(false)
  const [passDoneAlert, setPassDoneAlert] = useState<QrScanFeedback | null>(null)

  const scanParam = params.get('p') ?? params.get('scan')
  const scannedQr = useMemo(() => (scanParam ? parseMemberQrPayload(scanParam) : null), [scanParam])
  const scannedWrongClub = Boolean(scannedQr?.clubSlug && scannedQr.clubSlug !== slug)
  const scannedMember = useMemo(() => {
    if (!scannedQr || scannedWrongClub) return null
    return (
      (members.data ?? []).find(
        (m) =>
          !m.archived &&
          memberCode(m.member_no) === scannedQr.code &&
          (!scannedQr.idPrefix || m.id.toLowerCase().startsWith(scannedQr.idPrefix)),
      ) ?? null
    )
  }, [members.data, scannedQr, scannedWrongClub])
  const scannedOpen = scannedMember ? openMap.get(scannedMember.id) : undefined

  const clearScanParam = () => {
    const next = new URLSearchParams(params)
    next.delete('p')
    next.delete('scan')
    setParams(next, { replace: true })
  }

  const confirmScannedPass = async () => {
    if (!scannedMember) return
    const code = memberCode(scannedMember.member_no)
    const nowLabel = fmtTime(new Date().toISOString())
    setPending(scannedMember.id)
    try {
      if (scannedOpen) {
        await checkOut.mutateAsync(scannedOpen.id)
        toast.success(`${scannedMember.full_name} checked out via QR`)
        setPassDoneAlert({
          tone: 'success',
          action: 'checkout',
          title: 'Check-out Done',
          memberName: scannedMember.full_name,
          memberCode: code,
          detail: `${scannedMember.full_name} has been checked out.`,
          at: nowLabel,
        })
      } else {
        const ok = await doIn(scannedMember)
        if (ok) {
          setPassDoneAlert({
            tone:
              scannedMember.status === 'expired' || scannedMember.status === 'new' || scannedMember.overdue_amount > 0
                ? 'warning'
                : 'success',
            action: 'checkin',
            title: 'Check-in Done',
            memberName: scannedMember.full_name,
            memberCode: code,
            detail:
              scannedMember.status === 'expired' || scannedMember.status === 'new'
                ? `Checked in — plan is ${scannedMember.status === 'new' ? 'not started' : 'expired'}.`
                : scannedMember.overdue_amount > 0
                  ? `Checked in — ${inr(scannedMember.overdue_amount)} overdue.`
                  : `${scannedMember.full_name} checked in successfully.`,
            at: nowLabel,
          })
        }
      }
      clearScanParam()
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setPending(null)
    }
  }

  const handleQrRaw = async (raw: string): Promise<QrScanFeedback | null> => {
    if (scanBusyRef.current) return null
    const nowLabel = fmtTime(new Date().toISOString())
    const parsed = parseMemberQrPayload(raw)
    if (!parsed) {
      toast.error('Unrecognized QR code or member number')
      return {
        tone: 'error',
        action: 'error',
        title: 'Invalid QR Code',
        detail: 'Unrecognized QR code or member number.',
        at: nowLabel,
      }
    }
    if (parsed.clubSlug && parsed.clubSlug !== slug) {
      toast.error('This QR pass belongs to another club')
      return {
        tone: 'error',
        action: 'error',
        title: 'Wrong Club Pass',
        detail: `This QR pass belongs to another club (${parsed.clubSlug}).`,
        at: nowLabel,
      }
    }
    const match = (members.data ?? []).find(
      (m) =>
        !m.archived &&
        memberCode(m.member_no) === parsed.code &&
        (!parsed.idPrefix || m.id.toLowerCase().startsWith(parsed.idPrefix)),
    )
    if (!match) {
      toast.error(`Member ${parsed.code} not found in active roll`)
      return {
        tone: 'error',
        action: 'error',
        title: 'Member Not Found',
        memberCode: parsed.code,
        detail: `Member ${parsed.code} was not found in the active roll.`,
        at: nowLabel,
      }
    }
    const code = memberCode(match.member_no)
    scanBusyRef.current = true
    try {
      const existingOpen = openMap.get(match.id)
      if (existingOpen) {
        await checkOut.mutateAsync(existingOpen.id)
        toast.success(`${match.full_name} checked out via QR`)
        return {
          tone: 'success',
          action: 'checkout',
          title: 'Check-out Done',
          memberName: match.full_name,
          memberCode: code,
          detail: `${match.full_name} has been checked out.`,
          at: nowLabel,
        }
      }
      const ok = await doIn(match)
      if (!ok) {
        return {
          tone: 'error',
          action: 'error',
          title: 'Check-in Failed',
          memberName: match.full_name,
          memberCode: code,
          detail: 'Could not complete check-in. Please try again.',
          at: nowLabel,
        }
      }
      if (match.status === 'expired' || match.status === 'new') {
        return {
          tone: 'warning',
          action: 'checkin',
          title: 'Check-in Done (Plan Alert)',
          memberName: match.full_name,
          memberCode: code,
          detail: `Checked in — plan is ${match.status === 'new' ? 'not started' : 'expired'}.`,
          at: nowLabel,
        }
      }
      if (match.overdue_amount > 0) {
        return {
          tone: 'warning',
          action: 'checkin',
          title: 'Check-in Done (Dues Pending)',
          memberName: match.full_name,
          memberCode: code,
          detail: `Checked in — ${inr(match.overdue_amount)} overdue.`,
          at: nowLabel,
        }
      }
      return {
        tone: 'success',
        action: 'checkin',
        title: 'Check-in Done',
        memberName: match.full_name,
        memberCode: code,
        detail: `${match.full_name} checked in successfully.`,
        at: nowLabel,
      }
    } catch (e) {
      const message = (e as Error).message
      toast.error(message)
      return {
        tone: 'error',
        action: 'error',
        title: 'Check-in Failed',
        memberName: match.full_name,
        memberCode: code,
        detail: message,
        at: nowLabel,
      }
    } finally {
      scanBusyRef.current = false
    }
  }

  return (
    <>
      <PageHeader
        kicker={`${today.data?.length ?? 0} today`}
        title="Check-in"
        actions={
          <GlideTabs
            size="sm"
            value={mode}
            onChange={(id) => {
              const next = new URLSearchParams(params)
              if (id === 'desk') next.delete('m')
              else next.set('m', id)
              setParams(next, { replace: true })
            }}
            items={[
              { id: 'desk', label: <><Search className="size-3.5" /><span>Desk Search</span></> },
              { id: 'qr', label: <><QrCode className="size-3.5" /><span>QR Scan</span></> },
              { id: 'peak', label: <><Flame className="size-3.5" /><span>Peak Hours</span></> },
            ]}
          />
        }
      />

      {!scanParam && passDoneAlert && (
        <section
          role="alert"
          className={cn(
            'panel mb-3.5 flex flex-col gap-3 p-3.5 sm:mb-4 sm:flex-row sm:items-center sm:justify-between sm:p-4',
            passDoneAlert.tone === 'success' && 'border-lime/50 bg-lime/10',
            passDoneAlert.tone === 'warning' && 'border-amber/50 bg-amber/10',
          )}
        >
          <div className="flex min-w-0 items-center gap-3">
            <div
              className={cn(
                'grid size-10 shrink-0 place-items-center rounded-xl border',
                passDoneAlert.tone === 'success' && 'border-lime/40 bg-lime/15 text-lime',
                passDoneAlert.tone === 'warning' && 'border-amber/40 bg-amber/15 text-amber',
              )}
            >
              {passDoneAlert.tone === 'success' ? (
                <Check className="size-5" />
              ) : (
                <AlertTriangle className="size-5" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    'font-display text-base font-bold tracking-wide uppercase',
                    passDoneAlert.tone === 'success' ? 'text-lime' : 'text-amber',
                  )}
                >
                  {passDoneAlert.title}
                </span>
                {passDoneAlert.memberCode && (
                  <span className="rounded-md border border-line bg-ink/60 px-2 py-0.5 font-mono text-[11px] text-silver">
                    {passDoneAlert.memberCode}
                  </span>
                )}
                <span className="font-mono text-[11px] text-dim">{passDoneAlert.at}</span>
              </div>
              <p className="mt-0.5 text-xs text-silver">{passDoneAlert.detail}</p>
            </div>
          </div>
          <Button size="sm" variant="ghost" onClick={() => setPassDoneAlert(null)}>
            Dismiss
          </Button>
        </section>
      )}

      {scanParam && (
        <section className="panel mb-3.5 border-primary/50 bg-primary/[0.08] p-3.5 sm:mb-4 sm:p-4">
          {members.isLoading || today.isLoading ? (
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-sm text-silver">
                <QrCode className="size-4 text-primary" />
                <span>Looking up scanned QR pass…</span>
              </div>
              <Button size="sm" variant="ghost" onClick={clearScanParam}>
                Dismiss
              </Button>
            </div>
          ) : !scannedQr ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm text-amber">
                <AlertTriangle className="size-4 shrink-0" />
                <span>Unrecognized QR pass payload.</span>
              </div>
              <Button size="sm" variant="ghost" onClick={clearScanParam}>
                Dismiss
              </Button>
            </div>
          ) : scannedWrongClub ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm text-amber">
                <AlertTriangle className="size-4 shrink-0" />
                <span>This QR pass belongs to a different club ({scannedQr.clubSlug}).</span>
              </div>
              <Button size="sm" variant="ghost" onClick={clearScanParam}>
                Dismiss
              </Button>
            </div>
          ) : !scannedMember ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm text-amber">
                <AlertTriangle className="size-4 shrink-0" />
                <span>Member {scannedQr.code} was not found in the active roll.</span>
              </div>
              <Button size="sm" variant="ghost" onClick={clearScanParam}>
                Dismiss
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <PlateAvatar name={scannedMember.full_name} gender={scannedMember.gender} size={44} />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 font-mono text-[10.5px] tracking-wider text-primary uppercase">
                      <QrCode className="size-3" /> QR Pass Ready
                    </span>
                    <span className="font-mono text-xs text-dim">{memberCode(scannedMember.member_no)}</span>
                    <Stamp status={scannedMember.status === 'new' ? 'new' : scannedMember.status}>
                      {scannedMember.status}
                    </Stamp>
                  </div>
                  <div className="mt-0.5 truncate font-display text-lg font-bold tracking-wide text-white uppercase">
                    {scannedMember.full_name}
                  </div>
                  <div className="text-xs text-mute">
                    {scannedOpen
                      ? `Currently on floor since ${fmtTime(scannedOpen.check_in)}`
                      : scannedMember.overdue_amount > 0
                        ? `Overdue balance: ${inr(scannedMember.overdue_amount)}`
                        : scannedMember.plan_name || 'Ready for check-in'}
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Button size="sm" variant="ghost" onClick={clearScanParam}>
                  Dismiss
                </Button>
                <Button
                  size="sm"
                  loading={pending === scannedMember.id}
                  onClick={confirmScannedPass}
                  className="flex-1 sm:flex-none"
                >
                  {scannedOpen ? (
                    <>
                      <LogOut className="size-4" /> Check Out Now
                    </>
                  ) : (
                    <>
                      <DoorOpen className="size-4" /> Check In Now
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </section>
      )}

      {mode !== 'peak' && (
        <ShiftPolicyStrip
          policy={shiftPolicy}
          now={now}
          onSync={doSyncAutoCheckout}
        />
      )}

      {mode === 'peak' ? (
        <PeakHoursGrid />
      ) : (
        <>
          {/* Mobile Pane Switcher: GlideTabs between Check-In Desk & On the Floor */}
          <div className="mb-3 xl:hidden">
            <GlideTabs
              fullWidth
              value={mobilePane}
              onChange={setMobilePane}
              tone={mobilePane === 'floor' ? 'lime' : 'primary'}
              items={[
                {
                  id: 'desk',
                  label: (
                    <>
                      <DoorOpen className="size-3.5" />
                      <span>{mode === 'qr' ? 'QR Scanner' : 'Check-In Desk'}</span>
                    </>
                  ),
                },
                {
                  id: 'floor',
                  label: (
                    <>
                      <Timer className="size-3.5 text-lime" />
                      <span>On Floor</span>
                    </>
                  ),
                  badge: (
                    <span className="num rounded-md bg-lime/15 px-1.5 py-0.5 font-mono text-[10.5px] text-lime">
                      {floor.length}
                    </span>
                  ),
                },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <section className={cn('min-w-0', mobilePane !== 'desk' && 'hidden xl:block')}>
            {mode === 'qr' ? (
              <QrScannerPanel onCode={handleQrRaw} />
            ) : (
              <>
                <div className="panel grain relative overflow-hidden p-1.5">
                  <div className="pointer-events-none absolute -top-16 right-10 size-40 rounded-full bg-primary/15 blur-3xl" />
                  <div className="relative flex items-center">
                    <Search className="pointer-events-none absolute left-4 size-5 text-mute" />
                    <input
                      ref={input}
                      autoFocus
                      value={q}
                      onChange={(e) => setQ(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && results.length === 1 && activeSelectedIn.length === 0) {
                          doIn(results[0]!)
                        }
                        if (e.key === 'Escape') setQ('')
                      }}
                      placeholder="Name, phone or member no."
                      className="h-14 w-full min-w-0 rounded-[14px] bg-transparent pr-14 pl-12 text-[17px] text-white outline-none placeholder:text-dim"
                    />
                    {q && (
                      <button
                        type="button"
                        onClick={() => setQ('')}
                        className="absolute right-2 grid size-10 cursor-pointer place-items-center rounded-xl text-mute hover:bg-white/5 hover:text-white"
                        aria-label="Clear"
                      >
                        <X className="size-4" />
                      </button>
                    )}
                  </div>
                </div>

                <AnimatePresence>
                  {activeSelectedIn.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 12 }}
                      className="panel fixed inset-x-3 bottom-[calc(4.6rem+env(safe-area-inset-bottom))] z-30 flex flex-col gap-2.5 border-primary/60 bg-coal/95 p-3 shadow-[0_12px_36px_-8px_color-mix(in_srgb,var(--color-black)_85%,transparent)] backdrop-blur-md sm:flex-row sm:items-center sm:justify-between xl:static xl:mt-3 xl:bg-primary/[0.08] xl:shadow-none"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-white">
                          <Users className="size-4 text-primary" />
                          {activeSelectedIn.length} selected for bulk check-in
                        </span>
                        {selectedBlockedCount > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-amber/35 bg-amber/10 px-2 py-0.5 font-mono text-[11px] text-amber">
                            <AlertTriangle className="size-3" />
                            {selectedBlockedCount} expired / no plan
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setSelectedIn(new Set())}
                          disabled={bulkCheckIn.isPending}
                        >
                          Clear
                        </Button>
                        <Button
                          size="sm"
                          loading={bulkCheckIn.isPending}
                          onClick={doBulkIn}
                          className="flex-1 sm:flex-none"
                        >
                          <DoorOpen className="size-4" />
                          Bulk Check-In ({activeSelectedIn.length})
                        </Button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="mt-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <SectionTitle>
                        {q ? `Results (${results.length})` : filter === 'regulars' ? 'Regulars' : filter === 'active' ? 'Active Roll' : 'All Members'}
                      </SectionTitle>
                      {!q && (
                        <div className="flex gap-1 rounded-lg border border-line-soft bg-coal p-0.5">
                          {(
                            [
                              ['regulars', 'Regulars'],
                              ['active', 'Active'],
                              ['all', 'All'],
                            ] as const
                          ).map(([id, label]) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => setFilter(id)}
                              className={cn(
                                'h-7 cursor-pointer rounded-md px-2.5 text-[11.5px] font-medium transition-colors',
                                filter === id ? 'bg-iron text-white' : 'text-mute hover:text-silver',
                              )}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {results.length > 0 && (
                      <button
                        type="button"
                        onClick={toggleSelectVisible}
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-line-soft bg-coal px-2.5 text-xs font-medium text-silver transition-colors hover:border-primary/50 hover:text-white"
                      >
                        {allVisibleSelected ? <CheckSquare className="size-3.5 text-primary" /> : <Square className="size-3.5 text-mute" />}
                        {allVisibleSelected ? 'Unselect visible' : `Select visible (${results.length})`}
                      </button>
                    )}
                  </div>

                  <SkeletonHandoff
                    loading={members.isLoading}
                    skeleton={
                      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                        {Array.from({ length: 6 }, (_, i) => (
                          <Skeleton key={i} className="h-[70px] rounded-[18px]" />
                        ))}
                      </div>
                    }
                  >
                    {results.length === 0 ? (
                      <div className="panel">
                        <Empty icon={<UserX className="size-5" />} label={q ? 'No match' : 'Everyone in this filter is already on the floor'} />
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                        <AnimatePresence mode="popLayout">
                          {results.map((m) => (
                            <MemberTile
                              key={m.id}
                              m={m}
                              selected={activeSelectedInSet.has(m.id)}
                              onToggleSelect={() => toggleSelectIn(m.id)}
                              busy={pending === m.id}
                              onCheckIn={() => doIn(m)}
                            />
                          ))}
                        </AnimatePresence>
                      </div>
                    )}
                  </SkeletonHandoff>
                </div>
              </>
            )}
          </section>

          <section className={cn('panel flex min-w-0 flex-col self-start p-4 sm:p-5', mobilePane !== 'floor' && 'hidden xl:flex')}>
            <SectionTitle
              action={
                <span className="flex items-center gap-2 font-mono text-[13px] text-lime">
                  {floor.length > 0 && <span className="size-2 animate-pulse-dot rounded-full bg-lime" />}
                  {floor.length}
                </span>
              }
            >
              On the floor
            </SectionTitle>

            {floor.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line-soft bg-ink/60 px-2.5 py-2">
                <button
                  type="button"
                  onClick={toggleSelectAllFloor}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-silver transition-colors hover:bg-white/[0.04] hover:text-white"
                >
                  {allFloorSelected ? <CheckSquare className="size-4 text-primary" /> : <Square className="size-4 text-mute" />}
                  {activeSelectedOut.length > 0 ? `${activeSelectedOut.length} selected` : 'Select all'}
                </button>

                <div className="flex flex-wrap items-center gap-1.5">
                  {activeSelectedOut.length > 0 ? (
                    <>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setSelectedOut(new Set())}
                        disabled={bulkCheckOut.isPending}
                      >
                        Clear
                      </Button>
                      <Button
                        size="sm"
                        loading={bulkCheckOut.isPending}
                        onClick={() => doBulkOut(activeSelectedOut)}
                      >
                        <LogOut className="size-3.5" />
                        Bulk Out ({activeSelectedOut.length})
                      </Button>
                    </>
                  ) : floor.length > 1 ? (
                    <HoldToConfirmButton
                      size="sm"
                      variant="danger"
                      holdingLabel={`Releasing ${floor.length}…`}
                      disabled={bulkCheckOut.isPending}
                      onConfirm={() => doBulkOut(floor.map((a) => a.id))}
                    >
                      <LogOut className="size-3.5" />
                      Hold: Out All ({floor.length})
                    </HoldToConfirmButton>
                  ) : null}
                </div>
              </div>
            )}

            <div className="mt-3 flex flex-col gap-1">
              {today.isLoading ? (
                <Skeleton className="h-28" />
              ) : floor.length === 0 ? (
                <Empty icon={<Timer className="size-5" />} label="Nobody in right now" />
              ) : (
                <AnimatePresence initial={false}>
                  {floor.map((a) => {
                    const selected = activeSelectedOutSet.has(a.id)
                    const shiftInfo = getSessionShiftInfo(a.check_in, shiftPolicy)
                    return (
                      <motion.div
                        key={a.id}
                        layout
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 8 }}
                        className={cn(
                          'flex min-h-14 min-w-0 items-center gap-2.5 rounded-xl px-1.5 py-2 transition-colors',
                          selected && 'bg-primary/[0.08] ring-1 ring-primary/40',
                        )}
                      >
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={selected}
                          aria-label={`Select ${a.members.full_name} for bulk check-out`}
                          onClick={() => toggleSelectOut(a.id)}
                          className={cn(
                            'grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg border transition-colors',
                            selected
                              ? 'border-primary bg-primary text-white'
                              : 'border-line bg-ink/70 text-transparent hover:border-primary/60',
                          )}
                        >
                          <Check className="size-4" />
                        </button>
                        <Link to={`/admin/members/${a.members.id}`} className="flex min-w-0 flex-1 items-center gap-2.5">
                          <PlateAvatar name={a.members.full_name} gender={a.members.gender} size={38} />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[14px] text-white">{a.members.full_name}</div>
                            <div className="num flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono text-[11px] text-mute">
                              <span>
                                {fmtTime(a.check_in)} · <span className="text-lime">{elapsed(a.check_in, now)}</span>
                              </span>
                              <span
                                className={cn(
                                  'rounded px-1.5 py-0.5 text-[10px]',
                                  shiftInfo.shift === 'morning'
                                    ? 'bg-amber/10 text-amber'
                                    : 'bg-white/[0.05] text-silver',
                                )}
                              >
                                {shiftInfo.label} · Auto {shiftInfo.autoCheckoutLabel}
                              </span>
                            </div>
                          </div>
                        </Link>
                        <Button
                          size="sm"
                          variant="outline"
                          className="shrink-0"
                          loading={checkOut.isPending && checkOut.variables === a.id}
                          onClick={() =>
                            checkOut
                              .mutateAsync(a.id)
                              .then(() => {
                                setSelectedOut((prev) => {
                                  if (!prev.has(a.id)) return prev
                                  const next = new Set(prev)
                                  next.delete(a.id)
                                  return next
                                })
                                toast.success(`${a.members.full_name.split(' ')[0]} checked out`)
                              })
                              .catch((e) => toast.error((e as Error).message))
                          }
                        >
                          <LogOut className="size-3.5" />
                          Out
                        </Button>
                      </motion.div>
                    )
                  })}
                </AnimatePresence>
              )}
            </div>

            {done.length > 0 && (
              <>
                <div className="my-4 h-px bg-line-soft" />
                <div className="label-caps mb-2">Left today · {done.length}</div>
                <div className="flex max-h-[320px] flex-col gap-0.5 overflow-x-hidden overflow-y-auto">
                  {done.map((a) => (
                    <Link
                      key={a.id}
                      to={`/admin/members/${a.members.id}`}
                      className="flex min-h-10 min-w-0 items-center justify-between gap-2 rounded-lg px-2 text-[13px] hover:bg-white/[0.03]"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="truncate text-silver">{a.members.full_name}</span>
                        {a.auto_checked_out && (
                          <span className="shrink-0 rounded border border-amber/35 bg-amber/10 px-1.5 py-0.5 font-mono text-[10px] tracking-wider text-amber uppercase">
                            Auto
                          </span>
                        )}
                      </span>
                      <span className="num shrink-0 font-mono text-[11.5px] text-dim">
                        {fmtTime(a.check_in)} – {fmtTime(a.check_out)}
                      </span>
                    </Link>
                  ))}
                </div>
              </>
            )}
          </section>
        </div>
        </>
      )}
    </>
  )
}
