import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { format, parseISO } from 'date-fns'
import { CheckCheck, Printer, Receipt, Search, Wallet } from 'lucide-react'
import { PageHeader } from '@/components/AppShell'
import { Button, Empty, Input, PlateAvatar, Skeleton, Stamp } from '@/components/ui'
import { openReceipt, PaymentDialog } from '@/components/dialogs'
import { MessageButtons } from '@/components/MessageButtons'
import { feeReminderText } from '@/lib/messaging'
import { useDues, useMonthlyCollections, useRecentPayments, useSettings, type DueRow } from '@/lib/queries'
import { daysBetween, durationLabel, fmtDate, inr, memberCode, todayISO } from '@/lib/format'
import { cn } from '@/lib/utils'

const tabs = [
  { id: 'overdue', label: 'Overdue' },
  { id: 'due', label: 'Due' },
  { id: 'payments', label: 'Payments' },
] as const
type Tab = (typeof tabs)[number]['id']

function Total({ label, value, tone, sub }: { label: string; value: string; tone: string; sub: string }) {
  return (
    <div className="panel panel-hairline min-w-0 p-4 sm:p-5">
      <div className="label-caps truncate">{label}</div>
      <div className={cn('num mt-2 truncate font-display text-[30px] leading-none font-semibold sm:text-[34px]', tone)}>{value}</div>
      <div className="mt-2 truncate text-[12.5px] text-mute">{sub}</div>
    </div>
  )
}

export default function Fees() {
  const dues = useDues()
  const payments = useRecentPayments(60)
  const collections = useMonthlyCollections(1)
  const settings = useSettings()
  const [params, setParams] = useSearchParams()
  const tab = (params.get('t') as Tab) || 'overdue'
  const [q, setQ] = useState('')
  const [payFor, setPayFor] = useState<DueRow | null>(null)
  const t = todayISO()

  const live = (dues.data ?? []).filter((d) => !d.members.archived)
  const overdue = live.filter((d) => d.fee_status === 'overdue')
  const due = live.filter((d) => d.fee_status === 'due')
  const monthTotal = collections.data?.[0]?.month === t.slice(0, 7) + '-01' ? collections.data[0].total : 0

  const needle = q.trim().toLowerCase()
  const rows = useMemo(() => {
    const src = tab === 'overdue' ? overdue : due
    return src
      .filter((d) => !needle || d.members.full_name.toLowerCase().includes(needle) || d.members.phone.includes(needle))
      .sort((a, b) => a.due_date.localeCompare(b.due_date))
  }, [tab, overdue, due, needle])

  const payRows = (payments.data ?? []).filter((p) => !needle || p.members.full_name.toLowerCase().includes(needle) || String(p.receipt_no).includes(needle))

  const sum = (xs: DueRow[]) => xs.reduce((s, d) => s + d.balance, 0)

  return (
    <>
      <PageHeader kicker="Money" title="Fees" />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <Total label="Overdue" value={inr(sum(overdue))} tone="text-ember" sub={`${overdue.length} bills`} />
        <Total label="Due" value={inr(sum(due))} tone="text-amber" sub={`${due.length} bills`} />
        <Total label={`Collected · ${format(parseISO(t), 'MMM')}`} value={inr(monthTotal)} tone="text-lime" sub={`${(payments.data ?? []).filter((p) => p.paid_on.slice(0, 7) === t.slice(0, 7)).length} payments`} />
      </div>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1 rounded-xl border border-line-soft bg-coal p-1">
          {tabs.map((x) => {
            const on = x.id === tab
            const n = x.id === 'overdue' ? overdue.length : x.id === 'due' ? due.length : null
            return (
              <button
                key={x.id}
                onClick={() => setParams(x.id === 'overdue' ? {} : { t: x.id }, { replace: true })}
                className={cn(
                  'flex h-9 flex-1 cursor-pointer items-center justify-center gap-2 rounded-[9px] px-3.5 text-[13px] font-medium whitespace-nowrap transition-colors sm:flex-none',
                  on ? 'bg-iron text-white shadow-[0_0_0_1px_color-mix(in_srgb,var(--color-primary)_50%,transparent)]' : 'text-mute hover:text-silver',
                )}
              >
                {x.label}
                {n !== null && <span className={cn('num font-mono text-[11px]', on ? 'text-ember' : 'text-dim')}>{n}</span>}
              </button>
            )
          })}
        </div>
        <div className="relative min-w-0 sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-dim" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tab === 'payments' ? 'Name or receipt no.' : 'Name or phone'} className="pl-10" />
        </div>
      </div>

      <div className="panel mt-4 overflow-hidden">
        {dues.isLoading || payments.isLoading ? (
          <div className="flex flex-col gap-2 p-4">
            {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-16" />)}
          </div>
        ) : tab === 'payments' ? (
          payRows.length === 0 ? (
            <Empty icon={<Receipt className="size-5" />} label="No payments" className="py-16" />
          ) : (
            <ul className="divide-y divide-line-soft">
              {payRows.map((p) => (
                <li key={p.id} className="flex min-h-16 min-w-0 items-center gap-3 px-3 py-2.5 sm:px-5">
                  <div className="hidden size-11 shrink-0 place-items-center rounded-xl bg-lime/[0.08] font-mono text-[11px] text-lime sm:grid">#{p.receipt_no}</div>
                  <Link to={`/admin/members/${p.members.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                    <PlateAvatar name={p.members.full_name} gender={p.members.gender} size={36} className="sm:hidden" />
                    <div className="min-w-0">
                      <div className="truncate text-[14px] text-white">{p.members.full_name}</div>
                      <div className="truncate text-[12px] text-mute">
                        <span className="sm:hidden">#{p.receipt_no} · </span>
                        {fmtDate(p.paid_on)} · {p.method.toUpperCase()}
                        {p.note ? ` · ${p.note}` : ''}
                      </div>
                    </div>
                  </Link>
                  <span className="num shrink-0 font-mono text-[14px] text-lime">{inr(p.amount)}</span>
                  <Button size="icon" variant="ghost" onClick={() => openReceipt(p.receipt_no)} aria-label="Print receipt">
                    <Printer className="size-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )
        ) : rows.length === 0 ? (
          <Empty icon={<CheckCheck className="size-5" />} label={tab === 'overdue' ? 'No overdue fees' : 'Nothing due'} className="py-16" />
        ) : (
          <ul className="divide-y divide-line-soft">
            {rows.map((d) => {
              const late = daysBetween(d.due_date, t)
              const pct = d.total ? Math.round((d.paid / d.total) * 100) : 0
              return (
                <li key={d.id} className="grid min-w-0 grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2.5 px-3 py-3 sm:px-5 md:grid-cols-[minmax(200px,1.6fr)_minmax(150px,1fr)_minmax(170px,1.2fr)_auto] md:gap-5">
                  <Link to={`/admin/members/${d.members.id}`} className="flex min-w-0 items-center gap-3">
                    <PlateAvatar name={d.members.full_name} gender={d.members.gender} size={40} />
                    <div className="min-w-0">
                      <div className="truncate text-[14.5px] font-medium text-white">{d.members.full_name}</div>
                      <div className="truncate font-mono text-[11.5px] text-dim">
                        {memberCode(d.members.member_no)} · {d.members.phone}
                      </div>
                    </div>
                  </Link>

                  <div className="flex items-center gap-1.5 md:order-last">
                    <MessageButtons
                      phone={d.members.phone}
                      context="fee reminder"
                      text={feeReminderText({
                        memberName: d.members.full_name,
                        planName: d.plan_name,
                        months: d.months,
                        balance: d.balance,
                        dueDate: d.due_date,
                        feeStatus: d.fee_status,
                        gymName: settings.data?.gym_name,
                        upiId: settings.data?.upi_id,
                      })}
                    />
                    <Button size="sm" onClick={() => setPayFor(d)}>
                      <Wallet className="size-3.5" />
                      Collect
                    </Button>
                  </div>

                  <div className="min-w-0 pl-[52px] md:pl-0">
                    <div className="truncate text-[13px] text-silver">
                      {d.plan_name} · {durationLabel(d.months)}
                    </div>
                    <div className={cn('truncate text-[12px]', late > 0 ? 'text-ember' : 'text-amber')}>
                      {late > 0 ? `${late} days late` : late === 0 ? 'Due today' : `Due in ${-late}d`} · {fmtDate(d.due_date, 'd MMM')}
                    </div>
                  </div>

                  <div className="col-span-2 min-w-0 pl-[52px] md:col-span-1 md:pl-0">
                    <div className="flex items-baseline justify-between gap-2">
                      <Stamp status={d.fee_status}>{inr(d.balance)}</Stamp>
                      <span className="num truncate font-mono text-[11.5px] text-dim">
                        {inr(d.paid)} / {inr(d.total)}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink">
                      <div className="h-full rounded-full bg-gradient-to-r from-lime/60 to-lime" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>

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
