import Accounts from './Accounts'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Download, ExternalLink, QrCode, Save } from 'lucide-react'
import { DEFAULT_SHIFT_POLICY, formatClock12, validateShiftPolicy } from '@config/attendanceShift'
import { buildPublicUpiPayUrl, buildUpiDeepLink, isValidUpiId } from '@config/upi'
import { PageHeader } from '@/components/AppShell'
import { Button, Field, Input, SectionTitle, Skeleton } from '@/components/ui'
import { ProgressButton, SquashToggle } from '@/components/interactions'
import { QrCodeSvg } from '@/components/QrCodeSvg'
import { usePlans, useSavePlan, useSaveSettings, useSettings } from '@/lib/queries'
import { inr } from '@/lib/format'
import { downloadBlob, generateUpiQrPosterPng } from '@/lib/pdfService'
import { validateNonNegativeInt, validatePhone, validateUpiId } from '@/lib/validation'
import type { Plan } from '@/lib/types'

function PlanRow({ plan }: { plan: Plan }) {
  const save = useSavePlan()
  const [price, setPrice] = useState(String(plan.monthly_price))
  const [active, setActive] = useState(plan.active)
  const numericPrice = Number(price) || 0
  const dirty = numericPrice !== plan.monthly_price || active !== plan.active

  return (
    <div className="knurl flex flex-col gap-4 rounded-2xl border border-line-soft bg-ink/60 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-display text-[20px] leading-tight font-semibold tracking-wide text-white uppercase">{plan.name}</div>
          <div className="mt-0.5 text-[12.5px] text-mute">{plan.tag}</div>
        </div>
        <div className="num rounded-lg border border-line-soft bg-coal/70 px-2.5 py-1 font-mono text-[12px] text-silver">
          3 mo {inr(numericPrice * 3)} · 6 mo {inr(numericPrice * 6)}
        </div>
      </div>
      <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
        <Field label="Per month ₹">
          <Input inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d]/g, ''))} className="num font-mono" />
        </Field>
        <div className="flex h-11 items-center justify-between gap-3 rounded-xl border border-line bg-ink/70 px-3.5">
          <span className="text-xs font-medium text-silver">{active ? 'Active' : 'Hidden'}</span>
          <SquashToggle checked={active} onChange={setActive} label={`Toggle ${plan.name} visibility`} size="sm" />
        </div>
        <ProgressButton
          size="md"
          variant={dirty ? 'primary' : 'outline'}
          doneLabel="Saved"
          disabled={!dirty || !price}
          className="w-full sm:w-auto"
          onAction={async () => {
            try {
              await save.mutateAsync({ id: plan.id, monthly_price: numericPrice, active })
              toast.success(`${plan.name} saved`)
            } catch {
              toast.error('Could not save plan')
              throw new Error('Could not save plan')
            }
          }}
        >
          <Save className="size-4" />
          Save
        </ProgressButton>
      </div>
    </div>
  )
}

export default function SettingsPage() {
  const { data: s, isLoading } = useSettings()
  const { data: plans } = usePlans()
  const save = useSaveSettings()
  const [posterBusy, setPosterBusy] = useState(false)
  const [form, setForm] = useState({
    gym_name: '',
    phone: '',
    address: '',
    admission_fee: '',
    morning_cutoff: DEFAULT_SHIFT_POLICY.morning_cutoff,
    morning_checkout: DEFAULT_SHIFT_POLICY.morning_checkout,
    close_time: DEFAULT_SHIFT_POLICY.close_time,
    upi_id: '',
  })

  useEffect(() => {
    if (s)
      setForm({
        gym_name: s.gym_name,
        phone: s.phone,
        address: s.address,
        admission_fee: String(s.admission_fee),
        morning_cutoff: (s.morning_cutoff ?? DEFAULT_SHIFT_POLICY.morning_cutoff).slice(0, 5),
        morning_checkout: (s.morning_checkout ?? DEFAULT_SHIFT_POLICY.morning_checkout).slice(0, 5),
        close_time: s.close_time.slice(0, 5),
        upi_id: s.upi_id ?? '',
      })
  }, [s])

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async () => {
    const admFee = Number(form.admission_fee.replace(/[^\d]/g, '') || 0)
    const err =
      (form.phone.trim() ? validatePhone(form.phone) : null) ??
      validateUpiId(form.upi_id) ??
      validateNonNegativeInt(admFee, 'Admission fee') ??
      validateShiftPolicy({
        morning_cutoff: form.morning_cutoff,
        morning_checkout: form.morning_checkout,
        close_time: form.close_time,
      })
    if (err) {
      toast.error(err)
      return
    }
    try {
      await save.mutateAsync({
        organization_id: s?.organization_id,
        gym_name: form.gym_name.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        admission_fee: admFee,
        morning_cutoff: form.morning_cutoff,
        morning_checkout: form.morning_checkout,
        close_time: form.close_time,
        upi_id: form.upi_id.trim(),
      })
      toast.success('Settings saved')
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  return (
    <>
      <PageHeader kicker="Gym" title="Settings" />
      <Accounts />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section className="panel min-w-0 p-4 sm:p-5">
          <SectionTitle>Plans</SectionTitle>
          <div className="mt-4 flex flex-col gap-3">
            {plans ? plans.map((p) => <PlanRow key={p.id} plan={p} />) : <Skeleton className="h-40" />}
          </div>
        </section>

        <section className="panel min-w-0 p-4 sm:p-5">
          <SectionTitle>Gym & receipts</SectionTitle>
          {isLoading ? (
            <Skeleton className="mt-4 h-64" />
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Gym name" className="sm:col-span-2">
                <Input value={form.gym_name} onChange={set('gym_name')} />
              </Field>
              <Field label="Phone">
                <Input value={form.phone} onChange={set('phone')} />
              </Field>
              <Field label="Admission fee ₹">
                <Input inputMode="numeric" value={form.admission_fee} onChange={set('admission_fee')} className="num font-mono" />
              </Field>
              <Field label="Address" className="sm:col-span-2">
                <Input value={form.address} onChange={set('address')} />
              </Field>
              <Field label="UPI ID" className="sm:col-span-2">
                <Input value={form.upi_id} onChange={set('upi_id')} placeholder="e.g. club@bank" className="font-mono" />
                <span className="text-[11.5px] text-dim">
                  Used automatically for scannable UPI QR codes, public /pay-upi checkout links, Fee PDFs, and WhatsApp reminders.
                </span>
              </Field>
              {isValidUpiId(form.upi_id) && (
                <div className="flex flex-col items-center gap-3 rounded-2xl border border-line-soft bg-ink/60 p-3.5 sm:col-span-2 sm:flex-row">
                  <div className="shrink-0 rounded-xl bg-white p-1.5 shadow">
                    <QrCodeSvg
                      payload={buildUpiDeepLink({
                        upiId: form.upi_id.trim(),
                        payeeName: form.gym_name.trim() || s?.gym_name || 'Fitness Club',
                        currency: 'INR',
                      })}
                      label={`Club desk UPI QR for ${form.upi_id.trim()}`}
                      className="size-24"
                    />
                  </div>
                  <div className="min-w-0 flex-1 text-center sm:text-left">
                    <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold tracking-wider text-ember uppercase">
                      <QrCode className="size-3.5" />
                      Club Reception UPI QR Ready
                    </div>
                    <div className="mt-0.5 truncate font-mono text-xs text-white">{form.upi_id.trim()}</div>
                    <div className="mt-2.5 flex flex-wrap justify-center gap-2 sm:justify-start">
                      <Button
                        size="sm"
                        variant="outline"
                        loading={posterBusy}
                        onClick={async () => {
                          setPosterBusy(true)
                          try {
                            const { blob, filename } = await generateUpiQrPosterPng({
                              gymName: form.gym_name.trim() || s?.gym_name,
                              gymPhone: form.phone.trim() || s?.phone,
                              upiId: form.upi_id.trim(),
                            })
                            downloadBlob(blob, filename)
                            toast.success('Desk UPI QR poster PNG downloaded')
                          } catch (e) {
                            toast.error((e as Error).message)
                          } finally {
                            setPosterBusy(false)
                          }
                        }}
                      >
                        <Download className="size-3.5" />
                        Download Desk QR PNG
                      </Button>
                      <a
                        href={buildPublicUpiPayUrl({
                          upiId: form.upi_id.trim(),
                          payeeName: form.gym_name.trim() || s?.gym_name,
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-line bg-steel/60 px-3 text-[13px] font-medium text-silver transition-colors hover:border-hover-line hover:bg-iron hover:text-white"
                      >
                        <ExternalLink className="size-3.5" />
                        Open /pay-upi
                      </a>
                    </div>
                  </div>
                </div>
              )}
              <div className="rounded-2xl border border-line-soft bg-ink/60 p-3.5 sm:col-span-2">
                <div className="label-caps mb-3">Shift auto check-out (IST)</div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Field label="Morning cutoff">
                    <Input type="time" value={form.morning_cutoff} onChange={set('morning_cutoff')} />
                  </Field>
                  <Field label="Morning auto out">
                    <Input type="time" value={form.morning_checkout} onChange={set('morning_checkout')} />
                  </Field>
                  <Field label="Evening auto out">
                    <Input type="time" value={form.close_time} onChange={set('close_time')} />
                  </Field>
                </div>
                <p className="mt-2.5 font-mono text-[11.5px] text-dim">
                  Check-ins before {formatClock12(form.morning_cutoff)} auto check out at {formatClock12(form.morning_checkout)}; check-ins at or after {formatClock12(form.morning_cutoff)} auto check out at {formatClock12(form.close_time)}.
                </p>
              </div>
              <div className="flex items-end justify-end sm:col-span-2">
                <ProgressButton
                  size="md"
                  variant="primary"
                  doneLabel="Saved"
                  disabled={!s}
                  className="w-full sm:w-auto"
                  onAction={submit}
                >
                  <Save className="size-4" />
                  Save
                </ProgressButton>
              </div>
            </div>
          )}
        </section>
      </div>
    </>
  )
}
