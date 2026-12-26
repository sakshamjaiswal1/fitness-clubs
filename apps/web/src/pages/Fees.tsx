import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { format, parseISO } from 'date-fns'
import { CheckCheck, Download, Plus, Printer, QrCode, Receipt, Trash2, TrendingDown, Wallet } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@clubs/auth/src/context'
import { PageHeader } from '@/components/AppShell'
import { Button, Dialog, Empty, Field, Input, NativeSelect, PlateAvatar, Skeleton, Stamp } from '@/components/ui'
import {
  ExpandableSearch,
  GlideTabs,
  HoldToConfirmButton,
  MagneticButton,
  SkeletonHandoff,
} from '@/components/interactions'
import { PaymentDialog } from '@/components/dialogs'
import { FeeUpiModal, type FeeUpiTarget } from '@/components/FeeUpiModal'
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
import { daysBetween, durationLabel, fmtDate, inr, memberCode, openReceipt, parseRupeeInt, sanitizeRupeeInput, todayISO } from '@/lib/format'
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
    <div className="panel panel-hairline min-w-0 p-3.5 sm:p-5">
      <div className="label-caps truncate">{label}</div>
      <div className={cn('num mt-1.5 truncate font-display text-[24px] leading-none font-semibold sm:mt-2 sm:text-[34px]', tone)}>{value}</div>
      <div className="mt-1.5 truncate text-[11.5px] text-mute sm:mt-2 sm:text-[12.5px]">{sub}</div>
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
  const [upiFor, setUpiFor] = useState<FeeUpiTarget | null>(null)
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
  const monthCol = collections.data?.[0]?.month === monthPrefix + '-01' ? collections.data[0] : null
  const monthTotal = monthCol?.total ?? 0
  const monthPaymentsCount = monthCol?.payments ?? 0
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
    const amt = parseRupeeInt(expForm.amount)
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
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
            <Button
              variant="outline"
              className="w-full sm:w-auto"
              onClick={() =>
                setUpiFor({
                  mode: 'quick',
                  memberName: '',
                  memberPhone: '',
                  planName: 'Gym Membership Fee',
                  total: 0,
                  paid: 0,
                  balance: 0,
                  dueDate: t,
                  refCode: `UPI-${t.replace(/-/g, '').slice(2)}`,
                })
              }
            >
              <QrCode className="size-4" />
              UPI QR / Link
            </Button>
            <Button variant="outline" className="w-full sm:w-auto" onClick={exportCsv}>
              <Download className="size-4" />
              Export CSV
            </Button>
            {owner && (
              <MagneticButton className="col-span-2 w-full sm:col-span-1 sm:w-auto" onClick={() => setExpOpen(true)}>
                <Plus className="size-4" />
                Log Expense
              </MagneticButton>
            )}
          </div>
        }
      />

      <div className={cn('grid grid-cols-2 gap-2.5 sm:gap-4', owner ? 'xl:grid-cols-4' : 'sm:grid-cols-3')}>
        <Total label="Overdue" value={inr(sum(overdue))} tone="text-ember" sub={`${overdue.length} bills`} />
        <Total label="Due" value={inr(sum(due))} tone="text-amber" sub={`${due.length} bills`} />
        <Total
          label={`Collected · ${format(parseISO(t), 'MMM')}`}
          value={inr(monthTotal)}
          tone="text-lime"
          sub={`${monthPaymentsCount} payments`}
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
        <GlideTabs
          value={tab}
          onChange={(next) => setParams(next === 'overdue' ? {} : { t: next }, { replace: true })}
          items={tabs.map((x) => {
            const n =
              x.id === 'overdue'
                ? overdue.length
                : x.id === 'due'
                  ? due.length
                  : x.id === 'expenses'
                    ? (expenses.data ?? []).length
                    : null
            return {
              id: x.id,
              label: x.label,
              badge:
                n !== null ? (
                  <span className={cn('num font-mono text-[11px]', x.id === tab ? 'text-ember' : 'text-dim')}>
                    {n}
                  </span>
                ) : null,
            }
          })}
        />
        <ExpandableSearch
          value={q}
          onChange={setQ}
          placeholder={tab === 'payments' ? 'Name or receipt no.' : tab === 'expenses' ? 'Description or category' : 'Name or phone'}
          className="sm:shrink-0"
        />
      </div>

      <div className="panel mt-4 overflow-hidden">
        <SkeletonHandoff
          loading={dues.isLoading || payments.isLoading}
          skeleton={
            <div className="flex flex-col gap-2 p-4">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="h-16" />
              ))}
            </div>
          }
        >
        {tab === 'expenses' && owner ? (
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
                  <HoldToConfirmButton
                    size="icon"
                    variant="ghost"
                    aria-label="Hold to delete expense"
                    title="Press & hold to delete expense"
                    onConfirm={() => delExpense.mutateAsync(e.id).then(() => toast.success('Expense deleted'))}
                  >
                    <Trash2 className="size-4" />
                  </HoldToConfirmButton>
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
                  className="flex min-w-0 flex-col gap-3 px-3.5 py-3.5 sm:px-5 md:grid md:grid-cols-[minmax(200px,1.6fr)_minmax(150px,1fr)_minmax(170px,1.2fr)_auto] md:items-center md:gap-5"
                >
                  <div className="flex min-w-0 items-center justify-between gap-2 md:contents">
                    <Link to={`/admin/members/${d.members.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                      <PlateAvatar name={d.members.full_name} gender={d.members.gender} size={40} />
                      <div className="min-w-0">
                        <div className="truncate text-[14.5px] font-medium text-white">{d.members.full_name}</div>
                        <div className="truncate font-mono text-[11.5px] text-dim">
                          {memberCode(d.members.member_no)} · {d.members.phone}
                        </div>
                      </div>
                    </Link>
                    <Stamp status={d.fee_status} className="md:hidden">
                      {inr(d.balance)}
                    </Stamp>
                  </div>

                  <div className="min-w-0 md:order-2">
                    <div className="truncate text-[13px] text-silver">
                      {d.plan_name} · {durationLabel(d.months)}
                    </div>
                    <div className={cn('truncate text-[12px]', late > 0 ? 'text-ember' : 'text-amber')}>
                      {late > 0 ? `${late} days late` : late === 0 ? 'Due today' : `Due in ${-late}d`} · {fmtDate(d.due_date, 'd MMM')}
                    </div>
                  </div>

                  <div className="min-w-0 md:order-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <Stamp status={d.fee_status} className="hidden md:inline-flex">
                        {inr(d.balance)}
                      </Stamp>
                      <span className="num truncate font-mono text-[11.5px] text-dim">
                        Paid {inr(d.paid)} / {inr(d.total)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink md:mt-2">
                      <div className="h-full rounded-full bg-gradient-to-r from-lime/60 to-lime" style={{ width: `${pct}%` }} />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-line-soft pt-2.5 md:order-last md:justify-end md:border-t-0 md:pt-0">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setUpiFor({
                          mode: 'due',
                          memberName: d.members.full_name,
                          memberNo: d.members.member_no,
                          memberPhone: d.members.phone,
                          planName: d.plan_name,
                          months: d.months,
                          startDate: d.start_date,
                          endDate: d.end_date,
                          dueDate: d.due_date,
                          monthlyPrice: d.monthly_price,
                          baseAmount: d.base_amount,
                          discount: d.discount,
                          admissionFee: d.admission_fee,
                          total: d.total,
                          paid: d.paid,
                          balance: d.balance,
                          feeStatus: d.fee_status,
                          refCode: `${memberCode(d.members.member_no)}-FEE`,
                          note: d.note,
                        })
                      }
                    >
                      <QrCode className="size-3.5" />
                      UPI &amp; PDF
                    </Button>
                    <MessageButtons
                      phone={d.members.phone}
                      showLangToggle
                      context="fee reminder"
                      getText={(lang) =>
                        feeReminderText({
                          memberName: d.members.full_name,
                          memberCode: memberCode(d.members.member_no),
                          refCode: `${memberCode(d.members.member_no)}-FEE`,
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
                </li>
              )
            })}
          </ul>
        )}
        </SkeletonHandoff>
      </div>

      <PaymentDialog
        open={!!payFor}
        onOpenChange={(o) => !o && setPayFor(null)}
        memberName={payFor?.members.full_name ?? ''}
        memberPhone={payFor?.members.phone}
        membership={payFor}
      />

      <FeeUpiModal target={upiFor} onClose={() => setUpiFor(null)} />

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
              inputMode="decimal"
              value={expForm.amount}
              onChange={(e) => setExpForm((f) => ({ ...f, amount: sanitizeRupeeInput(e.target.value) }))}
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
