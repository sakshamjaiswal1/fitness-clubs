import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { toast } from 'sonner'
import { DoorOpen, LogOut, Search, Timer, UserX, X } from 'lucide-react'
import { PageHeader } from '@/components/AppShell'
import { Button, Empty, PlateAvatar, SectionTitle, Skeleton, Stamp } from '@/components/ui'
import { useCheckIn, useCheckOut, useMembers, useTodayAttendance } from '@/lib/queries'
import { elapsed, fmtTime, inr, memberCode } from '@/lib/format'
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

export default function CheckIn() {
  const members = useMembers()
  const today = useTodayAttendance()
  const checkIn = useCheckIn()
  const checkOut = useCheckOut()
  const [q, setQ] = useState('')
  const [pending, setPending] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const now = useNow()

  const openIds = useMemo(() => new Set((today.data ?? []).filter((a) => !a.check_out).map((a) => a.member_id)), [today.data])
  const floor = (today.data ?? []).filter((a) => !a.check_out)
  const done = (today.data ?? []).filter((a) => a.check_out)

  const results = useMemo(() => {
    const list = (members.data ?? []).filter((m) => !m.archived && !openIds.has(m.id))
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
  }, [members.data, openIds, q])

  const doIn = async (m: MemberOverview) => {
    setPending(m.id)
    try {
      await checkIn.mutateAsync(m.id)
      toast.success(`${m.full_name} checked in`)
      setQ('')
      input.current?.focus()
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setPending(null)
    }
  }

  return (
    <>
      <PageHeader kicker={`${today.data?.length ?? 0} today`} title="Check-in" />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section className="min-w-0">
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
                <button onClick={() => setQ('')} className="absolute right-2 grid size-10 cursor-pointer place-items-center rounded-xl text-mute hover:bg-white/5 hover:text-white" aria-label="Clear">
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
                      onClick={() => checkOut.mutateAsync(a.id).then(() => toast.success(`${a.members.full_name.split(' ')[0]} checked out`))}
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
    </>
  )
}
