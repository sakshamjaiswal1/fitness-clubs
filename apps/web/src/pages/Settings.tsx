import Accounts from './Accounts'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Save } from 'lucide-react'
import { PageHeader } from '@/components/AppShell'
import { Button, Field, Input, Segmented, SectionTitle, Skeleton } from '@/components/ui'
import { usePlans, useSavePlan, useSaveSettings, useSettings } from '@/lib/queries'
import { inr } from '@/lib/format'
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
      <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_auto]">
        <Field label="Per month ₹">
          <Input inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d]/g, ''))} className="num font-mono" />
        </Field>
        <Field label="Status">
          <Segmented value={active ? 'on' : 'off'} onChange={(v) => setActive(v === 'on')} options={[{ value: 'on', label: 'Active' }, { value: 'off', label: 'Hidden' }]} />
        </Field>
        <Button
          variant={dirty ? 'primary' : 'outline'}
          disabled={!dirty || !price}
          loading={save.isPending}
          className="w-full sm:w-auto"
          onClick={() => save.mutateAsync({ id: plan.id, monthly_price: numericPrice, active }).then(() => toast.success(`${plan.name} saved`)).catch(()=>toast.error('Could not save plan'))}
        >
          <Save className="size-4" />
          Save
        </Button>
      </div>
    </div>
  )
}

export default function SettingsPage() {
  const { data: s, isLoading } = useSettings()
  const { data: plans } = usePlans()
  const save = useSaveSettings()
  const [form, setForm] = useState({ gym_name: '', phone: '', address: '', admission_fee: '', close_time: '', upi_id: '' })

  useEffect(() => {
    if (s)
      setForm({
        gym_name: s.gym_name,
        phone: s.phone,
        address: s.address,
        admission_fee: String(s.admission_fee),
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
      validateNonNegativeInt(admFee, 'Admission fee')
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
                <span className="text-[11.5px] text-dim">Included automatically in WhatsApp &amp; SMS fee collection messages.</span>
              </Field>
              <Field label="Auto check-out at">
                <Input type="time" value={form.close_time} onChange={set('close_time')} />
              </Field>
              <div className="flex items-end justify-end">
                <Button onClick={submit} disabled={!s} loading={save.isPending} className="w-full sm:w-auto">
                  <Save className="size-4" />
                  Save
                </Button>
              </div>
            </div>
          )}
        </section>
      </div>
    </>
  )
}
