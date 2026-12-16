import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Banknote, Copy, CreditCard, Printer, QrCode, Smartphone, Wallet } from 'lucide-react'
import { buildPublicUpiPayUrl, buildUpiDeepLink, isValidUpiId } from '@config/upi'
import { Button, Dialog, Field, Input, Segmented, Textarea } from './ui'
import { MessageButtons } from './MessageButtons'
import { QrCodeSvg } from './QrCodeSvg'
import { feeReminderText } from '@/lib/messaging'
import {
  useCreateMembership,
  usePlans,
  useRecordPayment,
  useSaveMember,
  useSettings,
  type MemberInput,
} from '@/lib/queries'
import { addDaysISO, addMonthsISO, durationLabel, fmtDate, inr, todayISO } from '@/lib/format'
import { normalizeIndianPhone, validatePersonName, validatePhone, validateSafeText } from '@/lib/validation'
import type { Member, MembershipStatus, PayMethod } from '@/lib/types'
import { cn } from '@/lib/utils'

export const DUE_GRACE_DAYS = 3

export const openReceipt = (no: number) => window.open(`/admin/receipt/${no}`, '_blank', 'noopener')

const receiptToast = (title: string, no: number | null) =>
  no
    ? toast.success(title, { description: `Receipt #${no}`, action: { label: 'Print', onClick: () => openReceipt(no) } })
    : toast.success(title)

const methodOptions: { value: PayMethod; label: React.ReactNode }[] = [
  { value: 'cash', label: <><Banknote className="size-3.5" />Cash</> },
  { value: 'upi', label: <><Smartphone className="size-3.5" />UPI</> },
  { value: 'card', label: <><CreditCard className="size-3.5" />Card</> },
]

const toInt = (v: string) => {
  const n = parseInt(v.replace(/[^\d]/g, ''), 10)
  return Number.isFinite(n) ? n : 0
}

/* ---------- Member form ---------- */

export function MemberDialog({
  open,
  onOpenChange,
  member,
  onSaved,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  member?: Member | null
  onSaved?: (m: Member, isNew: boolean) => void
}) {
  const save = useSaveMember()
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<MemberInput>()

  useEffect(() => {
    if (!open) return
    reset({
      full_name: member?.full_name ?? '',
      phone: member?.phone ?? '',
      gender: member?.gender ?? 'male',
      dob: member?.dob ?? null,
      address: member?.address ?? '',
      joined_on: member?.joined_on ?? todayISO(),
      notes: member?.notes ?? '',
    })
  }, [open, member, reset])

  const gender = watch('gender')

  const onSubmit = handleSubmit(async (values) => {
    const err =
      validatePersonName(values.full_name) ??
      validatePhone(values.phone) ??
      validateSafeText(values.address, 240, 'Address') ??
      validateSafeText(values.notes, 500, 'Notes')
    if (err) {
      toast.error(err)
      return
    }
    try {
      const clean: MemberInput = {
        ...values,
        full_name: values.full_name.trim().replace(/\s+/g, ' '),
        phone: normalizeIndianPhone(values.phone),
        dob: values.dob || null,
        address: values.address?.trim() || null,
        notes: values.notes?.trim() || null,
      }
      const saved = await save.mutateAsync({ id: member?.id, values: clean })
      if (member) toast.success('Member updated')
      onOpenChange(false)
      onSaved?.(saved, !member)
    } catch (e) {
      toast.error((e as Error).message)
    }
  })

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      kicker={member ? 'Edit member' : 'New member'}
      title={member ? member.full_name : 'Add member'}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={onSubmit} loading={save.isPending}>{member ? 'Save changes' : 'Add member'}</Button>
        </>
      }
    >
      <form onSubmit={onSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Full name" error={errors.full_name?.message} className="sm:col-span-2">
          <Input autoFocus {...register('full_name', { required: 'Required', minLength: { value: 2, message: 'Too short' } })} />
        </Field>
        <Field label="Phone" error={errors.phone?.message}>
          <Input
            inputMode="numeric"
            {...register('phone', {
              required: 'Required',
              validate: (v) => v.replace(/\D/g, '').length >= 10 || '10 digits',
            })}
          />
        </Field>
        <Field label="Gender">
          <Segmented
            value={gender ?? 'male'}
            onChange={(v) => setValue('gender', v)}
            options={[
              { value: 'male', label: 'Male' },
              { value: 'female', label: 'Female' },
              { value: 'other', label: 'Other' },
            ]}
          />
        </Field>
        <Field label="Date of birth">
          <Input type="date" max={todayISO()} {...register('dob')} />
        </Field>
        <Field label="Joined on" error={errors.joined_on?.message}>
          <Input type="date" max={todayISO()} {...register('joined_on', { required: 'Required' })} />
        </Field>
        <Field label="Address" className="sm:col-span-2">
          <Input {...register('address')} />
        </Field>
        <Field label="Notes" className="sm:col-span-2">
          <Textarea rows={2} {...register('notes')} />
        </Field>
        <button type="submit" className="hidden" />
      </form>
    </Dialog>
  )
}

/* ---------- Bill summary ---------- */

function BillLine({ label, value, strong, tone }: { label: string; value: string; strong?: boolean; tone?: 'minus' | 'due' }) {
  return (
    <div className={cn('flex items-baseline justify-between gap-3', strong ? 'text-white' : 'text-mute')}>
      <span className={cn('min-w-0 truncate', strong ? 'font-display tracking-[0.1em] uppercase' : 'text-[13px]')}>{label}</span>
      <span
        className={cn(
          'num shrink-0 font-mono',
          strong ? 'text-lg text-white' : 'text-[13px] text-silver',
          tone === 'minus' && 'text-lime',
          tone === 'due' && 'text-ember',
        )}
      >
        {value}
      </span>
    </div>
  )
}

/* ---------- New / renew membership ---------- */

export function MembershipDialog({
  open,
  onOpenChange,
  member,
  latest,
  isFirst,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  member: Pick<Member, 'id' | 'full_name'> | null
  latest?: Pick<MembershipStatus, 'plan_id' | 'months' | 'end_date' | 'validity'> | null
  isFirst: boolean
}) {
  const { data: plans } = usePlans()
  const { data: settings } = useSettings()
  const [requestId,setRequestId]=useState(() => crypto.randomUUID())
  const create = useCreateMembership()

  const [planId, setPlanId] = useState('complete')
  const [months, setMonths] = useState(1)
  const [start, setStart] = useState(todayISO())
  const [discount, setDiscount] = useState('')
  const [withAdmission, setWithAdmission] = useState(isFirst)
  const [payNow, setPayNow] = useState('')
  const [payTouched, setPayTouched] = useState(false)
  const [method, setMethod] = useState<PayMethod>('cash')
  const [note, setNote] = useState('')

  useEffect(() => {
    if (!open) return
    setRequestId(crypto.randomUUID())
    const active = plans?.filter((p) => p.active) ?? []
    const preferred =
      latest?.plan_id && active.some((p) => p.id === latest.plan_id)
        ? latest.plan_id
        : active[0]?.id ?? latest?.plan_id ?? 'complete'
    setPlanId(preferred)
    setMonths(latest?.months ?? 1)
    setStart(latest && latest.validity !== 'expired' ? latest.end_date : todayISO())
    setDiscount('')
    setWithAdmission(isFirst)
    setPayTouched(false)
    setMethod('cash')
    setNote('')
  }, [open, latest, isFirst, plans])

  const plan = plans?.find((p) => p.id === planId && p.active)
  const base = (plan?.monthly_price ?? 0) * months
  const disc = Math.min(toInt(discount), base)
  const adm = withAdmission ? (settings?.admission_fee ?? 0) : 0
  const total = Math.max(base - disc + adm, 0)
  const pay = payTouched ? Math.min(toInt(payNow), total) : total
  const end = addMonthsISO(start, months)

  const submit = async () => {
    if (!member || !plan) return
    try {
      const res = await create.mutateAsync({
        membership: {
          request_id: requestId,
          member_id: member.id,
          plan_id: plan.id,
          months,
          start_date: start,
          end_date: end,
          due_date: addDaysISO(start, DUE_GRACE_DAYS),
          monthly_price: plan.monthly_price,
          base_amount: base,
          discount: disc,
          admission_fee: adm,
          note: note.trim() || null,
        },
        payment: pay > 0 ? { member_id: member.id, amount: pay, paid_on: todayISO(), method, note: pay < total ? 'Part payment' : null } : undefined,
      })
      receiptToast(isFirst ? 'Membership started' : 'Membership renewed', res.receiptNo)
      onOpenChange(false)
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      width="max-w-2xl"
      kicker={isFirst ? 'New membership' : 'Renew'}
      title={member?.full_name ?? ''}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} loading={create.isPending} disabled={!plan}>
            <Wallet className="size-4" />
            {pay > 0 ? `Save · collect ${inr(pay)}` : 'Save'}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-5 md:grid-cols-[1fr_240px]">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <span className="label-caps">Plan</span>
            <div className="grid grid-cols-2 gap-2">
              {plans && !plans.some(p=>p.active) && <p className="text-mute">An owner must activate a plan in Settings first.</p>}
              {plans?.filter((p) => p.active).map((p) => {
                const on = p.id === planId
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPlanId(p.id)}
                    className={cn(
                      'relative min-w-0 cursor-pointer overflow-hidden rounded-xl border p-3 text-left transition-colors',
                      on ? 'border-primary/70 bg-primary/[0.08]' : 'border-line bg-ink/60 hover:border-hover-line',
                    )}
                  >
                    <div className="truncate font-display text-[17px] font-semibold tracking-wide text-white uppercase">{p.name}</div>
                    <div className="truncate text-[12px] text-mute">{p.tag}</div>
                    <div className="num mt-2 font-mono text-[13px] text-silver">
                      {inr(p.monthly_price)}<span className="text-dim">/mo</span>
                    </div>
                    {on && <span className="absolute top-3 right-3 size-2 rounded-full bg-primary shadow-[0_0_10px_var(--color-primary)]" />}
                  </button>
                )
              })}
            </div>
          </div>

          <Field label="Duration">
            <Segmented value={months} onChange={setMonths} options={[1, 3, 6].map((m) => ({ value: m, label: durationLabel(m) }))} />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Starts">
              <Input type="date" value={start} onChange={(e) => e.target.value && setStart(e.target.value)} />
            </Field>
            <Field label="Ends">
              <div className="flex h-11 items-center rounded-xl border border-dashed border-line px-3.5 text-[14px] text-silver">{fmtDate(end)}</div>
            </Field>
            <Field label="Discount ₹">
              <Input inputMode="numeric" value={discount} onChange={(e) => setDiscount(e.target.value.replace(/[^\d]/g, ''))} placeholder="0" />
            </Field>
            <Field label={`Admission ${inr(settings?.admission_fee ?? 0)}`}>
              <Segmented value={withAdmission ? 'y' : 'n'} onChange={(v) => setWithAdmission(v === 'y')} options={[{ value: 'y', label: 'Add' }, { value: 'n', label: 'Skip' }]} />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Collect now ₹">
              <Input
                inputMode="numeric"
                value={payTouched ? payNow : String(total)}
                onChange={(e) => {
                  setPayTouched(true)
                  setPayNow(e.target.value.replace(/[^\d]/g, ''))
                }}
              />
            </Field>
            <Field label="Method">
              <Segmented value={method} onChange={setMethod} options={methodOptions} />
            </Field>
          </div>
          <Field label="Note">
            <Input value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>

        <div className="knurl flex h-fit flex-col gap-2 rounded-2xl border border-line-soft bg-ink/70 p-4">
          <div className="label-caps mb-1">Bill</div>
          <BillLine label={`${plan?.name ?? ''} × ${months}`} value={inr(base)} />
          {disc > 0 && <BillLine label="Discount" value={`− ${inr(disc)}`} tone="minus" />}
          {adm > 0 && <BillLine label="Admission" value={inr(adm)} />}
          <div className="my-1 border-t border-dashed border-line" />
          <BillLine label="Total" value={inr(total)} strong />
          <BillLine label="Paying now" value={inr(pay)} />
          <BillLine label="Balance" value={inr(total - pay)} tone={total - pay > 0 ? 'due' : undefined} />
        </div>
      </div>
    </Dialog>
  )
}

/* ---------- Record payment ---------- */

export function PaymentDialog({
  open,
  onOpenChange,
  memberName,
  memberPhone,
  membership,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  memberName: string
  memberPhone?: string
  membership: MembershipStatus | null
}) {
  const { data: settings } = useSettings()
  const [requestId,setRequestId]=useState(() => crypto.randomUUID())
  const record = useRecordPayment()
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(todayISO())
  const [method, setMethod] = useState<PayMethod>('cash')
  const [note, setNote] = useState('')

  useEffect(() => {
    if (!open || !membership) return
    setRequestId(crypto.randomUUID())
    setAmount(String(membership.balance))
    setDate(todayISO())
    setMethod('cash')
    setNote('')
  }, [open, membership])

  const amt = Math.min(toInt(amount), membership?.balance ?? 0)
  const after = (membership?.balance ?? 0) - amt
  const quick = useMemo(() => {
    if (!membership) return []
    const b = membership.balance
    return Array.from(new Set([b, Math.round(b / 2 / 50) * 50, 500].filter((x) => x > 0 && x <= b)))
  }, [membership])

  const submit = async () => {
    if (!membership || amt <= 0) return
    try {
      const p = await record.mutateAsync({
        request_id:requestId,
        membership_id: membership.id,
        member_id: membership.member_id,
        amount: amt,
        paid_on: date,
        method,
        note: note.trim() || (after > 0 ? 'Part payment' : null),
      })
      receiptToast(`${inr(amt)} received`, p.receipt_no)
      onOpenChange(false)
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      kicker="Record payment"
      title={memberName}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} loading={record.isPending} disabled={amt <= 0}>
            <Printer className="size-4" />
            Save {amt > 0 ? inr(amt) : ''}
          </Button>
        </>
      }
    >
      {membership && (
        <div className="flex flex-col gap-4">
          <div className="knurl grid grid-cols-3 gap-px overflow-hidden rounded-2xl border border-line-soft bg-line-soft">
            {[
              ['Total', inr(membership.total), 'text-white'],
              ['Paid', inr(membership.paid), 'text-lime'],
              ['Balance', inr(membership.balance), 'text-ember'],
            ].map(([l, v, c]) => (
              <div key={l} className="min-w-0 bg-ink/90 px-3 py-3">
                <div className="label-caps truncate">{l}</div>
                <div className={cn('num mt-1 truncate font-mono text-[17px]', c)}>{v}</div>
              </div>
            ))}
          </div>
          <div className="truncate text-[13px] text-mute">
            {membership.plan_name} · {durationLabel(membership.months)} · {fmtDate(membership.start_date, 'd MMM')} – {fmtDate(membership.end_date)}
          </div>
          {memberPhone && membership.balance > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line-soft bg-ink/60 px-3.5 py-2.5">
              <span className="label-caps">Send reminder</span>
              <MessageButtons
                variant="labeled"
                showLangToggle
                phone={memberPhone}
                context="fee reminder"
                getText={(lang) =>
                  feeReminderText({
                    memberName,
                    planName: membership.plan_name,
                    months: membership.months,
                    balance: membership.balance,
                    dueDate: membership.due_date,
                    feeStatus: membership.fee_status,
                    gymName: settings?.gym_name,
                    upiId: settings?.upi_id,
                    lang,
                  })
                }
              />
            </div>
          )}
          <Field label="Amount ₹">
            <Input inputMode="numeric" autoFocus value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ''))} className="num font-mono text-lg" />
          </Field>
          <div className="flex flex-wrap gap-2">
            {quick.map((q) => (
              <Button key={q} size="sm" variant="outline" onClick={() => setAmount(String(q))}>
                {q === membership.balance ? `Full ${inr(q)}` : inr(q)}
              </Button>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Date">
              <Input type="date" max={todayISO()} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
            </Field>
            <Field label="Method">
              <Segmented value={method} onChange={setMethod} options={methodOptions} />
            </Field>
          </div>
          {method === 'upi' && amt > 0 && isValidUpiId(settings?.upi_id) && (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-primary/40 bg-ink/75 p-3.5 sm:flex-row">
              <div className="shrink-0 rounded-xl bg-white p-1.5 shadow">
                <QrCodeSvg
                  payload={buildUpiDeepLink({
                    upiId: settings!.upi_id.trim(),
                    payeeName: settings?.gym_name || 'Fitness Club',
                    amount: amt,
                    note: `${memberName} ${membership.plan_name}`.slice(0, 80),
                    currency: 'INR',
                  })}
                  label={`Desk UPI QR for ${inr(amt)}`}
                  className="size-28"
                />
              </div>
              <div className="min-w-0 flex-1 text-center sm:text-left">
                <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold tracking-wider text-ember uppercase">
                  <QrCode className="size-3.5" />
                  Scan at Desk · {inr(amt)}
                </div>
                <div className="mt-1 truncate font-mono text-xs text-white">{settings!.upi_id.trim()}</div>
                <p className="mt-1 text-[11.5px] text-mute">
                  Member can scan with GPay, PhonePe, or Paytm right now, then click Save to issue the receipt.
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-2"
                  onClick={() => {
                    const url = buildPublicUpiPayUrl({
                      upiId: settings!.upi_id.trim(),
                      payeeName: settings?.gym_name,
                      amount: amt,
                      memberName,
                      planName: membership.plan_name,
                      dueDate: membership.due_date,
                    })
                    void navigator.clipboard
                      .writeText(url)
                      .then(() => toast.success('Copied /pay-upi link'))
                      .catch(() => toast.error('Could not copy link'))
                  }}
                >
                  <Copy className="size-3.5" />
                  Copy Pay Link
                </Button>
              </div>
            </div>
          )}
          <Field label="Note">
            <Input value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          {after > 0 && amt > 0 && (
            <div className="flex items-center justify-between rounded-xl border border-amber/25 bg-amber/[0.06] px-3.5 py-2.5 text-[13px]">
              <span className="text-amber">Balance after</span>
              <span className="num font-mono text-amber">{inr(after)}</span>
            </div>
          )}
        </div>
      )}
    </Dialog>
  )
}
