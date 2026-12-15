import { useState } from 'react'
import { Dumbbell, Pencil, Plus, Salad, Trash2, Users } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@clubs/auth/src/access'
import { PageHeader } from '@/components/AppShell'
import { Button, Dialog, Empty, Field, Input, NativeSelect, Skeleton, Stamp, Textarea } from '@/components/ui'
import {
  useDeleteProgramTemplate,
  useDeleteTrainer,
  useProgramTemplates,
  useSaveProgramTemplate,
  useSaveTrainer,
  useTrainers,
} from '@/lib/queries'
import { validatePersonName, validateSafeText } from '@/lib/validation'
import type { FitnessGoal } from '@config/fitnessMath'
import type { ProgramBlock, ProgramKind, ProgramLevel, ProgramTemplate, Trainer } from '@/lib/types'
import { cn } from '@/lib/utils'

function parseBlocks(raw: string): ProgramBlock[] {
  return raw
    .split(/\n\s*\n/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) => {
      const lines = chunk.split('\n').map((l) => l.trim()).filter(Boolean)
      const label = lines[0] ?? 'Day 1'
      const items = lines.slice(1).map((l) => l.replace(/^[•\-*]\s*/, ''))
      return { label, items: items.length ? items : ['Follow coach instructions'] }
    })
}

function serializeBlocks(blocks: ProgramBlock[]): string {
  return blocks.map((b) => `${b.label}\n${b.items.map((i) => `- ${i}`).join('\n')}`).join('\n\n')
}

export default function Programs() {
  const { owner } = useAuth()
  const templates = useProgramTemplates()
  const trainers = useTrainers()
  const saveTpl = useSaveProgramTemplate()
  const delTpl = useDeleteProgramTemplate()
  const saveTrainer = useSaveTrainer()
  const delTrainer = useDeleteTrainer()

  const [tab, setTab] = useState<'workout' | 'diet' | 'trainers'>('workout')
  const [tplOpen, setTplOpen] = useState(false)
  const [editTpl, setEditTpl] = useState<ProgramTemplate | null>(null)
  const [tplForm, setTplForm] = useState({
    kind: 'workout' as ProgramKind,
    title: '',
    goal: 'fat_loss' as FitnessGoal,
    level: 'beginner' as ProgramLevel,
    summary: '',
    blocksText: 'Day 1 · Full Body\n- Squats 3x10\n- Push-ups 3x12\n- Lat Pulldown 3x12',
  })

  const [trOpen, setTrOpen] = useState(false)
  const [editTr, setEditTr] = useState<Trainer | null>(null)
  const [trForm, setTrForm] = useState({ full_name: '', phone: '', specialty: 'Strength & Conditioning', active: true })

  const filteredTemplates = (templates.data ?? []).filter((t) => t.kind === tab)

  const openNewTemplate = () => {
    setEditTpl(null)
    setTplForm({
      kind: tab === 'diet' ? 'diet' : 'workout',
      title: '',
      goal: 'fat_loss',
      level: 'beginner',
      summary: '',
      blocksText:
        tab === 'diet'
          ? 'Breakfast (8:30 AM)\n- 150g paneer bhurji + 1 roti\n\nLunch (1:30 PM)\n- Dal + 150g rice + salad'
          : 'Day 1 · Upper Push\n- Bench Press 4x8\n- Overhead Press 3x10\n\nDay 2 · Lower Body\n- Back Squat 4x8\n- Romanian Deadlift 3x10',
    })
    setTplOpen(true)
  }

  const openEditTemplate = (t: ProgramTemplate) => {
    setEditTpl(t)
    setTplForm({
      kind: t.kind,
      title: t.title,
      goal: t.goal,
      level: t.level,
      summary: t.summary,
      blocksText: serializeBlocks(t.schedule ?? []),
    })
    setTplOpen(true)
  }

  const submitTemplate = async () => {
    const title = tplForm.title.trim()
    if (title.length < 2 || title.length > 100) {
      toast.error('Template title must be 2–100 characters')
      return
    }
    const err = validateSafeText(tplForm.summary, 300, 'Summary')
    if (err) {
      toast.error(err)
      return
    }
    const schedule = parseBlocks(tplForm.blocksText)
    if (schedule.length === 0) {
      toast.error('Add at least one day or meal block')
      return
    }
    try {
      await saveTpl.mutateAsync({
        id: editTpl?.id,
        values: {
          kind: tplForm.kind,
          title,
          goal: tplForm.goal,
          level: tplForm.level,
          summary: tplForm.summary.trim(),
          schedule,
          active: true,
        },
      })
      toast.success(editTpl ? 'Template updated' : 'Template created')
      setTplOpen(false)
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  const submitTrainer = async () => {
    const err = validatePersonName(trForm.full_name)
    if (err) {
      toast.error(err)
      return
    }
    try {
      await saveTrainer.mutateAsync({
        id: editTr?.id,
        values: {
          full_name: trForm.full_name.trim(),
          phone: trForm.phone.replace(/\D/g, '').slice(-10),
          specialty: trForm.specialty.trim() || 'Strength & Conditioning',
          active: trForm.active,
        },
      })
      toast.success(editTr ? 'Trainer updated' : 'Trainer added')
      setTrOpen(false)
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  return (
    <>
      <PageHeader
        kicker="Coaching Library"
        title="Programs & Trainers"
        actions={
          tab === 'trainers' ? (
            owner ? (
              <Button
                onClick={() => {
                  setEditTr(null)
                  setTrForm({ full_name: '', phone: '', specialty: 'Strength & Conditioning', active: true })
                  setTrOpen(true)
                }}
              >
                <Plus className="size-4" />
                Add Trainer
              </Button>
            ) : null
          ) : (
            <Button onClick={openNewTemplate}>
              <Plus className="size-4" />
              New {tab === 'diet' ? 'Diet' : 'Workout'} Template
            </Button>
          )
        }
      />

      <div className="flex w-full gap-1 overflow-x-auto rounded-xl border border-line-soft bg-coal p-1 sm:inline-flex sm:w-auto">
        {(
          [
            ['workout', 'Workouts', Dumbbell],
            ['diet', 'Diet Charts', Salad],
            ['trainers', 'Trainers', Users],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={cn(
              'flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-[9px] px-3.5 text-[13px] font-medium whitespace-nowrap transition-colors',
              tab === id
                ? 'bg-iron text-white shadow-[0_0_0_1px_color-mix(in_srgb,var(--color-primary)_50%,transparent)]'
                : 'text-mute hover:text-silver',
            )}
          >
            <Icon className="size-3.5" />
            {label}
          </button>
        ))}
      </div>

      {tab === 'trainers' ? (
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {trainers.isLoading ? (
            <Skeleton className="h-32" />
          ) : (trainers.data ?? []).length === 0 ? (
            <div className="panel md:col-span-2 xl:col-span-3">
              <Empty icon={<Users className="size-5" />} label="No trainers added yet" />
            </div>
          ) : (
            (trainers.data ?? []).map((t) => (
              <div key={t.id} className="panel flex items-start justify-between gap-3 p-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="truncate text-[16px] font-semibold text-white">{t.full_name}</h3>
                    <Stamp status={t.active ? 'active' : 'archived'}>{t.active ? 'Active' : 'Off'}</Stamp>
                  </div>
                  <div className="mt-1 text-xs text-ember">{t.specialty}</div>
                  {t.phone && <div className="mt-1 font-mono text-xs text-mute">{t.phone}</div>}
                </div>
                {owner && (
                  <div className="flex gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Edit trainer"
                      onClick={() => {
                        setEditTr(t)
                        setTrForm({ full_name: t.full_name, phone: t.phone, specialty: t.specialty, active: t.active })
                        setTrOpen(true)
                      }}
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Delete trainer"
                      className="text-dim hover:text-ember"
                      onClick={() => delTrainer.mutateAsync(t.id).then(() => toast.success('Trainer removed'))}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
          {templates.isLoading ? (
            <Skeleton className="h-52" />
          ) : filteredTemplates.length === 0 ? (
            <div className="panel xl:col-span-2">
              <Empty icon={<Dumbbell className="size-5" />} label="No templates yet" />
            </div>
          ) : (
            filteredTemplates.map((t) => (
              <section key={t.id} className="panel flex flex-col gap-3 p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap gap-2">
                      <Stamp status="active">{t.goal.replace('_', ' ')}</Stamp>
                      <span className="rounded-md bg-ink px-2 py-0.5 font-mono text-[11px] text-mute uppercase">
                        {t.level}
                      </span>
                    </div>
                    <h3 className="mt-2 font-display text-xl font-semibold tracking-wide text-white uppercase">
                      {t.title}
                    </h3>
                    {t.summary && <p className="mt-1 text-xs text-mute">{t.summary}</p>}
                  </div>
                  <div className="flex gap-1">
                    <Button size="icon" variant="ghost" aria-label="Edit template" onClick={() => openEditTemplate(t)}>
                      <Pencil className="size-4" />
                    </Button>
                    {owner && (
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Delete template"
                        className="text-dim hover:text-ember"
                        onClick={() => delTpl.mutateAsync(t.id).then(() => toast.success('Template deleted'))}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    )}
                  </div>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {(t.schedule ?? []).map((b, idx) => (
                    <div key={idx} className="rounded-xl border border-line-soft bg-ink/60 p-3">
                      <div className="text-xs font-semibold tracking-wider text-ember uppercase">{b.label}</div>
                      <ul className="mt-1.5 flex flex-col gap-1 text-xs text-silver">
                        {b.items.map((item, i) => (
                          <li key={i}>• {item}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </section>
            ))
          )}
        </div>
      )}

      <Dialog
        open={tplOpen}
        onOpenChange={setTplOpen}
        kicker={editTpl ? 'Edit Template' : 'New Template'}
        title={editTpl ? editTpl.title : 'Program Builder'}
        width="max-w-xl"
        footer={
          <>
            <Button variant="ghost" onClick={() => setTplOpen(false)}>Cancel</Button>
            <Button onClick={submitTemplate} loading={saveTpl.isPending}>Save Template</Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Title *" className="sm:col-span-2">
            <Input value={tplForm.title} onChange={(e) => setTplForm((f) => ({ ...f, title: e.target.value }))} placeholder="e.g. Beginner 4-Day Fat Loss Split" />
          </Field>
          <Field label="Type">
            <NativeSelect value={tplForm.kind} onChange={(e) => setTplForm((f) => ({ ...f, kind: e.target.value as ProgramKind }))}>
              <option value="workout">Workout Plan</option>
              <option value="diet">Diet Chart</option>
            </NativeSelect>
          </Field>
          <Field label="Goal">
            <NativeSelect value={tplForm.goal} onChange={(e) => setTplForm((f) => ({ ...f, goal: e.target.value as FitnessGoal }))}>
              <option value="fat_loss">Fat Loss</option>
              <option value="muscle_gain">Muscle Gain</option>
              <option value="strength">Strength</option>
              <option value="mobility">Mobility</option>
              <option value="general">General Fitness</option>
            </NativeSelect>
          </Field>
          <Field label="Summary" className="sm:col-span-2">
            <Input value={tplForm.summary} onChange={(e) => setTplForm((f) => ({ ...f, summary: e.target.value }))} placeholder="Short note about calories, split, or tempo" />
          </Field>
          <Field label="Days / Meals (blank line separates blocks)" className="sm:col-span-2">
            <Textarea
              rows={8}
              value={tplForm.blocksText}
              onChange={(e) => setTplForm((f) => ({ ...f, blocksText: e.target.value }))}
              className="font-mono text-xs"
            />
          </Field>
        </div>
      </Dialog>

      <Dialog
        open={trOpen}
        onOpenChange={setTrOpen}
        kicker={editTr ? 'Edit Trainer' : 'New Trainer'}
        title={editTr ? editTr.full_name : 'Add Trainer'}
        width="max-w-md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setTrOpen(false)}>Cancel</Button>
            <Button onClick={submitTrainer} loading={saveTrainer.isPending}>Save Trainer</Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <Field label="Trainer Name *">
            <Input value={trForm.full_name} onChange={(e) => setTrForm((f) => ({ ...f, full_name: e.target.value }))} />
          </Field>
          <Field label="Phone">
            <Input inputMode="numeric" value={trForm.phone} onChange={(e) => setTrForm((f) => ({ ...f, phone: e.target.value }))} />
          </Field>
          <Field label="Specialty">
            <Input value={trForm.specialty} onChange={(e) => setTrForm((f) => ({ ...f, specialty: e.target.value }))} placeholder="Fat Loss, Powerlifting, Mobility..." />
          </Field>
        </div>
      </Dialog>
    </>
  )
}
