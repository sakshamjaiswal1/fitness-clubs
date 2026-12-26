import { useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { format, parseISO } from 'date-fns'
import { AlarmClock, ArrowDownRight, ArrowUpRight, DoorOpen, Hourglass, Printer, Receipt, Sparkles, UserPlus, UserX } from 'lucide-react'
import { useAuth } from '@clubs/auth/src/context'
import { PageHeader } from '@/components/AppShell'
import { Button, Empty, PlateAvatar, SectionTitle, Skeleton } from '@/components/ui'
import { MagneticButton, SkeletonHandoff } from '@/components/interactions'
import { CollectionsChart, VisitsChart } from '@/components/charts'
import { MemberDialog, PaymentDialog } from '@/components/dialogs'
import { MessageButtons } from '@/components/MessageButtons'
import { SERIES } from '@/lib/chartTokens'
import { feeReminderText, missedGymText } from '@/lib/messaging'
import {
  useDailyVisits,
  useDues,
  useLeads,
  useMembers,
  useMonthlyCollections,
  useMonthlyExpenses,
  usePlans,
  useRecentPayments,
  useSettings,
  useTodayAttendance,
  type DueRow,
} from '@/lib/queries'
import { daysBetween, fmtDate, inr, istDateOf, openReceipt, todayISO } from '@/lib/format'
import { cn } from '@/lib/utils'

function Kpi({
  label,
  value,
  foot,
  accent,
  icon,
  delay = 0,
}: {
  label: string
  value: ReactNode
  foot: ReactNode
  accent?: 'primary' | 'lime'
  icon: ReactNode
  delay?: number
}) {
  return (
    <div className="panel panel-hairline grain flex min-w-0 animate-rise flex-col overflow-hidden p-3.5 sm:p-5" style={{ animationDelay: `${delay}ms` }}>
      <div className="flex items-center justify-between gap-2">
        <span className="label-caps truncate">{label}</span>
        <span className={cn('grid size-7 shrink-0 place-items-center rounded-lg sm:size-8', accent === 'primary' ? 'bg-primary/15 text-ember' : accent === 'lime' ? 'bg-lime/10 text-lime' : 'bg-white/[0.04] text-mute')}>
          {icon}
        </span>
      </div>
      <div className="num mt-2.5 truncate font-display text-[26px] leading-none font-semibold tracking-tight text-white sm:mt-3 sm:text-[40px]">{value}</div>
      <div className="mt-2 truncate text-[11.5px] text-mute sm:mt-2.5 sm:text-[12.5px]">{foot}</div>
      {accent === 'primary' && <div className="pointer-events-none absolute -right-10 -bottom-10 size-32 rounded-full bg-primary/15 blur-2xl" />}
    </div>
  )
}

function Row({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="flex min-h-14 min-w-0 items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-white/[0.03]">
      {children}
    </Link>
  )
}

export default function Dashboard() {
  const { owner } = useAuth()
  const members = useMembers()
  const today = useTodayAttendance()
  const dues = useDues()
  const leads = useLeads()
  const plansQuery = usePlans()
  const visits = useDailyVisits(30)
  const collections = useMonthlyCollections(6)
  const monthlyExp = useMonthlyExpenses(6, owner)
  const payments = useRecentPayments(7)
  const settings = useSettings()

  const [newOpen, setNewOpen] = useState(false)
  const navigate = useNavigate()
  const [payFor, setPayFor] = useState<DueRow | null>(null)

  const t = todayISO()
  const monthKey = t.slice(0, 7) + '-01'

  const stats = useMemo(() => {
    const list = (members.data ?? []).filter((m) => !m.archived)
    const active = list.filter((m) => m.status === 'active' || m.status === 'expiring').length
    const joined = list.filter((m) => m.joined_on.slice(0, 7) === t.slice(0, 7)).length
    const expiring = list
      .filter((m) => m.status === 'expiring' || (m.status === 'expired' && (m.days_left ?? -99) >= -7))
      .sort((a, b) => (a.days_left ?? 0) - (b.days_left ?? 0))
    const byStatus = {
      active: list.filter((m) => m.status === 'active').length,
      expiring: list.filter((m) => m.status === 'expiring').length,
      expired: list.filter((m) => m.status === 'expired').length,
      new: list.filter((m) => m.status === 'new').length,
    }
    const live = list.filter((m) => m.status === 'active' || m.status === 'expiring')
    const activePlans = (plansQuery.data ?? []).filter((p) => p.active)
    const planSplit =
      activePlans.length > 0
        ? activePlans.map((p) => ({
            id: p.id,
            name: p.name,
            count: live.filter((m) => m.plan_id === p.id).length,
          }))
        : Array.from(
            live.reduce((acc, m) => {
              const key = m.plan_id ?? 'other'
              const prev = acc.get(key)
              acc.set(key, { id: key, name: m.plan_name ?? key, count: (prev?.count ?? 0) + 1 })
              return acc
            }, new Map<string, { id: string; name: string; count: number }>()),
          ).map(([, v]) => v)
    const missed = live
      .map((m) => {
        const daysMissed = m.last_check_in ? daysBetween(istDateOf(m.last_check_in), t) : null
        const daysSinceJoin = daysBetween(m.joined_on, t)
        const absent = daysMissed !== null ? daysMissed >= 3 : daysSinceJoin >= 2
        return absent ? { member: m, daysMissed, sortDays: daysMissed ?? daysSinceJoin } : null
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => b.sortDays - a.sortDays)
    return { total: list.length, active, joined, expiring, byStatus, planSplit, missed }
  }, [members.data, plansQuery.data, t])

  const overdue = (dues.data ?? []).filter((d) => d.fee_status === 'overdue' && !d.members.archived)
  const overdueSum = overdue.reduce((s, d) => s + d.balance, 0)
  const thisMonth = collections.data?.find((c) => c.month === monthKey)?.total ?? 0
  const thisMonthExp = monthlyExp.data?.find((e) => e.month === monthKey)?.total ?? 0
  const newLeadCount = (leads.data ?? []).filter((l) => l.status === 'new').length
  const lastKey = format(new Date(parseISO(t).getFullYear(), parseISO(t).getMonth() - 1, 1), 'yyyy-MM-dd')
  const lastMonth = collections.data?.find((c) => c.month === lastKey)?.total ?? 0
  const dayOfMonth = parseISO(t).getDate()
  const pace = lastMonth ? Math.round((thisMonth / lastMonth) * 100) : null
  const onFloor = today.data?.filter((a) => !a.check_out).length ?? 0
  const todayCount = today.data?.length ?? 0

  const loading = members.isLoading || dues.isLoading

  return (
    <>
      <PageHeader
        kicker={format(parseISO(t), 'EEEE · d MMMM')}
        title="Dashboard"
        actions={
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
            {newLeadCount > 0 && (
              <Link to="/admin/leads" className="col-span-2 sm:col-span-1">
                <Button variant="outline" className="w-full sm:w-auto">
                  <Sparkles className="size-4 text-sky" />
                  {newLeadCount} new {newLeadCount === 1 ? 'lead' : 'leads'}
                </Button>
              </Link>
            )}
            <Link to="/admin/check-in">
              <Button variant="outline" className="w-full sm:w-auto">
                <DoorOpen className="size-4" />
                Check-in
              </Button>
            </Link>
            <MagneticButton className="w-full sm:w-auto" onClick={() => setNewOpen(true)}>
              <UserPlus className="size-4" />
              New member
            </MagneticButton>
          </div>
        }
      />

      <SkeletonHandoff
        loading={loading}
        skeleton={
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-[126px] rounded-[18px] sm:h-[136px]" />
            ))}
          </div>
        }
      >
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <Kpi
            label="Active members"
            value={stats.active}
            foot={<><span className="text-lime">+{stats.joined}</span> joined in {format(parseISO(t), 'MMM')}</>}
            icon={<UserPlus className="size-4" />}
          />
          <Kpi
            label="On the floor"
            value={
              <span className="flex items-center gap-3">
                {onFloor}
                {onFloor > 0 && <span className="size-2.5 animate-pulse-dot rounded-full bg-lime" />}
              </span>
            }
            foot={`${todayCount} check-in${todayCount === 1 ? '' : 's'} today`}
            accent="lime"
            icon={<DoorOpen className="size-4" />}
            delay={60}
          />
          <Kpi
            label={`Collected · ${format(parseISO(t), 'MMM')}`}
            value={inr(thisMonth)}
            foot={
              owner && thisMonthExp > 0 ? (
                <span className="inline-flex items-center gap-1">
                  Net <span className={thisMonth - thisMonthExp >= 0 ? 'text-lime' : 'text-ember'}>{inr(thisMonth - thisMonthExp)}</span> · Exp {inr(thisMonthExp)}
                </span>
              ) : pace === null ? (
                `Day ${dayOfMonth}`
              ) : (
                <span className="inline-flex items-center gap-1">
                  {pace >= 100 ? <ArrowUpRight className="size-3.5 text-lime" /> : <ArrowDownRight className="size-3.5 text-amber" />}
                  {pace}% of {format(parseISO(lastKey), 'MMM')}
                </span>
              )
            }
            icon={<Receipt className="size-4" />}
            delay={120}
          />
          <Kpi
            label="Overdue fees"
            value={inr(overdueSum)}
            foot={`${overdue.length} unpaid ${overdue.length === 1 ? 'bill' : 'bills'}`}
            accent="primary"
            icon={<AlarmClock className="size-4" />}
            delay={180}
          />
        </div>
      </SkeletonHandoff>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <section className="panel min-w-0 p-4 sm:p-5 xl:col-span-2">
          <SectionTitle
            action={
              <div className="flex items-center gap-3 text-[12px] text-mute">
                <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-[3px]" style={{ background: SERIES.cash }} />Cash</span>
                <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-[3px]" style={{ background: SERIES.upi }} />UPI / card</span>
              </div>
            }
          >
            Collections
          </SectionTitle>
          <div className="mt-3.5 h-[195px] sm:mt-4 sm:h-[240px]">{collections.data ? <CollectionsChart data={collections.data} /> : <Skeleton className="h-full" />}</div>
        </section>

        <section className="panel min-w-0 p-4 sm:p-5">
          <SectionTitle>Members</SectionTitle>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="num font-display text-[44px] leading-none font-semibold text-white">{stats.total}</span>
            <span className="label-caps">on roll</span>
          </div>
          <div className="mt-4 flex h-3 w-full gap-[2px] overflow-hidden rounded-full">
            {(
              [
                ['active', 'bg-lime'],
                ['expiring', 'bg-amber'],
                ['expired', 'bg-expired'],
                ['new', 'bg-sky'],
              ] as const
            ).map(([k, c]) =>
              stats.byStatus[k] ? <div key={k} className={cn('h-full first:rounded-l-full last:rounded-r-full', c)} style={{ flexGrow: stats.byStatus[k] }} /> : null,
            )}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {(
              [
                ['Active', stats.byStatus.active, 'bg-lime'],
                ['Expiring', stats.byStatus.expiring, 'bg-amber'],
                ['Expired', stats.byStatus.expired, 'bg-expired'],
                ['No plan', stats.byStatus.new, 'bg-sky'],
              ] as const
            ).map(([l, n, c]) => (
              <div key={l} className="flex min-w-0 items-center justify-between gap-2 rounded-xl bg-ink/60 px-3 py-2.5">
                <span className="flex min-w-0 items-center gap-2 text-[13px] text-mute">
                  <span className={cn('size-2 shrink-0 rounded-full', c)} />
                  <span className="truncate">{l}</span>
                </span>
                <span className="num font-mono text-[14px] text-white">{n}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 border-t border-line-soft pt-4">
            <div className="label-caps mb-2.5">Plan split</div>
            {stats.planSplit.map((p) => {
              const pct = stats.active ? Math.round((p.count / stats.active) * 100) : 0
              return (
                <div key={p.id} className="mb-2 last:mb-0">
                  <div className="mb-1 flex justify-between text-[12.5px]">
                    <span className="truncate text-silver">{p.name}</span>
                    <span className="num shrink-0 font-mono text-mute">{p.count} · {pct}%</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-ink">
                    <div className="h-full rounded-full bg-gradient-to-r from-primary-deep to-ember" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <section className="panel min-w-0 p-4 sm:p-5 xl:col-span-2">
          <SectionTitle action={<span className="label-caps">Last 30 days</span>}>Check-ins</SectionTitle>
          <div className="mt-3.5 h-[185px] sm:mt-4 sm:h-[220px]">{visits.data ? <VisitsChart data={visits.data} /> : <Skeleton className="h-full" />}</div>
        </section>

        <section className="panel flex min-w-0 flex-col p-4 sm:p-5">
          <SectionTitle action={<span className="num font-mono text-[12px] text-amber">{stats.expiring.length}</span>}>Expiring</SectionTitle>
          <div className="mt-2 -mx-2 flex max-h-[260px] min-h-0 flex-col overflow-x-hidden overflow-y-auto">
            {stats.expiring.length === 0 ? (
              <Empty icon={<Hourglass className="size-5" />} label="Nothing expiring this week" />
            ) : (
              stats.expiring.map((m) => (
                <Row key={m.id} to={`/admin/members/${m.id}`}>
                  <PlateAvatar name={m.full_name} gender={m.gender} size={36} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14px] text-white">{m.full_name}</div>
                    <div className="truncate text-[12px] text-mute">{m.plan_name} · {fmtDate(m.end_date, 'd MMM')}</div>
                  </div>
                  <span className={cn('num shrink-0 font-mono text-[12px]', (m.days_left ?? 0) <= 0 ? 'text-ember' : 'text-amber')}>
                    {(m.days_left ?? 0) <= 0 ? `${Math.abs(m.days_left ?? 0)}d ago` : `${m.days_left}d`}
                  </span>
                </Row>
              ))
            )}
          </div>
        </section>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <section className="panel flex min-w-0 flex-col p-4 sm:p-5">
          <SectionTitle action={<Link to="/admin/fees" className="-my-2 -mr-2 inline-flex h-10 items-center rounded-lg px-2 text-[12.5px] text-mute hover:text-white">View all</Link>}>Overdue</SectionTitle>
          <div className="mt-2 -mx-2 flex flex-col">
            {overdue.length === 0 ? (
              <Empty icon={<AlarmClock className="size-5" />} label="No overdue fees" />
            ) : (
              overdue
                .slice()
                .sort((a, b) => a.due_date.localeCompare(b.due_date))
                .slice(0, 6)
                .map((d) => (
                  <div key={d.id} className="flex min-h-14 min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl px-2 py-2 hover:bg-white/[0.03] sm:flex-nowrap">
                    <Link to={`/admin/members/${d.members.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                      <PlateAvatar name={d.members.full_name} gender={d.members.gender} size={36} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[14px] text-white">{d.members.full_name}</div>
                        <div className="truncate text-[12px] text-mute">{daysBetween(d.due_date, t)}d late<span className="hidden sm:inline"> · {d.plan_name}</span></div>
                      </div>
                    </Link>
                    <div className="flex shrink-0 items-center gap-2 pl-[48px] sm:pl-0">
                      <span className="num shrink-0 font-mono text-[13.5px] text-ember">{inr(d.balance)}</span>
                      <MessageButtons
                        phone={d.members.phone}
                        context="fee reminder"
                        getText={(lang) =>
                          feeReminderText({
                            memberName: d.members.full_name,
                            planName: d.plan_name,
                            months: d.months,
                            balance: d.balance,
                            dueDate: d.due_date,
                            feeStatus: d.fee_status,
                            gymName: settings.data?.gym_name,
                            upiId: settings.data?.upi_id,
                            lang,
                          })
                        }
                      />
                      <Button size="sm" variant="subtle" onClick={() => setPayFor(d)}>Collect</Button>
                    </div>
                  </div>
                ))
            )}
          </div>
        </section>

        <section className="panel flex min-w-0 flex-col p-4 sm:p-5">
          <SectionTitle action={<span className="num font-mono text-[12px] text-amber">{stats.missed.length}</span>}>Missed gym</SectionTitle>
          <div className="mt-2 -mx-2 flex flex-col">
            {stats.missed.length === 0 ? (
              <Empty icon={<UserX className="size-5" />} label="Everyone is showing up" />
            ) : (
              stats.missed.slice(0, 6).map(({ member: m, daysMissed }) => (
                <div key={m.id} className="flex min-h-14 min-w-0 items-center gap-2 rounded-xl px-2 py-2 hover:bg-white/[0.03]">
                  <Link to={`/admin/members/${m.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                    <PlateAvatar name={m.full_name} gender={m.gender} size={36} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[14px] text-white">{m.full_name}</div>
                      <div className="truncate text-[12px] text-mute">
                        {daysMissed === null ? `No visits · joined ${fmtDate(m.joined_on, 'd MMM')}` : `Missed ${daysMissed}d`}
                      </div>
                    </div>
                  </Link>
                  <MessageButtons
                    phone={m.phone}
                    context="missed gym message"
                    getText={(lang) => missedGymText({ memberName: m.full_name, daysMissed, gymName: settings.data?.gym_name, lang })}
                  />
                </div>
              ))
            )}
          </div>
        </section>

        <section className="panel flex min-w-0 flex-col p-4 sm:p-5">
          <SectionTitle>Recent payments</SectionTitle>
          <div className="mt-2 -mx-2 flex flex-col">
            {(payments.data ?? []).map((p) => (
              <div key={p.id} className="flex min-h-14 min-w-0 items-center gap-3 rounded-xl px-2 py-2 hover:bg-white/[0.03]">
                <Link to={`/admin/members/${p.members.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                  <PlateAvatar name={p.members.full_name} gender={p.members.gender} size={36} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14px] text-white">{p.members.full_name}</div>
                    <div className="truncate text-[12px] text-mute">
                      #{p.receipt_no} · {fmtDate(p.paid_on, 'd MMM')} · {p.method.toUpperCase()}
                    </div>
                  </div>
                </Link>
                <span className="num shrink-0 font-mono text-[14px] text-lime">{inr(p.amount)}</span>
                <Button size="icon" variant="ghost" onClick={() => openReceipt(p.receipt_no)} aria-label="Print receipt">
                  <Printer className="size-4" />
                </Button>
              </div>
            ))}
          </div>
        </section>
      </div>

      <MemberDialog open={newOpen} onOpenChange={setNewOpen} onSaved={(m, isNew) => isNew && navigate(`/admin/members/${m.id}?start=1`)} />
      <PaymentDialog
        open={!!payFor}
        onOpenChange={(o) => !o && setPayFor(null)}
        memberName={payFor?.members.full_name ?? ''}
        memberPhone={payFor?.members.phone}
        membership={payFor}
      />
    </>
  )
}
