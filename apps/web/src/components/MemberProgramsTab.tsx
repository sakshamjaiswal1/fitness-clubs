import { useState } from 'react'
import { Dumbbell, Plus, Salad, Trash2, UserCheck } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@clubs/auth/src/access'
import { Button, Dialog, Empty, Field, Input, NativeSelect, SectionTitle, Skeleton, Stamp } from '@/components/ui'
import { MessageButtons } from '@/components/MessageButtons'
import { fmtDate } from '@/lib/format'
import { programShareText } from '@/lib/messaging'
import {
  useAssignMemberProgram,
  useDeleteMemberProgram,
  useMemberPrograms,
  useProgramTemplates,
  useTrainers,
} from '@/lib/queries'
import type { MemberOverview } from '@/lib/types'

export function MemberProgramsTab({ member, gymName }: { member: MemberOverview; gymName?: string }) {
  const { owner } = useAuth()
  const assigned = useMemberPrograms(member.id)
  const templates = useProgramTemplates()
  const trainers = useTrainers()
  const assign = useAssignMemberProgram()
  const remove = useDeleteMemberProgram()

  const [open, setOpen] = useState(false)
  const [templateId, setTemplateId] = useState('')
  const [trainerId, setTrainerId] = useState('')
  const [notes, setNotes] = useState('')

  const activeTemplates = (templates.data ?? []).filter((t) => t.active)
  const activeTrainers = (trainers.data ?? []).filter((t) => t.active)
  const selectedTemplate = activeTemplates.find((t) => t.id === templateId) ?? activeTemplates[0] ?? null

  const handleAssign = async () => {
    if (!selectedTemplate) {
      toast.error('Create a program template in Programs first')
      return
    }
    try {
      await assign.mutateAsync({
        member_id: member.id,
        template_id: selectedTemplate.id,
        trainer_id: trainerId || null,
        kind: selectedTemplate.kind,
        title: selectedTemplate.title,
        schedule: selectedTemplate.schedule,
        notes: notes.trim() || null,
      })
      toast.success(`Assigned "${selectedTemplate.title}" to ${member.full_name}`)
      setOpen(false)
      setNotes('')
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-mute">
          Assign club workout splits &amp; diet charts and share formatted EN / Hindi plans straight to WhatsApp.
        </p>
        <Button
          onClick={() => {
            setTemplateId(activeTemplates[0]?.id ?? '')
            setTrainerId(activeTrainers[0]?.id ?? '')
            setOpen(true)
          }}
        >
          <Plus className="size-4" />
          Assign Workout / Diet
        </Button>
      </div>

      {assigned.isLoading ? (
        <Skeleton className="h-44" />
      ) : (assigned.data ?? []).length === 0 ? (
        <section className="panel p-6">
          <Empty icon={<Dumbbell className="size-5" />} label="No workout or diet plans assigned yet" />
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {(assigned.data ?? []).map((p) => (
            <section key={p.id} className="panel flex flex-col gap-3 p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Stamp status={p.kind === 'workout' ? 'active' : 'upcoming'}>
                      {p.kind === 'workout' ? <Dumbbell className="size-3" /> : <Salad className="size-3" />}
                      {p.kind}
                    </Stamp>
                    <span className="text-xs text-dim">Assigned {fmtDate(p.assigned_on)}</span>
                  </div>
                  <h3 className="mt-1.5 font-display text-xl font-semibold tracking-wide text-white uppercase">
                    {p.title}
                  </h3>
                  {p.trainers && (
                    <div className="mt-1 inline-flex items-center gap-1.5 text-xs text-silver">
                      <UserCheck className="size-3.5 text-primary" />
                      Coach {p.trainers.full_name}
                    </div>
                  )}
                </div>
                {owner && (
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Remove plan"
                    className="text-dim hover:text-ember"
                    onClick={() => remove.mutateAsync(p.id).then(() => toast.success('Plan removed'))}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                )}
              </div>

              {p.notes && <p className="text-xs text-mute">{p.notes}</p>}

              <div className="grid gap-2">
                {(p.schedule ?? []).map((block, idx) => (
                  <div key={idx} className="rounded-xl border border-line-soft bg-ink/60 p-3">
                    <div className="text-xs font-semibold tracking-wider text-ember uppercase">{block.label}</div>
                    <ul className="mt-1.5 flex flex-col gap-1 text-[12.5px] text-silver">
                      {block.items.map((item, i) => (
                        <li key={i}>• {item}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              <div className="mt-auto border-t border-line-soft pt-3">
                <MessageButtons
                  variant="labeled"
                  showLangToggle
                  phone={member.phone}
                  context={`${p.kind} plan`}
                  getText={(lang) =>
                    programShareText({
                      memberName: member.full_name,
                      kind: p.kind,
                      title: p.title,
                      trainerName: p.trainers?.full_name,
                      schedule: p.schedule ?? [],
                      gymName,
                      lang,
                    })
                  }
                />
              </div>
            </section>
          ))}
        </div>
      )}

      <Dialog
        open={open}
        onOpenChange={setOpen}
        kicker="Assign Coaching Plan"
        title={member.full_name}
        width="max-w-lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleAssign} loading={assign.isPending} disabled={!selectedTemplate}>
              Assign plan
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Field label="Program Template">
            <NativeSelect value={selectedTemplate?.id ?? ''} onChange={(e) => setTemplateId(e.target.value)}>
              {activeTemplates.map((t) => (
                <option key={t.id} value={t.id}>
                  [{t.kind.toUpperCase()}] {t.title}
                </option>
              ))}
            </NativeSelect>
          </Field>

          <Field label="Assigned Trainer (optional)">
            <NativeSelect value={trainerId} onChange={(e) => setTrainerId(e.target.value)}>
              <option value="">No specific trainer</option>
              {activeTrainers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.full_name} · {t.specialty}
                </option>
              ))}
            </NativeSelect>
          </Field>

          {selectedTemplate && (
            <div className="rounded-xl border border-line-soft bg-ink/60 p-3 text-xs text-mute">
              <SectionTitle className="mb-2">{selectedTemplate.title}</SectionTitle>
              <p>{selectedTemplate.summary}</p>
              <div className="mt-2 font-mono text-silver">{selectedTemplate.schedule.length} structured blocks included</div>
            </div>
          )}

          <Field label="Custom Note for Member">
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Focus on form week 1, drink 3.5L water..."
            />
          </Field>
        </div>
      </Dialog>
    </div>
  )
}
