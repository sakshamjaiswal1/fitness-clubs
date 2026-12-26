import { useAuth } from '@clubs/auth/src/context'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { format, parseISO } from 'date-fns'
import { toast } from 'sonner'
import {
  Activity,
  Archive,
  ArchiveRestore,
  ArrowLeft,
  CalendarPlus,
  DoorOpen,
  Dumbbell,
  LogOut,
  Pencil,
  Phone,
  Printer,
  QrCode,
  Snowflake,
  Trash2,
  Wallet,
  CalendarDays,
  Receipt,
} from 'lucide-react'
import { Button, Dialog, Empty, PlateAvatar, SectionTitle, Skeleton, Stamp } from '@/components/ui'
import { GlideTabs, HoldToConfirmButton, MagneticButton } from '@/components/interactions'
import { MemberDialog, MembershipDialog, PaymentDialog } from '@/components/dialogs'
import { FeeUpiModal, type FeeUpiTarget } from '@/components/FeeUpiModal'
import { FreezeDialog } from '@/components/FreezeDialog'
import { MemberPassDialog } from '@/components/MemberPassDialog'
import { MemberProgressTab } from '@/components/MemberProgressTab'
import { MemberProgramsTab } from '@/components/MemberProgramsTab'
import { MessageButtons } from '@/components/MessageButtons'
import { feeReminderText, missedGymText } from '@/lib/messaging'
import {
  useArchiveMember,
  useCheckIn,
  useCheckOut,
  useDeleteMember,
  useDeletePayment,
  useMember,
  useMemberAttendance,
  useMemberFreezes,
  useMemberPayments,
  useMemberships,
  useSettings,
} from '@/lib/queries'
import { addDaysISO, daysBetween, durationLabel, fmtDate, fmtDateTime, fmtTime, inr, istDateOf, memberCode, openReceipt, todayISO } from '@/lib/format'
import type { MembershipStatus, Payment } from '@/lib/types'
import { cn } from '@/lib/utils'

/* Validity ring: drawn like a weight plate, arc = time left in the current period */
function PlateRing({ start, end, daysLeft }: { start: string; end: string; daysLeft: number }) {
  const total = Math.max(1, daysBetween(start, end))
  const left = Math.max(0, Math.min(1, daysLeft / total))
  const r = 46
  const c = 2 * Math.PI * r
  const color = daysLeft <= 0 ? 'var(--color-expired)' : left < 0.25 ? 'var(--color-amber)' : 'var(--color-lime)'
  return (
    <div className="relative size-[104px] shrink-0 sm:size-[124px]">
      <svg viewBox="0 0 120 120" className="size-full -rotate-90">
        <circle cx="60" cy="60" r="56" fill="var(--color-ink)" stroke="var(--color-line-soft)" strokeWidth="2" />
        <circle cx="60" cy="60" r={r} fill="none" stroke="var(--color-steel)" strokeWidth="9" />
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={`${c * left} ${c}`}
          style={{ filter: `drop-shadow(0 0 6px ${color}66)`, transition: 'stroke-dasharray .8s cubic-bezier(.2,.8,.2,1)' }}
        />
        <circle cx="60" cy="60" r="33" fill="var(--color-coal)" stroke="var(--color-line)" strokeWidth="1" />
        <circle cx="60" cy="60" r="7" fill="var(--color-black)" stroke="var(--color-line)" />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <div className="mt-[-2px] text-center leading-none">
          <div className="num font-display text-[26px] font-semibold text-white">{Math.max(daysLeft, 0)}</div>
          <div className="mt-1 font-display text-[9px] tracking-[0.2em] text-mute uppercase">days left</div>
        </div>
      </div>
    </div>
  )
}

/* 26-week attendance heatmap */
function Heatmap({ dates }: { dates: Set<string> }) {
  const scroller = useRef<HTMLDivElement>(null)
  const today = todayISO()
  const weeks = 26
  const startDow = parseISO(today).getDay() // 0 = Sun
  const first = addDaysISO(today, -(weeks - 1) * 7 - startDow)
  const cols = Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, d) => addDaysISO(first, w * 7 + d)))

  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth
  }, [])

  return (
    <div ref={scroller} className="overflow-x-auto pb-1">
      <div className="flex w-max gap-[3px]">
        {cols.map((col, i) => (
          <div key={i} className="flex flex-col gap-[3px]">
            <div className="h-4 font-display text-[10px] tracking-wider text-dim uppercase">
              {parseISO(col[0]!).getDate() <= 7 ? format(parseISO(col[0]!), 'MMM') : ''}
            </div>
            {col.map((d) => {
              const future = d > today
              const hit = dates.has(d)
              return (
                <div
                  key={d}
                  title={`${fmtDate(d, 'EEE d MMM')}${hit ? ' · visited' : ''}`}
                  className={cn(
                    'size-[13px] rounded-[3px]',
                    future ? 'bg-transparent' : hit ? 'bg-gradient-to-br from-ember to-primary-deep shadow-[0_0_6px_color-mix(in_srgb,var(--color-primary)_45%,transparent)]' : 'bg-white/[0.045]',
                    d === today && 'ring-1 ring-white/60',
                  )}
                />
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-ink/60 px-2.5 py-2.5 sm:px-3.5 sm:py-3">
      <div className="label-caps truncate">{label}</div>
      <div className={cn('num mt-1 truncate font-mono text-[15px] text-white sm:text-[18px]', tone)}>{value}</div>
    </div>
  )
}

export default function MemberProfile() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const member = useMember(id)
  const memberships = useMemberships(id)
  const payments = useMemberPayments(id)
  const attendance = useMemberAttendance(id)
  const freezes = useMemberFreezes(id)
  const settings = useSettings()
  const checkIn = useCheckIn()
  const checkOut = useCheckOut()
  const {owner}=useAuth()
  const archive = useArchiveMember()
  const delMember = useDeleteMember()
  const delPayment = useDeletePayment()

  const [profileTab, setProfileTab] = useState<'overview' | 'progress' | 'programs'>('overview')
  const [editOpen, setEditOpen] = useState(false)
  const [planOpen, setPlanOpen] = useState(false)
  const [passOpen, setPassOpen] = useState(false)
  const [freezeFor, setFreezeFor] = useState<MembershipStatus | null>(null)
  const [payFor, setPayFor] = useState<MembershipStatus | null>(null)
  const [upiFor, setUpiFor] = useState<FeeUpiTarget | null>(null)
  const [delFor, setDelFor] = useState<Payment | null>(null)
  const [delMemberOpen, setDelMemberOpen] = useState(false)

  const startRequested = params.get('start') === '1' && Boolean(member.data)

  const m = member.data
  const list = memberships.data ?? []
  const latest = list[0] ?? null
  const current = list.find((x) => x.validity === 'active') ?? latest
  const visitDates = useMemo(() => new Set((attendance.data ?? []).map((a) => istDateOf(a.check_in))), [attendance.data])
  const visits30 = useMemo(() => {
    const from = addDaysISO(todayISO(), -29)
    return [...visitDates].filter((d) => d >= from).length
  }, [visitDates])
  const lifetime = (payments.data ?? []).reduce((s, p) => s + p.amount, 0)
  const open = (attendance.data ?? []).find((a) => !a.check_out && istDateOf(a.check_in) === todayISO())
  const dueRows = list.filter((x) => x.balance > 0)
  const daysMissed = m?.last_check_in ? daysBetween(istDateOf(m.last_check_in), todayISO()) : null
  const missedToday = !!m && !m.archived && !open && !visitDates.has(todayISO())

  if (member.isLoading)
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-10 w-40" />
        <Skeleton className="h-56 rounded-[18px]" />
        <Skeleton className="h-64 rounded-[18px]" />
      </div>
    )
  if (!m) return <Empty icon={<ArrowLeft className="size-5" />} label="Member not found" />

  const doCheckIn = async () => {
    try {
      await checkIn.mutateAsync(m.id)
      toast.success(`${m.full_name.split(' ')[0]} checked in`)
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  return (
    <>
      <Link to="/admin/members" className="mb-4 inline-flex h-10 items-center gap-2 rounded-xl pr-3 text-[13px] text-mute hover:text-white">
        <ArrowLeft className="size-4" />
        Members
      </Link>

      {/* hero */}
      <section className="panel panel-hairline grain overflow-hidden">
        <div className="pointer-events-none absolute -top-24 -left-24 size-72 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative flex flex-col gap-4 p-4 sm:gap-5 sm:p-6 lg:flex-row lg:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-3.5 sm:gap-4">
            <PlateAvatar name={m.full_name} gender={m.gender} size={62} className="sm:hidden" />
            <PlateAvatar name={m.full_name} gender={m.gender} size={76} className="hidden sm:grid" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="font-mono text-[12px] text-dim">{memberCode(m.member_no)}</span>
                <Stamp status={m.status === 'new' ? 'new' : m.status}>{m.status === 'new' ? 'No plan' : m.status}</Stamp>
                {open && <Stamp status="active">In gym</Stamp>}
              </div>
              <h1 className="mt-1.5 truncate font-display text-[26px] leading-none font-bold tracking-wide text-chrome uppercase sm:text-[38px]">{m.full_name}</h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-mute sm:mt-2 sm:gap-x-4 sm:text-[13px]">
                <a href={`tel:${m.phone}`} className="-my-1.5 inline-flex min-h-10 items-center gap-1.5 hover:text-white">
                  <Phone className="size-3.5" />
                  {m.phone}
                </a>
                <span>Joined {fmtDate(m.joined_on)}</span>
                {m.address && <span className="truncate">{m.address}</span>}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap lg:justify-end">
            {open ? (
              <Button variant="outline" onClick={() => checkOut.mutateAsync(open.id).then(() => toast.success('Checked out'))} loading={checkOut.isPending}>
                <LogOut className="size-4" />
                Check out
              </Button>
            ) : (
              <Button variant="outline" onClick={doCheckIn} loading={checkIn.isPending} disabled={m.archived}>
                <DoorOpen className="size-4" />
                Check in
              </Button>
            )}
            {m.outstanding > 0 && (
              <Button variant="outline" onClick={() => setPayFor(dueRows[0] ?? null)}>
                <Wallet className="size-4" />
                Collect {inr(m.outstanding)}
              </Button>
            )}
            <Button variant="outline" onClick={() => setPassOpen(true)}>
              <QrCode className="size-4" />
              QR Pass
            </Button>
            <MagneticButton onClick={() => setPlanOpen(true)} disabled={m.archived}>
              <CalendarPlus className="size-4" />
              {latest ? 'Renew' : 'Start plan'}
            </MagneticButton>
            <div className="col-span-2 flex items-center justify-end gap-1.5 sm:col-span-1 sm:contents">
              <Button variant="ghost" size="icon" onClick={() => setEditOpen(true)} aria-label="Edit">
                <Pencil className="size-4" />
              </Button>
              {owner && <Button
                variant="ghost"
                size="icon"
                aria-label={m.archived ? 'Restore' : 'Archive'}
                title={m.archived ? 'Restore member' : 'Archive member'}
                onClick={() =>
                  archive.mutateAsync({ id: m.id, archived: !m.archived }).then(() => toast.success(m.archived ? 'Member restored' : 'Member archived'))
                }
              >
                {m.archived ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />}
              </Button>}
              {owner && m.archived && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Delete member permanently"
                  title="Delete member permanently"
                  className="text-dim hover:text-ember"
                  onClick={() => setDelMemberOpen(true)}
                >
                  <Trash2 className="size-4" />
                </Button>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="mt-4">
        <GlideTabs
          fullWidth
          value={profileTab}
          onChange={setProfileTab}
          className="sm:w-auto"
          items={[
            { id: 'overview', label: <><CalendarDays className="size-3.5 shrink-0" /><span className="truncate">Overview</span></> },
            { id: 'progress', label: <><Activity className="size-3.5 shrink-0" /><span className="truncate">Body &amp; PRs</span></> },
            { id: 'programs', label: <><Dumbbell className="size-3.5 shrink-0" /><span className="truncate">Workout &amp; Diet</span></> },
          ]}
        />
      </div>

      {profileTab === 'progress' ? (
        <div className="mt-4">
          <MemberProgressTab member={m} gymName={settings.data?.gym_name} />
        </div>
      ) : profileTab === 'programs' ? (
        <div className="mt-4">
          <MemberProgramsTab member={m} gymName={settings.data?.gym_name} />
        </div>
      ) : (
        <>
      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
        {/* current plan */}
        <section className="panel min-w-0 p-4 sm:p-5">
          <SectionTitle>Current plan</SectionTitle>
          {current ? (
            <>
              <div className="mt-4 flex items-center gap-3.5 sm:gap-5">
                <PlateRing start={current.start_date} end={current.end_date} daysLeft={current.days_left} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-[24px] leading-none font-semibold tracking-wide text-white uppercase">{current.plan_name}</span>
                    <Stamp status={current.validity === 'active' ? (current.days_left <= 7 ? 'expiring' : 'active') : current.validity}>
                      {current.validity === 'active' && current.days_left <= 7 ? 'expiring' : current.validity}
                    </Stamp>
                  </div>
                  <div className="mt-2 text-[13px] text-mute">{durationLabel(current.months)}</div>
                  <div className="mt-0.5 text-[13px] text-mute">
                    {fmtDate(current.start_date, 'd MMM')} → {fmtDate(current.end_date)}
                  </div>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2">
                <Stat label="Visits 30d" value={String(visits30)} />
                <Stat label="Paid total" value={inr(lifetime)} tone="text-lime" />
                <Stat label="Owes" value={inr(m.outstanding)} tone={m.outstanding > 0 ? 'text-ember' : undefined} />
              </div>
            </>
          ) : (
            <Empty icon={<CalendarDays className="size-5" />} label="No membership yet" />
          )}
        </section>

        {/* attendance */}
        <section className="panel min-w-0 p-4 sm:p-5">
          <SectionTitle
            action={
              <div className="flex items-center gap-2">
                <span className="num font-mono text-[12px] text-mute">{visitDates.size} days</span>
                {missedToday && (
                  <MessageButtons
                    phone={m.phone}
                    showLangToggle
                    context="missed gym message"
                    getText={(lang) => missedGymText({ memberName: m.full_name, daysMissed, gymName: settings.data?.gym_name, lang })}
                  />
                )}
              </div>
            }
          >
            Attendance
          </SectionTitle>
          <div className="mt-4">
            {attendance.isLoading ? <Skeleton className="h-[120px]" /> : <Heatmap dates={visitDates} />}
          </div>
          <div className="mt-4 flex flex-col gap-1.5">
            {(attendance.data ?? []).slice(0, 3).map((a) => (
              <div key={a.id} className="flex min-w-0 items-center justify-between gap-3 rounded-lg bg-ink/50 px-3 py-2 text-[12.5px]">
                <span className="truncate text-silver">{fmtDate(istDateOf(a.check_in), 'EEE, d MMM')}</span>
                <span className="num shrink-0 font-mono text-mute">
                  {fmtTime(a.check_in)} – {a.check_out ? fmtTime(a.check_out) : 'now'}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* memberships */}
        <section className="panel min-w-0 p-4 sm:p-5">
          <SectionTitle action={<span className="num font-mono text-[12px] text-mute">{list.length}</span>}>Memberships</SectionTitle>
          <div className="mt-3 flex flex-col gap-2">
            {list.length === 0 && <Empty icon={<CalendarDays className="size-5" />} label="No memberships" />}
            {list.map((x) => (
              <div key={x.id} className="rounded-xl border border-line-soft bg-ink/50 p-3">
                <div className="flex min-w-0 items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="truncate text-[14px] font-medium text-white">
                      {x.plan_name} · {durationLabel(x.months)}
                    </div>
                    <div className="truncate text-[12px] text-mute">
                      {fmtDate(x.start_date, 'd MMM yy')} → {fmtDate(x.end_date, 'd MMM yy')}
                    </div>
                  </div>
                  <Stamp status={x.fee_status} />
                </div>
                <div className="mt-2.5 flex min-w-0 flex-wrap items-center justify-between gap-2">
                  <div className="num flex min-w-0 flex-wrap gap-x-3 gap-y-1 font-mono text-[12px] text-mute">
                    <span>Total <span className="text-silver">{inr(x.total)}</span></span>
                    <span>Paid <span className="text-lime">{inr(x.paid)}</span></span>
                    {x.balance > 0 && <span>Due <span className="text-ember">{inr(x.balance)}</span></span>}
                    {x.discount > 0 && <span>Disc {inr(x.discount)}</span>}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {x.validity !== 'expired' && !m.archived && (
                      <Button size="sm" variant="outline" onClick={() => setFreezeFor(x)}>
                        <Snowflake className="size-3.5" />
                        Freeze
                      </Button>
                    )}
                    {x.balance > 0 && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setUpiFor({
                              mode: 'due',
                              memberName: m.full_name,
                              memberNo: m.member_no,
                              memberPhone: m.phone,
                              planName: x.plan_name,
                              months: x.months,
                              startDate: x.start_date,
                              endDate: x.end_date,
                              dueDate: x.due_date,
                              monthlyPrice: x.monthly_price,
                              baseAmount: x.base_amount,
                              discount: x.discount,
                              admissionFee: x.admission_fee,
                              total: x.total,
                              paid: x.paid,
                              balance: x.balance,
                              feeStatus: x.fee_status,
                              refCode: `${memberCode(m.member_no)}-FEE`,
                              note: x.note,
                            })
                          }
                        >
                          <QrCode className="size-3.5" />
                          UPI &amp; PDF
                        </Button>
                        <MessageButtons
                          phone={m.phone}
                          showLangToggle
                          context="fee reminder"
                          getText={(lang) =>
                            feeReminderText({
                              memberName: m.full_name,
                              memberCode: memberCode(m.member_no),
                              refCode: `${memberCode(m.member_no)}-FEE`,
                              planName: x.plan_name,
                              months: x.months,
                              balance: x.balance,
                              dueDate: x.due_date,
                              feeStatus: x.fee_status,
                              gymName: settings.data?.gym_name,
                              upiId: settings.data?.upi_id,
                              lang,
                            })
                          }
                        />
                        <Button size="sm" variant="subtle" onClick={() => setPayFor(x)}>
                          <Wallet className="size-3.5" />
                          Collect
                        </Button>
                      </>
                    )}
                  </div>
                </div>
                {x.fee_status !== 'paid' && (
                  <div className="mt-2 text-[12px] text-dim">Due {fmtDate(x.due_date)}</div>
                )}
                {(freezes.data ?? []).some((fr) => fr.membership_id === x.id) && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {(freezes.data ?? [])
                      .filter((fr) => fr.membership_id === x.id)
                      .map((fr) => (
                        <div
                          key={fr.id}
                          className="inline-flex items-center gap-1.5 rounded-md bg-sky/10 px-2 py-0.5 text-[11px] text-sky"
                        >
                          <Snowflake className="size-3" /> +{fr.days}d hold ({fr.reason || 'freeze'}) →{' '}
                          {fmtDate(fr.new_end_date, 'd MMM')}
                        </div>
                      ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* payments */}
        <section className="panel min-w-0 p-4 sm:p-5">
          <SectionTitle action={<span className="num font-mono text-[12px] text-lime">{inr(lifetime)}</span>}>Payments</SectionTitle>
          <div className="mt-3 flex flex-col">
            {(payments.data ?? []).length === 0 && <Empty icon={<Receipt className="size-5" />} label="No payments" />}
            {(payments.data ?? []).map((p) => (
              <div key={p.id} className="flex min-h-14 min-w-0 items-center gap-3 border-b border-line-soft py-2 last:border-0">
                <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-lime/[0.08] font-mono text-[10.5px] text-lime">#{p.receipt_no}</div>
                <div className="min-w-0 flex-1">
                  <div className="num truncate font-mono text-[14px] text-white">{inr(p.amount)}</div>
                  <div className="truncate text-[12px] text-mute">
                    {fmtDate(p.paid_on)} · {p.method.toUpperCase()}
                    {p.note ? ` · ${p.note}` : ''}
                  </div>
                </div>
                <Button size="icon" variant="ghost" onClick={() => openReceipt(p.receipt_no)} aria-label="Print receipt">
                  <Printer className="size-4" />
                </Button>
                {owner && <Button size="icon" variant="ghost" onClick={() => setDelFor(p)} aria-label="Delete payment" className="text-dim hover:text-ember">
                  <Trash2 className="size-4" />
                </Button>}
              </div>
            ))}
          </div>
        </section>
      </div>
        </>
      )}

      <MemberPassDialog open={passOpen} onOpenChange={setPassOpen} member={m} gymName={settings.data?.gym_name} />
      <FreezeDialog
        open={!!freezeFor}
        onOpenChange={(o) => !o && setFreezeFor(null)}
        membership={freezeFor}
        memberName={m.full_name}
        memberPhone={m.phone}
        gymName={settings.data?.gym_name}
      />
      <MemberDialog open={editOpen} onOpenChange={setEditOpen} member={m} />
      <MembershipDialog
        open={planOpen || startRequested}
        onOpenChange={(next) => {
          setPlanOpen(next)
          if (!next && params.get('start') === '1') setParams({}, { replace: true })
        }}
        member={m}
        latest={latest}
        isFirst={!latest}
      />
      <PaymentDialog open={!!payFor} onOpenChange={(o) => !o && setPayFor(null)} memberName={m.full_name} memberPhone={m.phone} membership={payFor} />
      <FeeUpiModal target={upiFor} onClose={() => setUpiFor(null)} />
      <Dialog
        open={!!delFor}
        onOpenChange={(o) => !o && setDelFor(null)}
        kicker="Delete payment"
        title={delFor ? `Receipt #${delFor.receipt_no}` : ''}
        width="max-w-sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDelFor(null)}>Cancel</Button>
            <Button
              variant="danger"
              loading={delPayment.isPending}
              onClick={async () => {
                if (!delFor) return
                await delPayment.mutateAsync(delFor.id)
                toast.success('Payment deleted')
                setDelFor(null)
              }}
            >
              <Trash2 className="size-4" />
              Delete
            </Button>
          </>
        }
      >
        {delFor && (
          <div className="flex items-center justify-between gap-3 text-[14px]">
            <span className="text-mute">{fmtDateTime(delFor.created_at)}</span>
            <span className="num font-mono text-lg text-white">{inr(delFor.amount)}</span>
          </div>
        )}
      </Dialog>
      <Dialog
        open={delMemberOpen}
        onOpenChange={setDelMemberOpen}
        kicker="Delete member permanently"
        title={m.full_name}
        width="max-w-md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDelMemberOpen(false)}>Cancel</Button>
            <HoldToConfirmButton
              variant="danger"
              size="md"
              holdingLabel="Keep holding to delete…"
              disabled={delMember.isPending}
              onConfirm={async () => {
                try {
                  await delMember.mutateAsync(m.id)
                  toast.success(`${m.full_name} deleted`)
                  setDelMemberOpen(false)
                  navigate('/admin/members', { replace: true })
                } catch (e) {
                  toast.error((e as Error).message)
                }
              }}
            >
              <Trash2 className="size-4" />
              Hold to delete permanently
            </HoldToConfirmButton>
          </>
        }
      >
        <div className="flex flex-col gap-3 text-[13.5px] text-silver">
          <p className="text-mute">
            This permanently deletes <span className="font-mono text-silver">{memberCode(m.member_no)}</span> and all linked records. This action cannot be undone.
          </p>
          <div className="grid grid-cols-3 gap-2">
            <Stat label="Memberships" value={String(list.length)} />
            <Stat label="Payments" value={String((payments.data ?? []).length)} tone={lifetime > 0 ? 'text-ember' : undefined} />
            <Stat label="Visits (6m)" value={String((attendance.data ?? []).length)} />
          </div>
          {lifetime > 0 && (
            <div className="rounded-xl border border-primary/40 bg-primary/10 px-3.5 py-2.5 text-[12.5px] text-ember">
              Deleting this member will permanently wipe <span className="num font-mono font-medium">{inr(lifetime)}</span> in recorded payments, remove their receipts, and reduce past monthly revenue totals.
            </div>
          )}
        </div>
      </Dialog>
    </>
  )
}
