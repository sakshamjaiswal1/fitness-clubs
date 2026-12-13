import client from '#client'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Loader2, Printer } from 'lucide-react'
import { Button } from '@/components/ui'
import { useReceipt, useSettings } from '@/lib/queries'
import { durationLabel, fmtDate, fmtDateTime, inr, memberCode } from '@/lib/format'

function Line({ label, value, bold, muted }: { label: string; value: string; bold?: boolean; muted?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 py-1.5 ${bold ? 'text-[15px] font-semibold text-receipt-ink' : 'text-[13px]'} ${muted ? 'text-receipt-note' : 'text-line'}`}>
      <span>{label}</span>
      <span className="num">{value}</span>
    </div>
  )
}

export default function Receipt() {
  const { no } = useParams()
  const navigate = useNavigate()
  const { data: r, isLoading, error } = useReceipt(Number(no))
  const { data: s } = useSettings()

  if (isLoading)
    return (
      <div className="grid h-full place-items-center">
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    )
  if (error || !r) return <div className="grid h-full place-items-center text-mute">Receipt not found</div>

  const ms = r.memberships
  const balanceAfter = Math.max(ms.total - r.priorPaid - r.amount, 0)
  const settled = balanceAfter === 0

  return (
    <div className="min-h-full overflow-y-auto bg-ink px-3 py-4 print:bg-white print:p-0 sm:py-8">
      <div className="no-print mx-auto mb-4 flex max-w-[148mm] items-center justify-between gap-2">
        <Button variant="ghost" onClick={() => (window.history.length > 1 ? navigate(-1) : window.close())}>
          <ArrowLeft className="size-4" />
          Back
        </Button>
        <Button onClick={() => window.print()}>
          <Printer className="size-4" />
          Print
        </Button>
      </div>

      <article
        className="relative mx-auto w-full max-w-[148mm] overflow-hidden rounded-xl bg-white text-receipt-ink shadow-[0_30px_80px_-20px_color-mix(in_srgb,var(--color-black)_80%,transparent)] print:max-w-none print:rounded-none print:shadow-none"
        style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}
      >
        <header className="relative flex items-center justify-between gap-4 overflow-hidden bg-ink px-6 py-5 text-white">
          <div className="knurl pointer-events-none absolute inset-0 opacity-60" />
          <div className="relative flex min-w-0 items-center gap-3">
            <img src={`/${client.logo}`} alt="" className="h-10 w-auto shrink-0" />
            <div className="min-w-0">
              <div className="truncate font-display text-[20px] leading-none font-bold tracking-wide uppercase">{s?.gym_name ?? client.name}</div>
              <div className="mt-1.5 truncate text-[10.5px] text-silver">{s?.address}</div>
              <div className="truncate text-[10.5px] text-silver">{s?.phone}</div>
            </div>
          </div>
          <div className="relative shrink-0 text-right">
            <div className="font-display text-[11px] tracking-[0.3em] text-accent-high uppercase">Receipt</div>
            <div className="num text-[20px] leading-tight">{client.prefix}-{r.receipt_no}</div>
          </div>
          <div className="absolute inset-x-0 bottom-0 h-[3px] bg-gradient-to-r from-primary-deep via-accent-line to-primary-deep" />
        </header>

        <div className="px-6 py-5">
          <div className="grid grid-cols-2 gap-4 text-[12.5px]">
            <div className="min-w-0">
              <div className="font-display text-[10px] tracking-[0.2em] text-receipt-label uppercase">Received from</div>
              <div className="mt-1 truncate text-[16px] font-semibold text-receipt-ink">{r.members.full_name}</div>
              <div className="truncate text-[11.5px] text-receipt-muted">
                {memberCode(r.members.member_no)} · {r.members.phone}
              </div>
            </div>
            <div className="min-w-0 text-right">
              <div className="font-display text-[10px] tracking-[0.2em] text-receipt-label uppercase">Date</div>
              <div className="mt-1 text-[14px] font-medium text-receipt-ink">{fmtDate(r.paid_on)}</div>
              <div className="text-[11.5px] text-receipt-muted uppercase">{r.method}</div>
            </div>
          </div>

          <div className="mt-5 rounded-lg border border-receipt-border p-4">
            <div className="flex items-baseline justify-between gap-3">
              <div className="min-w-0">
                <div className="truncate text-[14px] font-semibold text-receipt-ink">
                  {ms.plan_name} · {durationLabel(ms.months)}
                </div>
                <div className="text-[12px] text-receipt-note">
                  {fmtDate(ms.start_date)} to {fmtDate(ms.end_date)}
                </div>
              </div>
            </div>
            <div className="mt-3 border-t border-dashed border-receipt-line pt-2">
              <Line label={`${inr(ms.monthly_price)} × ${ms.months}`} value={inr(ms.base_amount)} />
              {ms.discount > 0 && <Line label="Discount" value={`− ${inr(ms.discount)}`} />}
              {ms.admission_fee > 0 && <Line label="Admission fee" value={inr(ms.admission_fee)} />}
              <Line label="Total" value={inr(ms.total)} bold />
              {r.priorPaid > 0 && <Line label="Paid earlier" value={`− ${inr(r.priorPaid)}`} muted />}
            </div>
          </div>

          <div className="mt-4 flex items-stretch justify-between gap-4 rounded-lg bg-receipt-paper px-4 py-3.5">
            <div>
              <div className="font-display text-[10px] tracking-[0.2em] text-receipt-label uppercase">Amount received</div>
              <div className="num mt-0.5 font-display text-[30px] leading-none font-bold text-receipt-ink">{inr(r.amount)}</div>
            </div>
            <div className="text-right">
              <div className="font-display text-[10px] tracking-[0.2em] text-receipt-label uppercase">Balance</div>
              <div className={`num mt-1 text-[18px] font-semibold ${settled ? 'text-receipt-paid' : 'text-receipt-due'}`}>{inr(balanceAfter)}</div>
            </div>
          </div>

          {r.note && <div className="mt-3 text-[12px] text-receipt-muted">Note: {r.note}</div>}

          <div className="mt-8 flex items-end justify-between gap-6">
            <div
              className={`rotate-[-6deg] rounded-md border-[2.5px] px-3 py-1 font-display text-[15px] font-bold tracking-[0.2em] uppercase ${
                settled ? 'border-receipt-paid text-receipt-paid' : 'border-receipt-due text-receipt-due'
              }`}
            >
              {settled ? 'Paid in full' : 'Part paid'}
            </div>
            <div className="w-40 text-center">
              <div className="h-8" />
              <div className="border-t border-mute pt-1 text-[10.5px] text-receipt-note">Authorised signatory</div>
            </div>
          </div>
        </div>

        <footer className="border-t border-copy px-6 py-2.5 text-[10px] text-mute">Issued {fmtDateTime(r.created_at)}</footer>
      </article>
    </div>
  )
}
