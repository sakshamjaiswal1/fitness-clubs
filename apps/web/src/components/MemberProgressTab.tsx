import { useMemo, useState } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Activity, Plus, Scale, Trash2, Trophy } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@clubs/auth/src/context'
import { Button, Dialog, Empty, Field, Input, SectionTitle, Skeleton } from '@/components/ui'
import { MessageButtons } from '@/components/MessageButtons'
import { fmtDate, todayISO } from '@/lib/format'
import { progressReportText } from '@/lib/messaging'
import { useDeleteMetric, useMemberMetrics, useSaveMetric } from '@/lib/queries'
import { validateOptionalRange, validateSafeText } from '@/lib/validation'
import type { MemberOverview } from '@/lib/types'

const toOptNum = (s: string): number | null => {
  const n = parseFloat(s)
  return Number.isFinite(n) ? n : null
}

export function MemberProgressTab({ member, gymName }: { member: MemberOverview; gymName?: string }) {
  const { owner } = useAuth()
  const metrics = useMemberMetrics(member.id)
  const save = useSaveMetric()
  const del = useDeleteMetric()

  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({
    recorded_on: todayISO(),
    weight_kg: '',
    height_cm: '',
    body_fat_pct: '',
    chest_cm: '',
    waist_cm: '',
    arms_cm: '',
    thighs_cm: '',
    bench_kg: '',
    squat_kg: '',
    deadlift_kg: '',
    notes: '',
  })

  const list = useMemo(() => metrics.data ?? [], [metrics.data])
  const latest = list[0] ?? null
  const oldest = list.length > 1 ? list[list.length - 1] : null

  const weightDelta =
    latest?.weight_kg != null && oldest?.weight_kg != null
      ? Number((latest.weight_kg - oldest.weight_kg).toFixed(1))
      : null

  const latestBmi =
    latest?.weight_kg && latest?.height_cm
      ? Number((latest.weight_kg / Math.pow(latest.height_cm / 100, 2)).toFixed(1))
      : null

  const chartData = useMemo(
    () =>
      list
        .slice()
        .reverse()
        .map((r) => ({
          date: fmtDate(r.recorded_on, 'd MMM'),
          weight: r.weight_kg,
          waist: r.waist_cm,
          squat: r.squat_kg,
          bench: r.bench_kg,
        })),
    [list],
  )

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async () => {
    const w = toOptNum(form.weight_kg)
    const h = toOptNum(form.height_cm)
    const bf = toOptNum(form.body_fat_pct)
    const waist = toOptNum(form.waist_cm)
    const chest = toOptNum(form.chest_cm)
    const arms = toOptNum(form.arms_cm)
    const thighs = toOptNum(form.thighs_cm)
    const bench = toOptNum(form.bench_kg)
    const squat = toOptNum(form.squat_kg)
    const deadlift = toOptNum(form.deadlift_kg)

    if (![w, h, bf, waist, chest, arms, thighs, bench, squat, deadlift].some((x) => x !== null)) {
      toast.error('Enter at least one measurement or PR')
      return
    }
    const err =
      validateOptionalRange(w, 25, 250, 'Weight (kg)') ??
      validateOptionalRange(h, 90, 240, 'Height (cm)') ??
      validateOptionalRange(bf, 3, 65, 'Body fat %') ??
      validateOptionalRange(waist, 40, 200, 'Waist (cm)') ??
      validateOptionalRange(chest, 40, 200, 'Chest (cm)') ??
      validateOptionalRange(arms, 15, 80, 'Arms (cm)') ??
      validateOptionalRange(thighs, 25, 120, 'Thighs (cm)') ??
      validateOptionalRange(bench, 0, 400, 'Bench PR (kg)') ??
      validateOptionalRange(squat, 0, 500, 'Squat PR (kg)') ??
      validateOptionalRange(deadlift, 0, 500, 'Deadlift PR (kg)') ??
      validateSafeText(form.notes, 400, 'Notes')

    if (err) {
      toast.error(err)
      return
    }

    try {
      await save.mutateAsync({
        member_id: member.id,
        recorded_on: form.recorded_on || todayISO(),
        weight_kg: w,
        height_cm: h,
        body_fat_pct: bf,
        chest_cm: chest,
        waist_cm: waist,
        arms_cm: arms,
        thighs_cm: thighs,
        bench_kg: bench,
        squat_kg: squat,
        deadlift_kg: deadlift,
        notes: form.notes.trim() || null,
      })
      toast.success('Progress check-in logged')
      setOpen(false)
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="panel p-3.5">
            <div className="label-caps">Weight</div>
            <div className="num mt-1 font-mono text-2xl text-white">
              {latest?.weight_kg != null ? `${latest.weight_kg} kg` : '—'}
            </div>
            {weightDelta !== null && (
              <div className={`mt-0.5 font-mono text-xs ${weightDelta <= 0 ? 'text-lime' : 'text-amber'}`}>
                {weightDelta > 0 ? `+${weightDelta}` : weightDelta} kg total
              </div>
            )}
          </div>
          <div className="panel p-3.5">
            <div className="label-caps">BMI / Fat %</div>
            <div className="num mt-1 font-mono text-2xl text-white">
              {latestBmi ?? '—'}
              {latest?.body_fat_pct != null ? <span className="text-sm text-mute"> · {latest.body_fat_pct}%</span> : null}
            </div>
            <div className="mt-0.5 text-xs text-mute">
              {latest?.waist_cm != null ? `Waist ${latest.waist_cm} cm` : 'Log height & waist'}
            </div>
          </div>
          <div className="panel p-3.5">
            <div className="label-caps">Bench / Squat</div>
            <div className="num mt-1 font-mono text-xl text-ember">
              {latest?.bench_kg != null ? `${latest.bench_kg}` : '—'} / {latest?.squat_kg != null ? `${latest.squat_kg}` : '—'} kg
            </div>
            <div className="mt-0.5 text-xs text-mute">Latest PR</div>
          </div>
          <div className="panel p-3.5">
            <div className="label-caps">Deadlift PR</div>
            <div className="num mt-1 font-mono text-2xl text-lime">
              {latest?.deadlift_kg != null ? `${latest.deadlift_kg} kg` : '—'}
            </div>
            <div className="mt-0.5 text-xs text-mute">{list.length} check-ins logged</div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        {latest ? (
          <MessageButtons
            variant="labeled"
            showLangToggle
            phone={member.phone}
            context="progress summary"
            getText={(lang) =>
              progressReportText({
                memberName: member.full_name,
                weightKg: latest.weight_kg,
                weightDelta,
                waistCm: latest.waist_cm,
                benchKg: latest.bench_kg,
                squatKg: latest.squat_kg,
                deadliftKg: latest.deadlift_kg,
                gymName,
                lang,
              })
            }
          />
        ) : (
          <span className="text-sm text-mute">Log measurements to track body transformation &amp; share WhatsApp milestones.</span>
        )}
        <Button
          onClick={() => {
            setForm({
              recorded_on: todayISO(),
              weight_kg: latest?.weight_kg != null ? String(latest.weight_kg) : '',
              height_cm: latest?.height_cm != null ? String(latest.height_cm) : '',
              body_fat_pct: '',
              chest_cm: '',
              waist_cm: '',
              arms_cm: '',
              thighs_cm: '',
              bench_kg: latest?.bench_kg != null ? String(latest.bench_kg) : '',
              squat_kg: latest?.squat_kg != null ? String(latest.squat_kg) : '',
              deadlift_kg: latest?.deadlift_kg != null ? String(latest.deadlift_kg) : '',
              notes: '',
            })
            setOpen(true)
          }}
        >
          <Plus className="size-4" />
          Log Check-In
        </Button>
      </div>

      {chartData.length >= 2 && (
        <section className="panel p-4 sm:p-5">
          <SectionTitle>Transformation Curve</SectionTitle>
          <div className="mt-4 h-[230px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid stroke="var(--color-line-soft)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" stroke="var(--color-mute)" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="var(--color-mute)" fontSize={12} tickLine={false} axisLine={false} width={40} />
                <Tooltip
                  contentStyle={{
                    background: 'var(--color-steel)',
                    border: '1px solid var(--color-line)',
                    borderRadius: 12,
                    color: 'var(--color-white)',
                  }}
                />
                <Line type="monotone" dataKey="weight" name="Weight (kg)" stroke="var(--color-primary)" strokeWidth={2.5} dot={{ r: 4 }} connectNulls />
                <Line type="monotone" dataKey="waist" name="Waist (cm)" stroke="var(--color-amber)" strokeWidth={2} dot={{ r: 3 }} connectNulls />
                <Line type="monotone" dataKey="squat" name="Squat PR (kg)" stroke="var(--color-lime)" strokeWidth={2} dot={{ r: 3 }} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      <section className="panel p-4 sm:p-5">
        <SectionTitle action={<span className="font-mono text-xs text-mute">{list.length} entries</span>}>
          Measurement &amp; PR History
        </SectionTitle>
        <div className="mt-3 flex flex-col gap-2">
          {metrics.isLoading ? (
            <Skeleton className="h-32" />
          ) : list.length === 0 ? (
            <Empty icon={<Scale className="size-5" />} label="No body measurements logged yet" />
          ) : (
            list.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line-soft bg-ink/50 p-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-sm font-medium text-white">
                    <Activity className="size-3.5 text-primary" />
                    {fmtDate(r.recorded_on)}
                    {r.notes ? <span className="truncate text-xs font-normal text-mute">· {r.notes}</span> : null}
                  </div>
                  <div className="num mt-1.5 flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs text-silver">
                    {r.weight_kg != null && <span>Wt {r.weight_kg}kg</span>}
                    {r.body_fat_pct != null && <span>BF {r.body_fat_pct}%</span>}
                    {r.waist_cm != null && <span>Waist {r.waist_cm}cm</span>}
                    {r.chest_cm != null && <span>Chest {r.chest_cm}cm</span>}
                    {r.arms_cm != null && <span>Arms {r.arms_cm}cm</span>}
                    {(r.bench_kg != null || r.squat_kg != null || r.deadlift_kg != null) && (
                      <span className="inline-flex items-center gap-1 text-lime">
                        <Trophy className="size-3" />
                        {[
                          r.bench_kg != null ? `B ${r.bench_kg}` : null,
                          r.squat_kg != null ? `S ${r.squat_kg}` : null,
                          r.deadlift_kg != null ? `D ${r.deadlift_kg}` : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}{' '}
                        kg
                      </span>
                    )}
                  </div>
                </div>
                {owner && (
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Delete check-in"
                    className="text-dim hover:text-ember"
                    onClick={() => del.mutateAsync(r.id).then(() => toast.success('Entry deleted'))}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                )}
              </div>
            ))
          )}
        </div>
      </section>

      <Dialog
        open={open}
        onOpenChange={setOpen}
        kicker="Body & Strength Check-In"
        title={member.full_name}
        width="max-w-lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={submit} loading={save.isPending}>Save check-in</Button>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Field label="Date" className="col-span-2 sm:col-span-3">
            <Input type="date" max={todayISO()} value={form.recorded_on} onChange={set('recorded_on')} />
          </Field>
          <Field label="Weight (kg)">
            <Input type="number" step="0.1" value={form.weight_kg} onChange={set('weight_kg')} placeholder="74.5" />
          </Field>
          <Field label="Height (cm)">
            <Input type="number" step="0.5" value={form.height_cm} onChange={set('height_cm')} placeholder="175" />
          </Field>
          <Field label="Body Fat %">
            <Input type="number" step="0.1" value={form.body_fat_pct} onChange={set('body_fat_pct')} placeholder="18.5" />
          </Field>
          <Field label="Waist (cm)">
            <Input type="number" step="0.5" value={form.waist_cm} onChange={set('waist_cm')} placeholder="84" />
          </Field>
          <Field label="Chest (cm)">
            <Input type="number" step="0.5" value={form.chest_cm} onChange={set('chest_cm')} placeholder="100" />
          </Field>
          <Field label="Arms (cm)">
            <Input type="number" step="0.5" value={form.arms_cm} onChange={set('arms_cm')} placeholder="36" />
          </Field>
          <Field label="Bench PR (kg)">
            <Input type="number" step="2.5" value={form.bench_kg} onChange={set('bench_kg')} placeholder="70" />
          </Field>
          <Field label="Squat PR (kg)">
            <Input type="number" step="2.5" value={form.squat_kg} onChange={set('squat_kg')} placeholder="100" />
          </Field>
          <Field label="Deadlift PR (kg)">
            <Input type="number" step="2.5" value={form.deadlift_kg} onChange={set('deadlift_kg')} placeholder="120" />
          </Field>
          <Field label="Coach Notes" className="col-span-2 sm:col-span-3">
            <Input value={form.notes} onChange={set('notes')} placeholder="Great posture, steady weekly cut..." />
          </Field>
        </div>
      </Dialog>
    </div>
  )
}
