import { useMemo, useState } from 'react'
import { ChefHat, Dumbbell, Flame, Pill, Plus, Salad, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@clubs/auth/src/context'
import { DB_LIMITS, getQuotaStatus, memberPlanLimitForKind, templateLimitForKind } from '@config/dbLimits'
import { DIET_TYPE_LABELS, sumScheduleMacros } from '@config/nutritionEngine'
import { Button, Dialog, Empty, Field, Input, NativeSelect, SectionTitle, Skeleton } from '@/components/ui'
import { GlideTabs, SquashToggle } from '@/components/interactions'
import { MemberCalorieTracker } from '@/components/MemberCalorieTracker'
import { LangPicker } from '@/components/MessageButtons'
import { ProgramBuilderDialog, type ProgramBuilderOutput } from '@/components/ProgramBuilderDialog'
import { ProgramCard } from '@/components/ProgramCard'
import { RecipesAndWalkingHub } from '@/components/RecipesAndWalkingHub'
import { SupplementsHub } from '@/components/SupplementsHub'
import { todayISO } from '@/lib/format'
import { cn } from '@/lib/utils'
import { getSavedMessageLang, setSavedMessageLang } from '@/lib/messaging'
import {
  useAssignMemberProgram,
  useDeleteMemberProgram,
  useMemberMetrics,
  useMemberNutritionLogs,
  useMemberPrograms,
  useProgramTemplates,
  useSaveNutritionLog,
  useSaveProgramTemplate,
  useTrainers,
} from '@/lib/queries'
import type { MemberOverview, MessageLang, ProgramKind, ProgramLevel } from '@/lib/types'

export function MemberProgramsTab({ member }: { member: MemberOverview; gymName?: string }) {
  const { owner } = useAuth()
  const assigned = useMemberPrograms(member.id)
  const templates = useProgramTemplates()
  const trainers = useTrainers()
  const metrics = useMemberMetrics(member.id)
  const nutritionLogs = useMemberNutritionLogs(member.id, 7)
  const assign = useAssignMemberProgram()
  const saveTpl = useSaveProgramTemplate()
  const saveNutrition = useSaveNutritionLog()
  const remove = useDeleteMemberProgram()

  const [section, setSection] = useState<'plans' | 'calories' | 'recipes_walk' | 'supplements'>('plans')
  const [lang, setLangState] = useState<MessageLang>(() => getSavedMessageLang())
  const setLang = (next: MessageLang) => {
    setLangState(next)
    setSavedMessageLang(next)
  }
  const isHi = lang === 'hi'
  const [assignOpen, setAssignOpen] = useState(false)
  const [customOpen, setCustomOpen] = useState(false)
  const [customKind, setCustomKind] = useState<ProgramKind>('workout')

  const [kindFilter, setKindFilter] = useState<'all' | ProgramKind>('all')
  const [levelFilter, setLevelFilter] = useState<'all' | ProgramLevel>('all')
  const [templateId, setTemplateId] = useState('')
  const [trainerId, setTrainerId] = useState('')
  const [notes, setNotes] = useState('')
  const [replaceOldest, setReplaceOldest] = useState(false)

  const activeTemplates = useMemo(
    () =>
      (templates.data ?? []).filter((t) => {
        if (!t.active) return false
        if (kindFilter !== 'all' && t.kind !== kindFilter) return false
        if (levelFilter !== 'all' && t.level !== levelFilter) return false
        return true
      }),
    [kindFilter, levelFilter, templates.data],
  )
  const activeTrainers = useMemo(() => (trainers.data ?? []).filter((t) => t.active), [trainers.data])
  const selectedTemplate = activeTemplates.find((t) => t.id === templateId) ?? activeTemplates[0] ?? null
  const assignedWorkouts = useMemo(
    () => (assigned.data ?? []).filter((p) => p.kind === 'workout'),
    [assigned.data],
  )
  const assignedDiets = useMemo(
    () => (assigned.data ?? []).filter((p) => p.kind === 'diet'),
    [assigned.data],
  )
  const workoutQuota = getQuotaStatus(assignedWorkouts.length, DB_LIMITS.memberWorkoutsPerMember)
  const dietQuota = getQuotaStatus(assignedDiets.length, DB_LIMITS.memberDietsPerMember)
  const selectedKindPlans = selectedTemplate?.kind === 'diet' ? assignedDiets : assignedWorkouts
  const selectedKindQuota = selectedTemplate?.kind === 'diet' ? dietQuota : workoutQuota
  const oldestOfSelectedKind = selectedKindPlans[selectedKindPlans.length - 1] ?? null

  const assignedDiet = assignedDiets[0] ?? null
  const assignedWorkout = assignedWorkouts[0] ?? null
  const latestWeightKg = metrics.data?.[0]?.weight_kg ?? 70

  const handleAssignTemplate = async () => {
    if (!selectedTemplate) {
      toast.error('Create or select a program template first')
      return
    }
    if (selectedKindQuota.atLimit && !replaceOldest) {
      toast.error(
        `Member already has ${selectedKindQuota.max}/${selectedKindQuota.max} ${selectedTemplate.kind} plans. Toggle "Replace oldest plan" to swap cleanly.`,
      )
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
        meta: selectedTemplate.meta ?? {},
        notes: notes.trim() || null,
        replaceId: selectedKindQuota.atLimit && replaceOldest ? oldestOfSelectedKind?.id ?? null : null,
      })
      toast.success(`Assigned "${selectedTemplate.title}" to ${member.full_name}`)
      setAssignOpen(false)
      setNotes('')
      setReplaceOldest(false)
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  const handleAssignCustom = async (output: ProgramBuilderOutput) => {
    const existingForKind = output.kind === 'diet' ? assignedDiets : assignedWorkouts
    const kindLimit = memberPlanLimitForKind(output.kind)
    const atMemberLimit = existingForKind.length >= kindLimit
    if (atMemberLimit && !output.replaceOldest) {
      toast.error(
        `Member already has ${kindLimit}/${kindLimit} ${output.kind} plans — turn on "Replace oldest plan" in the builder to swap cleanly.`,
      )
      return
    }
    try {
      let createdTemplateId: string | null = null
      if (output.saveAsTemplate) {
        const clubCount = (templates.data ?? []).filter((t) => t.kind === output.kind).length
        const clubCap = templateLimitForKind(output.kind)
        if (clubCount >= clubCap) {
          toast.error(
            `Club ${output.kind} template quota (${clubCap}/${clubCap}) is full — uncheck "Save as club template" to assign only to ${member.full_name}.`,
          )
          return
        }
        const tpl = await saveTpl.mutateAsync({
          values: {
            kind: output.kind,
            title: output.title,
            goal: output.goal,
            level: output.level,
            summary: output.summary,
            schedule: output.schedule,
            meta: output.meta,
            active: true,
          },
        })
        createdTemplateId = tpl.id
      }
      await assign.mutateAsync({
        member_id: member.id,
        template_id: createdTemplateId,
        trainer_id: output.trainerId || null,
        kind: output.kind,
        title: output.title,
        schedule: output.schedule,
        meta: output.meta,
        notes: output.notes || null,
        replaceId: atMemberLimit && output.replaceOldest ? existingForKind[existingForKind.length - 1]?.id ?? null : null,
      })
      toast.success(`Custom ${output.kind} plan "${output.title}" assigned to ${member.full_name}!`)
      setCustomOpen(false)
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  const handleApplyStepsGoal = async (targetSteps: number, planTitle: string) => {
    const today = todayISO()
    const existing = (nutritionLogs.data ?? []).find((l) => l.logged_on === today)
    const dietTotals = assignedDiet ? sumScheduleMacros(assignedDiet.schedule ?? []) : null
    try {
      await saveNutrition.mutateAsync({
        id: existing?.id,
        member_id: member.id,
        logged_on: today,
        target_kcal: existing?.target_kcal ?? assignedDiet?.meta?.target_kcal ?? dietTotals?.kcal ?? 2000,
        target_protein_g: existing?.target_protein_g ?? assignedDiet?.meta?.protein_g ?? dietTotals?.protein_g ?? 120,
        target_carbs_g: existing?.target_carbs_g ?? assignedDiet?.meta?.carbs_g ?? dietTotals?.carbs_g ?? 220,
        target_fat_g: existing?.target_fat_g ?? assignedDiet?.meta?.fat_g ?? dietTotals?.fat_g ?? 60,
        target_water_l: Number(existing?.target_water_l ?? assignedDiet?.meta?.water_l ?? 3.5),
        water_l: Number(existing?.water_l ?? 0),
        target_steps: targetSteps,
        steps: existing?.steps ?? 0,
        walking_mins: existing?.walking_mins ?? 0,
        meals: existing?.meals ?? [],
        total_kcal: existing?.total_kcal ?? 0,
        total_protein_g: existing?.total_protein_g ?? 0,
        total_carbs_g: existing?.total_carbs_g ?? 0,
        total_fat_g: existing?.total_fat_g ?? 0,
        notes: existing?.notes ?? `Walking Goal: ${planTitle}`,
      })
      toast.success(`Set ${member.full_name}'s daily step goal to ${targetSteps.toLocaleString('en-IN')} steps!`)
      setSection('calories')
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <GlideTabs
          size="sm"
          value={section}
          onChange={setSection}
          items={[
            { id: 'plans', label: <><Dumbbell className="size-3.5" /><span>{isHi ? `प्लान्स (${assigned.data?.length ?? 0})` : `Plans (${assigned.data?.length ?? 0})`}</span></> },
            { id: 'calories', label: <><Flame className="size-3.5" /><span>{isHi ? 'कैलोरी व स्टेप्स' : 'Calories & Steps'}</span></> },
            { id: 'recipes_walk', label: <><ChefHat className="size-3.5" /><span>{isHi ? 'रेसिपी व वॉक' : 'Recipes & Walk'}</span></> },
            { id: 'supplements', label: <><Pill className="size-3.5" /><span>{isHi ? 'सप्लीमेंट्स' : 'Supplements'}</span></> },
          ]}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
          <LangPicker value={lang} onChange={setLang} />
          <div className="grid flex-1 grid-cols-2 gap-1.5 sm:flex sm:flex-none sm:items-center">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setKindFilter('all')
                setLevelFilter('all')
                setTemplateId((templates.data ?? []).find((t) => t.active)?.id ?? '')
                setTrainerId(activeTrainers[0]?.id ?? '')
                setReplaceOldest(false)
                setAssignOpen(true)
              }}
            >
              <Plus className="size-3.5" />
              Assign
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setCustomKind('workout')
                setCustomOpen(true)
              }}
            >
              <Sparkles className="size-3.5" />
              Custom Plan
            </Button>
          </div>
        </div>
      </div>

      {section === 'plans' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line-soft bg-coal/75 px-3 py-2 font-mono text-[11px]">
          <span className="text-mute">{isHi ? 'मेंबर प्लान सीमा (DB बचत):' : 'Saved Plan Quota:'}</span>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                'num rounded-md border px-2 py-0.5 font-semibold',
                workoutQuota.atLimit
                  ? 'border-amber/45 bg-amber/15 text-amber'
                  : 'border-line-soft bg-ink/80 text-silver',
              )}
            >
              Workouts {workoutQuota.used}/{workoutQuota.max}
            </span>
            <span
              className={cn(
                'num rounded-md border px-2 py-0.5 font-semibold',
                dietQuota.atLimit
                  ? 'border-amber/45 bg-amber/15 text-amber'
                  : 'border-line-soft bg-ink/80 text-silver',
              )}
            >
              Diets {dietQuota.used}/{dietQuota.max}
            </span>
          </div>
        </div>
      )}

      {section === 'calories' ? (
        <MemberCalorieTracker
          member={member}
          assignedDiet={assignedDiet}
          assignedWorkout={assignedWorkout}
        />
      ) : section === 'recipes_walk' ? (
        <RecipesAndWalkingHub
          memberName={member.full_name}
          memberPhone={member.phone}
          memberWeightKg={latestWeightKg}
          lang={lang}
          onLangChange={setLang}
          onApplyStepsGoal={(steps, title) => void handleApplyStepsGoal(steps, title)}
        />
      ) : section === 'supplements' ? (
        <SupplementsHub
          memberName={member.full_name}
          memberPhone={member.phone}
          lang={lang}
          onLangChange={setLang}
        />
      ) : assigned.isLoading ? (
        <Skeleton className="h-44" />
      ) : (assigned.data ?? []).length === 0 ? (
        <section className="panel p-6">
          <Empty
            icon={<Salad className="size-5" />}
            label="No workout or Indian diet plans assigned yet — click Assign or Custom Plan"
          />
        </section>
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
          {(assigned.data ?? []).map((p) => (
            <ProgramCard
              key={p.id}
              kind={p.kind}
              title={p.title}
              schedule={p.schedule ?? []}
              meta={p.meta}
              memberName={member.full_name}
              memberNo={member.member_no}
              memberPhone={member.phone}
              trainerName={p.trainers?.full_name}
              assignedOn={p.assigned_on}
              notes={p.notes}
              lang={lang}
              onDelete={
                owner
                  ? () => remove.mutateAsync(p.id).then(() => toast.success('Plan removed'))
                  : undefined
              }
            />
          ))}
        </div>
      )}

      {/* Quick Assign from Club Templates */}
      <Dialog
        open={assignOpen}
        onOpenChange={setAssignOpen}
        kicker="Assign Indian Diet or Workout Split"
        title={member.full_name}
        width="max-w-lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setAssignOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleAssignTemplate}
              loading={assign.isPending}
              disabled={!selectedTemplate || (selectedKindQuota.atLimit && !replaceOldest)}
            >
              {selectedKindQuota.atLimit && replaceOldest ? 'Replace Oldest & Assign' : 'Assign Plan'}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Category">
              <NativeSelect
                value={kindFilter}
                onChange={(e) => {
                  setKindFilter(e.target.value as 'all' | ProgramKind)
                  setReplaceOldest(false)
                }}
              >
                <option value="all">Workouts &amp; Diets</option>
                <option value="diet">Indian Diet Charts</option>
                <option value="workout">Workout Splits</option>
              </NativeSelect>
            </Field>
            <Field label="Experience Level">
              <NativeSelect value={levelFilter} onChange={(e) => setLevelFilter(e.target.value as 'all' | ProgramLevel)}>
                <option value="all">All Levels</option>
                <option value="beginner">Basic / Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </NativeSelect>
            </Field>
          </div>

          <Field label="Program Template">
            <NativeSelect
              value={selectedTemplate?.id ?? ''}
              onChange={(e) => {
                setTemplateId(e.target.value)
                setReplaceOldest(false)
              }}
            >
              {activeTemplates.map((t) => (
                <option key={t.id} value={t.id}>
                  [{t.kind === 'diet' ? 'DIET' : 'WORKOUT'} · {t.level.toUpperCase()}] {t.title}
                </option>
              ))}
            </NativeSelect>
          </Field>

          {selectedTemplate && selectedKindQuota.atLimit && oldestOfSelectedKind && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-amber/45 bg-amber/[0.08] px-3.5 py-2.5 text-xs">
              <div className="min-w-0">
                <div className="font-semibold text-white">
                  {member.full_name} has {selectedKindQuota.used}/{selectedKindQuota.max} {selectedTemplate.kind} plans
                </div>
                <div className="truncate text-[11px] text-silver">
                  Replace oldest (“{oldestOfSelectedKind.title}”) automatically
                </div>
              </div>
              <SquashToggle
                checked={replaceOldest}
                onChange={setReplaceOldest}
                label="Replace oldest assigned plan"
              />
            </div>
          )}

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
            <div className="rounded-xl border border-line-soft bg-ink/60 p-3.5 text-xs text-mute">
              <SectionTitle className="mb-1.5">{selectedTemplate.title}</SectionTitle>
              <p>{selectedTemplate.summary}</p>
              <div className="mt-2 flex flex-wrap gap-2 font-mono text-[11px] text-silver">
                <span>
                  {selectedTemplate.schedule.length} {selectedTemplate.kind === 'diet' ? 'meals' : 'days'}
                </span>
                {selectedTemplate.meta?.target_kcal && (
                  <span className="text-ember">
                    {selectedTemplate.meta.target_kcal} kcal · {selectedTemplate.meta.protein_g}g P
                  </span>
                )}
                {selectedTemplate.meta?.diet_type && (
                  <span className="text-lime">{DIET_TYPE_LABELS[selectedTemplate.meta.diet_type]}</span>
                )}
                {selectedTemplate.meta?.split && <span className="text-lime">{selectedTemplate.meta.split}</span>}
              </div>
            </div>
          )}

          <Field label="Custom Note for Member">
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Drink 3.5L water, swap paneer with soya on Tue/Thu..."
            />
          </Field>
        </div>
      </Dialog>

      {/* Personalized Custom Workout / Indian Diet Builder for This Member */}
      <ProgramBuilderDialog
        open={customOpen}
        onOpenChange={setCustomOpen}
        initialKind={customKind}
        memberName={member.full_name}
        memberPlanCounts={{ workout: assignedWorkouts.length, diet: assignedDiets.length }}
        trainers={activeTrainers}
        saving={assign.isPending || saveTpl.isPending}
        onSubmit={handleAssignCustom}
      />
    </div>
  )
}
