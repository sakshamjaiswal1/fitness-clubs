import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { format, parseISO } from 'date-fns'
import { CheckCheck, Download, Plus, Printer, Receipt, Search, Trash2, TrendingDown, Wallet } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@clubs/auth/src/access'
import { PageHeader } from '@/components/AppShell'
import { Button, Dialog, Empty, Field, Input, NativeSelect, PlateAvatar, Skeleton, Stamp } from '@/components/ui'
import { openReceipt, PaymentDialog } from '@/components/dialogs'
import { MessageButtons } from '@/components/MessageButtons'
import { downloadCsv } from '@/lib/export'
import { feeReminderText } from '@/lib/messaging'
import {
  useDeleteExpense,
  useDues,
  useExpenses,
  useMonthlyCollections,
  useMonthlyExpenses,
  useRecentPayments,
  useSaveExpense,
  useSettings,
  type DueRow,
} from '@/lib/queries'
import { daysBetween, durationLabel, fmtDate, inr, memberCode, todayISO } from '@/lib/format'
import { validatePositiveInt, validateSafeText } from '@/lib/validation'
import type { ExpenseCategory, ExpenseMethod } from '@/lib/types'
import { cn } from '@/lib/utils'

const CATEGORIES: { id: ExpenseCategory; label: string }[] = [
  { id: 'rent', label: 'Rent' },
  { id: 'electricity', label: 'Electricity / Bills' },
  { id: 'salary', label: 'Trainer Salaries' },
  { id: 'equipment', label: 'Equipment' },
  { id: 'maintenance', label: 'Maintenance' },
  { id: 'supplements', label: 'Supplements Stock' },
  { id: 'marketing', label: 'Marketing' },
  { id: 'other', label: 'Other' },
]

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
  const { owner } = useAuth()
  const dues = useDues()
  const payments = useRecentPayments(100)
  const collections = useMonthlyCollections(1)
  const expenses = useExpenses(owner)
  const monthlyExpenses = useMonthlyExpenses(1, owner)
  const saveExpense = useSaveExpense()
  const delExpense = useDeleteExpense()
  const settings = useSettings()

  const [params, setParams] = useSearchParams()
  const tab = (params.get('t') as 'overdue' | 'due' | 'payments' | 'expenses') || 'overdue'
  const [q, setQ] = useState('')
  const [payFor, setPayFor] = useState<DueRow | null>(null)
  const [expOpen, setExpOpen] = useState(false)
  const [expForm, setExpForm] = useState({
    category: 'rent' as ExpenseCategory,
    title: '',
    amount: '',
    spent_on: todayISO(),
    method: 'upi' as ExpenseMethod,
    note: '',
  })

  const t = todayISO()
  const monthPrefix = t.slice(0, 7)

  const live = (dues.data ?? []).filter((d) => !d.members.archived)
  const overdue = live.filter((d) => d.fee_status === 'overdue')
  const due = live.filter((d) => d.fee_status === 'due')
  const monthTotal = collections.data?.[0]?.month === monthPrefix + '-01' ? collections.data[0].total : 0
  const monthExp = monthlyExpenses.data?.[0]?.month === monthPrefix + '-01' ? monthlyExpenses.data[0].total : 0
  const netProfit = monthTotal - monthExp

  const needle = q.trim().toLowerCase()
  const rows = useMemo(() => {
    const src = tab === 'overdue' ? overdue : due
    return src
      .filter((d) => !needle || d.members.full_name.toLowerCase().includes(needle) || d.members.phone.includes(needle))
      .sort((a, b) => a.due_date.localeCompare(b.due_date))
  }, [tab, overdue, due, needle])

  const payRows = (payments.data ?? []).filter(
    (p) => !needle || p.members.full_name.toLowerCase().includes(needle) || String(p.receipt_no).includes(needle),
  )

  const expRows = (expenses.data ?? []).filter(
    (e) => !needle || e.title.toLowerCase().includes(needle) || e.category.toLowerCase().includes(needle),
  )

  const sum = (xs: DueRow[]) => xs.reduce((s, d) => s + d.balance, 0)

  const tabs = owner
    ? ([
        { id: 'overdue', label: 'Overdue' },
        { id: 'due', label: 'Due' },
        { id: 'payments', label: 'Payments' },
        { id: 'expenses', label: 'Expenses' },
      ] as const)
    : ([
        { id: 'overdue', label: 'Overdue' },
        { id: 'due', label: 'Due' },
        { id: 'payments', label: 'Payments' },
      ] as const)

  const submitExpense = async () => {
    const amt = parseInt(expForm.amount.replace(/[^\d]/g, ''), 10) || 0
    const title = expForm.title.trim()
    const err =
      (title.length < 2 ? 'Enter an expense description' : null) ??
      validatePositiveInt(amt, 'Amount') ??
      validateSafeText(expForm.note, 300, 'Note')
    if (err) {
      toast.error(err)
      return
    }
    try {
      await saveExpense.mutateAsync({
        category: expForm.category,
        title,
        amount: amt,
        spent_on: expForm.spent_on || t,
        method: expForm.method,
        note: expForm.note.trim() || null,
      })
      toast.success('Expense recorded')
      setExpOpen(false)
      setExpForm({ category: 'rent', title: '', amount: '', spent_on: t, method: 'upi', note: '' })
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  const exportCsv = () => {
    if (tab === 'payments') {
      downloadCsv(
        `payments-${t}.csv`,
        ['Receipt #', 'Member', 'Code', 'Date', 'Method', 'Amount (INR)', 'Note'],
        payRows.map((p) => [p.receipt_no, p.members.full_name, memberCode(p.members.member_no), p.paid_on, p.method, p.amount, p.note ?? '']),
      )
      toast.success(`Exported ${payRows.length} payments`)
    } else if (tab === 'expenses') {
      downloadCsv(
        `expenses-${t}.csv`,
        ['Date', 'Category', 'Description', 'Method', 'Amount (INR)', 'Note'],
        expRows.map((e) => [e.spent_on, e.category, e.title, e.method, e.amount, e.note ?? '']),
      )
      toast.success(`Exported ${expRows.length} expenses`)
    } else {
      downloadCsv(
        `${tab}-fees-${t}.csv`,
        ['Member', 'Code', 'Phone', 'Plan', 'Due Date', 'Total', 'Paid', 'Balance'],
        rows.map((d) => [d.members.full_name, memberCode(d.members.member_no), d.members.phone, d.plan_name, d.due_date, d.total, d.paid, d.balance]),
      )
      toast.success(`Exported ${rows.length} ${tab} bills`)
    }
  }

  return (
    <>
      <PageHeader
        kicker="Money & Profit"
        title="Fees"
        actions={
          <>
            <Button variant="outline" onClick={exportCsv}>
              <Download className="size-4" />
              Export CSV
            </Button>
            {owner && (
              <Button onClick={() => setExpOpen(true)}>
                <Plus className="size-4" />
                Log Expense
              </Button>
            )}
          </>
        }
      />

      <div className={cn('grid grid-cols-1 gap-3 sm:gap-4', owner ? 'sm:grid-cols-2 xl:grid-cols-4' : 'sm:grid-cols-3')}>
        <Total label="Overdue" value={inr(sum(overdue))} tone="text-ember" sub={`${overdue.length} bills`} />
        <Total label="Due" value={inr(sum(due))} tone="text-amber" sub={`${due.length} bills`} />
        <Total
          label={`Collected · ${format(parseISO(t), 'MMM')}`}
          value={inr(monthTotal)}
          tone="text-lime"
          sub={`${(payments.data ?? []).filter((p) => p.paid_on.slice(0, 7) === monthPrefix).length} payments`}
        />
        {owner && (
          <Total
            label={`Net Profit · ${format(parseISO(t), 'MMM')}`}
            value={inr(netProfit)}
            tone={netProfit >= 0 ? 'text-sky' : 'text-ember'}
            sub={`Expenses ${inr(monthExp)}`}
          />
        )}
      </div>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1 overflow-x-auto rounded-xl border border-line-soft bg-coal p-1">
          {tabs.map((x) => {
            const on = x.id === tab
            const n =
              x.id === 'overdue'
                ? overdue.length
                : x.id === 'due'
                  ? due.length
                  : x.id === 'expenses'
                    ? (expenses.data ?? []).length
                    : null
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
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={tab === 'payments' ? 'Name or receipt no.' : tab === 'expenses' ? 'Description or category' : 'Name or phone'}
            className="pl-10"
          />
        </div>
      </div>

      <div className="panel mt-4 overflow-hidden">
        {dues.isLoading || payments.isLoading ? (
          <div className="flex flex-col gap-2 p-4">
            {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-16" />)}
          </div>
        ) : tab === 'expenses' && owner ? (
          expRows.length === 0 ? (
            <Empty icon={<TrendingDown className="size-5" />} label="No expenses logged yet" className="py-16" />
          ) : (
            <ul className="divide-y divide-line-soft">
              {expRows.map((e) => (
                <li key={e.id} className="flex min-h-16 min-w-0 items-center gap-3 px-3 py-2.5 sm:px-5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-[14px] font-medium text-white">{e.title}</span>
                      <Stamp status="upcoming">{e.category}</Stamp>
                    </div>
                    <div className="mt-0.5 truncate text-xs text-mute">
                      {fmtDate(e.spent_on)} · {e.method.toUpperCase()}
                      {e.note ? ` · ${e.note}` : ''}
                    </div>
                  </div>
                  <span className="num shrink-0 font-mono text-[14px] text-ember">−{inr(e.amount)}</span>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Delete expense"
                    className="text-dim hover:text-ember"
                    onClick={() => delExpense.mutateAsync(e.id).then(() => toast.success('Expense deleted'))}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )
        ) : tab === 'payments' ? (
          payRows.length === 0 ? (
            <Empty icon={<Receipt className="size-5" />} label="No payments" className="py-16" />
          ) : (
            <ul className="divide-y divide-line-soft">
              {payRows.map((p) => (
                <li key={p.id} className="flex min-h-16 min-w-0 items-center gap-3 px-3 py-2.5 sm:px-5">
                  <div className="hidden size-11 shrink-0 place-items-center rounded-xl bg-lime/[0.08] font-mono text-[11px] text-lime sm:grid">
                    #{p.receipt_no}
                  </div>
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
                <li
                  key={d.id}
                  className="grid min-w-0 grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2.5 px-3 py-3 sm:px-5 md:grid-cols-[minmax(200px,1.6fr)_minmax(150px,1fr)_minmax(170px,1.2fr)_auto] md:gap-5"
                >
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
                      showLangToggle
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

      <Dialog
        open={expOpen}
        onOpenChange={setExpOpen}
        kicker="Owner Expense Ledger"
        title="Log Club Expense"
        width="max-w-md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setExpOpen(false)}>Cancel</Button>
            <Button onClick={submitExpense} loading={saveExpense.isPending}>Save Expense</Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Category">
            <NativeSelect
              value={expForm.category}
              onChange={(e) => setExpForm((f) => ({ ...f, category: e.target.value as ExpenseCategory }))}
            >
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Amount ₹ *">
            <Input
              inputMode="numeric"
              value={expForm.amount}
              onChange={(e) => setExpForm((f) => ({ ...f, amount: e.target.value.replace(/[^\d]/g, '') }))}
              className="num font-mono"
              placeholder="5000"
            />
          </Field>
          <Field label="Description *" className="sm:col-span-2">
            <Input
              value={expForm.title}
              onChange={(e) => setExpForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g. Monthly shop rent / Electricity bill"
            />
          </Field>
          <Field label="Date">
            <Input type="date" max={t} value={expForm.spent_on} onChange={(e) => setExpForm((f) => ({ ...f, spent_on: e.target.value }))} />
          </Field>
          <Field label="Method">
            <NativeSelect
              value={expForm.method}
              onChange={(e) => setExpForm((f) => ({ ...f, method: e.target.value as ExpenseMethod }))}
            >
              <option value="upi">UPI</option>
              <option value="cash">Cash</option>
              <option value="bank">Bank Transfer</option>
              <option value="card">Card</option>
              <option value="other">Other</option>
            </NativeSelect>
          </Field>
          <Field label="Note" className="sm:col-span-2">
            <Input value={expForm.note} onChange={(e) => setExpForm((f) => ({ ...f, note: e.target.value }))} />
          </Field>
        </div>
      </Dialog>
    </>
  )
}
