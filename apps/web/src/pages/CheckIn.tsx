import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { toast } from 'sonner'
import { Camera, CameraOff, DoorOpen, Flame, LogOut, QrCode, Search, Timer, UserX, X } from 'lucide-react'
import { PageHeader } from '@/components/AppShell'
import { Button, Empty, Input, PlateAvatar, SectionTitle, Skeleton, Stamp } from '@/components/ui'
import { useCheckIn, useCheckOut, useHourlyAttendance, useMembers, useTodayAttendance } from '@/lib/queries'
import { elapsed, fmtTime, inr, memberCode } from '@/lib/format'
import { parseMemberQrPayload } from '@/lib/qr'
import type { MemberOverview } from '@/lib/types'
import { cn } from '@/lib/utils'

function useNow(ms = 30_000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(id)
  }, [ms])
  return now
}

function MemberTile({ m, onCheckIn, busy }: { m: MemberOverview; onCheckIn: () => void; busy: boolean }) {
  const blocked = m.status === 'expired' || m.status === 'new'
  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.18 }}
      className="panel flex min-w-0 items-center gap-3 p-3"
    >
      <PlateAvatar name={m.full_name} gender={m.gender} size={44} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-[14.5px] font-medium text-white">{m.full_name}</div>
        <div className="mt-1 flex min-w-0 items-center gap-2">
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
      <Button onClick={onCheckIn} loading={busy} variant={blocked ? 'outline' : 'primary'} className="px-3.5">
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
    <section className="panel p-4 sm:p-5">
      <SectionTitle action={<span className="label-caps">Last 90 days · IST</span>}>Peak Hours Occupancy</SectionTitle>
      <p className="mt-2 text-xs text-mute">
        Darker / glowing cells highlight rush hours so you can schedule floor trainers and maintenance smartly.
      </p>
      <div className="mt-4 overflow-x-auto pb-2">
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

type BarcodeDetectorCtor = new (opts?: { formats?: string[] }) => {
  detect: (src: HTMLVideoElement) => Promise<{ rawValue?: string }[]>
}

function QrScannerPanel({ onCode }: { onCode: (raw: string) => void }) {
  const [camActive, setCamActive] = useState(false)
  const [camError, setCamError] = useState('')
  const [manual, setManual] = useState('')
  const videoRef = useRef<HTMLVideoElement>(null)
  const lastScanRef = useRef<{ val: string; ts: number }>({ val: '', ts: 0 })

  const stopCamera = useCallback(() => {
    const stream = videoRef.current?.srcObject as MediaStream | null
    stream?.getTracks().forEach((t) => t.stop())
    if (videoRef.current) videoRef.current.srcObject = null
    setCamActive(false)
  }, [])

  useEffect(() => () => stopCamera(), [stopCamera])

  const startCamera = async () => {
    setCamError('')
    const Detector = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamError('Camera API is unavailable on this browser. Use a USB QR/barcode gun or type the member code below.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      if (!videoRef.current) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      videoRef.current.srcObject = stream
      await videoRef.current.play()
      setCamActive(true)

      if (!Detector) {
        setCamError('Live QR auto-detect requires Chrome/Edge/Android WebView. You can scan with a USB scanner or enter code below.')
        return
      }
      const detector = new Detector({ formats: ['qr_code'] })
      let alive = true
      const loop = async () => {
        if (!alive || !videoRef.current || !videoRef.current.srcObject) return
        try {
          const hits = await detector.detect(videoRef.current)
          const raw = hits[0]?.rawValue
          if (raw) {
            const now = Date.now()
            if (raw !== lastScanRef.current.val || now - lastScanRef.current.ts > 3500) {
              lastScanRef.current = { val: raw, ts: now }
              onCode(raw)
            }
          }
        } catch {
          /* ignore single-frame decode errors */
        }
        if (alive && videoRef.current?.srcObject) requestAnimationFrame(loop)
      }
      requestAnimationFrame(loop)
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        alive = false
      })
    } catch {
      setCamError('Camera permission denied or unavailable. Use manual code or USB scanner below.')
    }
  }

  const submitManual = (e: React.FormEvent) => {
    e.preventDefault()
    if (!manual.trim()) return
    onCode(manual.trim())
    setManual('')
  }

  return (
    <section className="panel flex flex-col gap-4 p-4 sm:p-5">
      <SectionTitle
        action={
          camActive ? (
            <Button size="sm" variant="outline" onClick={stopCamera}>
              <CameraOff className="size-4" /> Stop Camera
            </Button>
          ) : (
            <Button size="sm" onClick={startCamera}>
              <Camera className="size-4" /> Start Camera Scan
            </Button>
          )
        }
      >
        QR Pass Scanner
      </SectionTitle>

      <div className="relative overflow-hidden rounded-2xl border border-line-soft bg-ink/80">
        <video
          ref={videoRef}
          muted
          playsInline
          className={cn('h-64 w-full object-cover', !camActive && 'hidden')}
        />
        {!camActive && (
          <div className="flex h-52 flex-col items-center justify-center gap-3 p-4 text-center text-mute">
            <div className="grid size-14 place-items-center rounded-2xl border border-line bg-steel text-primary">
              <QrCode className="size-7" />
            </div>
            <p className="max-w-xs text-xs">
              Point camera at a member&apos;s Digital QR Pass or focus the input below for a desk USB barcode scanner.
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
          placeholder="Scan QR payload or enter AF-0001 / TF-0001..."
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
  const checkIn = useCheckIn()
  const checkOut = useCheckOut()
  const [params, setParams] = useSearchParams()
  const mode = (params.get('m') as 'desk' | 'qr' | 'peak') || 'desk'
  const [q, setQ] = useState('')
  const [pending, setPending] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const now = useNow()

  const openMap = useMemo(
    () => new Map((today.data ?? []).filter((a) => !a.check_out).map((a) => [a.member_id, a])),
    [today.data],
  )
  const floor = (today.data ?? []).filter((a) => !a.check_out)
  const done = (today.data ?? []).filter((a) => a.check_out)

  const results = useMemo(() => {
    const list = (members.data ?? []).filter((m) => !m.archived && !openMap.has(m.id))
    const needle = q.trim().toLowerCase()
    if (!needle) {
      return list
        .filter((m) => m.last_check_in && (m.status === 'active' || m.status === 'expiring'))
        .sort((a, b) => (b.last_check_in ?? '').localeCompare(a.last_check_in ?? ''))
        .slice(0, 12)
    }
    const digits = needle.replace(/\D/g, '')
    return list
      .filter(
        (m) =>
          m.full_name.toLowerCase().includes(needle) ||
          (digits.length >= 3 && (m.phone.includes(digits) || String(m.member_no) === digits.replace(/^0+/, ''))) ||
          memberCode(m.member_no).toLowerCase() === needle,
      )
      .slice(0, 12)
  }, [members.data, openMap, q])

  const doIn = async (m: MemberOverview) => {
    setPending(m.id)
    try {
      await checkIn.mutateAsync(m.id)
      if (m.status === 'expired' || m.status === 'new') {
        toast.warning(`${m.full_name} checked in — plan is ${m.status === 'new' ? 'not started' : 'expired'}!`)
      } else if (m.overdue_amount > 0) {
        toast.warning(`${m.full_name} checked in — ${inr(m.overdue_amount)} overdue`)
      } else {
        toast.success(`${m.full_name} checked in`)
      }
      setQ('')
      input.current?.focus()
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setPending(null)
    }
  }

  const handleQrRaw = async (raw: string) => {
    const parsed = parseMemberQrPayload(raw)
    if (!parsed) {
      toast.error('Unrecognized QR code or member number')
      return
    }
    const match = (members.data ?? []).find(
      (m) =>
        !m.archived &&
        memberCode(m.member_no) === parsed.code &&
        (!parsed.idPrefix || m.id.toLowerCase().startsWith(parsed.idPrefix)),
    )
    if (!match) {
      toast.error(`Member ${parsed.code} not found in active roll`)
      return
    }
    const existingOpen = openMap.get(match.id)
    if (existingOpen) {
      await checkOut.mutateAsync(existingOpen.id)
      toast.success(`${match.full_name} checked out via QR`)
    } else {
      await doIn(match)
    }
  }

  return (
    <>
      <PageHeader
        kicker={`${today.data?.length ?? 0} today`}
        title="Check-in"
        actions={
          <div className="flex max-w-full gap-1 overflow-x-auto rounded-xl border border-line-soft bg-coal p-1">
            {(
              [
                ['desk', 'Desk Search', Search],
                ['qr', 'QR Scan', QrCode],
                ['peak', 'Peak Hours', Flame],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setParams(id === 'desk' ? {} : { m: id }, { replace: true })}
                className={cn(
                  'flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-medium whitespace-nowrap transition-colors',
                  mode === id
                    ? 'bg-iron text-white shadow-[0_0_0_1px_color-mix(in_srgb,var(--color-primary)_50%,transparent)]'
                    : 'text-mute hover:text-silver',
                )}
              >
                <Icon className="size-3.5" />
                {label}
              </button>
            ))}
          </div>
        }
      />

      {mode === 'peak' ? (
        <PeakHoursGrid />
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <section className="min-w-0">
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
                        if (e.key === 'Enter' && results.length === 1) doIn(results[0]!)
                        if (e.key === 'Escape') setQ('')
                      }}
                      placeholder="Name, phone or member no."
                      className="h-14 w-full min-w-0 rounded-[14px] bg-transparent pr-14 pl-12 text-[17px] text-white outline-none placeholder:text-dim"
                    />
                    {q && (
                      <button
                        onClick={() => setQ('')}
                        className="absolute right-2 grid size-10 cursor-pointer place-items-center rounded-xl text-mute hover:bg-white/5 hover:text-white"
                        aria-label="Clear"
                      >
                        <X className="size-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-4">
                  <SectionTitle className="mb-3">{q ? 'Results' : 'Regulars'}</SectionTitle>
                  {members.isLoading ? (
                    <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                      {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-[70px] rounded-[18px]" />)}
                    </div>
                  ) : results.length === 0 ? (
                    <div className="panel">
                      <Empty icon={<UserX className="size-5" />} label="No match" />
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                      <AnimatePresence mode="popLayout">
                        {results.map((m) => (
                          <MemberTile key={m.id} m={m} busy={pending === m.id} onCheckIn={() => doIn(m)} />
                        ))}
                      </AnimatePresence>
                    </div>
                  )}
                </div>
              </>
            )}
          </section>

          <section className="panel flex min-w-0 flex-col self-start p-4 sm:p-5">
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
            <div className="mt-3 flex flex-col gap-1">
              {today.isLoading ? (
                <Skeleton className="h-28" />
              ) : floor.length === 0 ? (
                <Empty icon={<Timer className="size-5" />} label="Nobody in right now" />
              ) : (
                <AnimatePresence initial={false}>
                  {floor.map((a) => (
                    <motion.div
                      key={a.id}
                      layout
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 8 }}
                      className="flex min-h-14 min-w-0 items-center gap-3 rounded-xl px-1 py-1.5"
                    >
                      <Link to={`/admin/members/${a.members.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                        <PlateAvatar name={a.members.full_name} gender={a.members.gender} size={38} />
                        <div className="min-w-0">
                          <div className="truncate text-[14px] text-white">{a.members.full_name}</div>
                          <div className="num truncate font-mono text-[11.5px] text-mute">
                            {fmtTime(a.check_in)} · <span className="text-lime">{elapsed(a.check_in, now)}</span>
                          </div>
                        </div>
                      </Link>
                      <Button
                        size="sm"
                        variant="outline"
                        loading={checkOut.isPending && checkOut.variables === a.id}
                        onClick={() =>
                          checkOut.mutateAsync(a.id).then(() => toast.success(`${a.members.full_name.split(' ')[0]} checked out`))
                        }
                      >
                        <LogOut className="size-3.5" />
                        Out
                      </Button>
                    </motion.div>
                  ))}
                </AnimatePresence>
              )}
            </div>

            {done.length > 0 && (
              <>
                <div className="my-4 h-px bg-line-soft" />
                <div className="label-caps mb-2">Left today · {done.length}</div>
                <div className="flex max-h-[320px] flex-col gap-0.5 overflow-y-auto">
                  {done.map((a) => (
                    <Link
                      key={a.id}
                      to={`/admin/members/${a.members.id}`}
                      className={cn('flex min-h-10 min-w-0 items-center justify-between gap-3 rounded-lg px-2 text-[13px] hover:bg-white/[0.03]')}
                    >
                      <span className="truncate text-silver">{a.members.full_name}</span>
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
      )}
    </>
  )
}
