import { useMemo, useState } from 'react'
import {
  Droplets,
  ExternalLink,
  FileText,
  Flame,
  Footprints,
  Minus,
  Plus,
  Save,
  Search,
  Share2,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  calculateDailyNutritionTargets,
  macroPct,
  MEAL_SLOTS,
  scaleFoodToEntry,
  searchIndianFoods,
  sumLoggedFoods,
  sumScheduleMacros,
  type DietType,
  type IndianFoodItem,
  type LoggedFoodEntry,
  type MealSlot,
} from '@config/nutritionEngine'
import { DB_LIMITS } from '@config/dbLimits'
import { estimateWalkingBurnKcal, stepsToKm } from '@config/exerciseAndRecipeLibrary'
import { Button, Field, Input, NativeSelect, SectionTitle, Skeleton } from '@/components/ui'
import { MessageButtons } from '@/components/MessageButtons'
import { fmtDate, todayISO } from '@/lib/format'
import { nutritionLogShareText } from '@/lib/messaging'
import {
  downloadBlob,
  generateNutritionLogPdf,
  openPdfInNewTab,
  reservePdfPreviewTab,
  shareOrDownloadFile,
} from '@/lib/pdfService'
import {
  useMemberMetrics,
  useMemberNutritionLogs,
  useSaveNutritionLog,
  useSettings,
} from '@/lib/queries'
import type { MemberNutritionLog, MemberOverview, MemberProgram } from '@/lib/types'
import { cn } from '@/lib/utils'

function MacroBar({
  label,
  actual,
  target,
  unit,
  barTone,
  textTone,
}: {
  label: string
  actual: number
  target: number
  unit: string
  barTone: string
  textTone: string
}) {
  const pct = macroPct(actual, target)
  const over = target > 0 && actual > target * 1.08
  return (
    <div className="rounded-xl border border-line-soft bg-ink/70 p-3">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-mono text-[10.5px] font-semibold tracking-wider text-mute uppercase">{label}</span>
        <span className={cn('num font-mono text-xs font-bold', over ? 'text-ember' : textTone)}>
          {actual}
          {unit} <span className="text-dim">/ {target}{unit}</span>
        </span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-coal">
        <div
          className={cn('h-full rounded-full transition-[width] duration-300', over ? 'bg-ember' : barTone)}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-dim">
        <span>{pct}%</span>
        <span>{actual >= target ? `+${actual - target}${unit}` : `${target - actual}${unit} left`}</span>
      </div>
    </div>
  )
}

export function MemberCalorieTracker({
  member,
  assignedDiet,
  assignedWorkout,
}: {
  member: MemberOverview
  assignedDiet?: MemberProgram | null
  assignedWorkout?: MemberProgram | null
}) {
  const { data: settings } = useSettings()
  const logs = useMemberNutritionLogs(member.id, 14)
  const metrics = useMemberMetrics(member.id)
  const saveLog = useSaveNutritionLog()

  const [selectedDate, setSelectedDate] = useState(() => todayISO())
  const [slot, setSlot] = useState<MealSlot>('Breakfast')
  const [servings, setServings] = useState(1)
  const [foodQuery, setFoodQuery] = useState('')
  const [dietFilter, setDietFilter] = useState<'all' | DietType>('all')
  const [editTargetsOpen, setEditTargetsOpen] = useState(false)
  const [customOpen, setCustomOpen] = useState(false)
  const [customFood, setCustomFood] = useState({ name: '', serving: '1 bowl', kcal: '', protein: '', carbs: '', fat: '' })
  const [busyPdf, setBusyPdf] = useState<'view' | 'pdf' | 'share' | null>(null)

  const latestWeightKg = metrics.data?.[0]?.weight_kg ?? 70

  const defaultTargets = useMemo(() => {
    const dm = assignedDiet?.meta
    const wm = assignedWorkout?.meta
    const defaultSteps = wm?.daily_steps_target || dm?.daily_steps_target || 8000
    const sched = assignedDiet ? sumScheduleMacros(assignedDiet.schedule ?? []) : null
    if (dm?.target_kcal || (sched && sched.kcal > 0)) {
      return {
        target_kcal: dm?.target_kcal || sched?.kcal || 2000,
        target_protein_g: dm?.protein_g || sched?.protein_g || 120,
        target_carbs_g: dm?.carbs_g || sched?.carbs_g || 220,
        target_fat_g: dm?.fat_g || sched?.fat_g || 60,
        target_water_l: dm?.water_l || 3.5,
        target_steps: defaultSteps,
      }
    }
    const latest = metrics.data?.[0]
    const calc = calculateDailyNutritionTargets({
      weightKg: latest?.weight_kg ?? 70,
      heightCm: latest?.height_cm ?? 170,
      age: 26,
      sex: member.gender === 'female' ? 'female' : 'male',
      goal: 'fat_loss',
      daysPerWeek: 4,
    })
    return {
      target_kcal: calc.target_kcal,
      target_protein_g: calc.target_protein_g,
      target_carbs_g: calc.target_carbs_g,
      target_fat_g: calc.target_fat_g,
      target_water_l: calc.target_water_l,
      target_steps: defaultSteps,
    }
  }, [assignedDiet, assignedWorkout, member.gender, metrics.data])

  const activeRecord: MemberNutritionLog | undefined = useMemo(
    () => (logs.data ?? []).find((l) => l.logged_on === selectedDate),
    [logs.data, selectedDate],
  )

  const currentTargets = {
    target_kcal: activeRecord?.target_kcal ?? defaultTargets.target_kcal,
    target_protein_g: activeRecord?.target_protein_g ?? defaultTargets.target_protein_g,
    target_carbs_g: activeRecord?.target_carbs_g ?? defaultTargets.target_carbs_g,
    target_fat_g: activeRecord?.target_fat_g ?? defaultTargets.target_fat_g,
    target_water_l: Number(activeRecord?.target_water_l ?? defaultTargets.target_water_l),
    target_steps: Number(activeRecord?.target_steps ?? defaultTargets.target_steps),
  }

  const [targetDraft, setTargetDraft] = useState(currentTargets)
  const meals: LoggedFoodEntry[] = useMemo(() => activeRecord?.meals ?? [], [activeRecord?.meals])
  const waterL = Number(activeRecord?.water_l ?? 0)
  const steps = Number(activeRecord?.steps ?? 0)
  const walkingMins = Number(activeRecord?.walking_mins ?? 0)
  const totals = useMemo(() => sumLoggedFoods(meals), [meals])

  const stepsPct = macroPct(steps, currentTargets.target_steps)
  const walkedKm = stepsToKm(steps)
  const walkedBurn = estimateWalkingBurnKcal(steps, latestWeightKg)

  const filteredFoods = useMemo(
    () => searchIndianFoods(foodQuery, dietFilter).slice(0, 14),
    [dietFilter, foodQuery],
  )

  const persistDay = async (next: {
    meals?: LoggedFoodEntry[]
    water_l?: number
    steps?: number
    walking_mins?: number
    targets?: typeof currentTargets
    notes?: string | null
  }) => {
    const nextMeals = next.meals ?? meals
    const nextWater = Math.max(0, Math.min(15, Math.round((next.water_l ?? waterL) * 10) / 10))
    const nextSteps = Math.max(0, Math.min(100000, Math.round(next.steps ?? steps)))
    const nextWalkMins = Math.max(0, Math.min(600, Math.round(next.walking_mins ?? walkingMins)))
    const t = next.targets ?? currentTargets
    const sum = sumLoggedFoods(nextMeals)
    try {
      await saveLog.mutateAsync({
        id: activeRecord?.id,
        member_id: member.id,
        logged_on: selectedDate,
        target_kcal: t.target_kcal,
        target_protein_g: t.target_protein_g,
        target_carbs_g: t.target_carbs_g,
        target_fat_g: t.target_fat_g,
        target_water_l: t.target_water_l,
        water_l: nextWater,
        target_steps: Math.max(1000, Math.min(50000, Math.round(t.target_steps))),
        steps: nextSteps,
        walking_mins: nextWalkMins,
        meals: nextMeals,
        total_kcal: sum.kcal,
        total_protein_g: sum.protein_g,
        total_carbs_g: sum.carbs_g,
        total_fat_g: sum.fat_g,
        notes: next.notes !== undefined ? next.notes : (activeRecord?.notes ?? null),
      })
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  const addIndianFood = async (food: IndianFoodItem) => {
    if (meals.length >= DB_LIMITS.mealsPerDailyLog) {
      toast.error(`Daily meal log limit reached (${DB_LIMITS.mealsPerDailyLog} items/day) — remove an item first`)
      return
    }
    const entry = scaleFoodToEntry(food, slot, servings)
    await persistDay({ meals: [...meals, entry] })
    toast.success(`Logged ${entry.name} (+${entry.kcal} kcal · +${entry.protein_g}g P)`)
  }

  const addCustomFood = async () => {
    if (meals.length >= DB_LIMITS.mealsPerDailyLog) {
      toast.error(`Daily meal log limit reached (${DB_LIMITS.mealsPerDailyLog} items/day) — remove an item first`)
      return
    }
    const name = customFood.name.trim()
    const kcal = Math.max(0, parseInt(customFood.kcal.replace(/[^\d]/g, ''), 10) || 0)
    if (name.length < 2 || kcal <= 0) {
      toast.error('Enter food name and calories')
      return
    }
    const entry: LoggedFoodEntry = {
      id: `custom-${Date.now()}`,
      slot,
      name,
      serving: customFood.serving.trim() || '1 serving',
      servings: 1,
      kcal,
      protein_g: Math.max(0, parseInt(customFood.protein.replace(/[^\d]/g, ''), 10) || 0),
      carbs_g: Math.max(0, parseInt(customFood.carbs.replace(/[^\d]/g, ''), 10) || 0),
      fat_g: Math.max(0, parseInt(customFood.fat.replace(/[^\d]/g, ''), 10) || 0),
    }
    await persistDay({ meals: [...meals, entry] })
    setCustomFood({ name: '', serving: '1 bowl', kcal: '', protein: '', carbs: '', fat: '' })
    setCustomOpen(false)
    toast.success(`Logged ${entry.name} (+${entry.kcal} kcal)`)
  }

  const removeEntry = async (id: string) => {
    await persistDay({ meals: meals.filter((m) => m.id !== id) })
  }

  const buildPdfPayload = () => ({
    gymName: settings?.gym_name,
    gymPhone: settings?.phone,
    memberName: member.full_name,
    memberNo: member.member_no,
    loggedOn: selectedDate,
    targetKcal: currentTargets.target_kcal,
    targetProtein: currentTargets.target_protein_g,
    targetCarbs: currentTargets.target_carbs_g,
    targetFat: currentTargets.target_fat_g,
    targetWaterL: currentTargets.target_water_l,
    waterL,
    targetSteps: currentTargets.target_steps,
    steps,
    walkingMins,
    totalKcal: totals.kcal,
    totalProtein: totals.protein_g,
    totalCarbs: totals.carbs_g,
    totalFat: totals.fat_g,
    meals,
    notes: activeRecord?.notes,
  })

  const handleViewPdf = async () => {
    const tab = reservePdfPreviewTab()
    setBusyPdf('view')
    try {
      const { blob, filename } = await generateNutritionLogPdf(buildPdfPayload())
      setBusyPdf(null)
      const opened = openPdfInNewTab(blob, filename, tab)
      if (!opened) toast.info('Popup blocked — Calorie Report PDF downloaded instead')
    } catch (e) {
      if (tab && !tab.closed) tab.close()
      setBusyPdf(null)
      toast.error((e as Error).message)
    }
  }

  const handleDownloadPdf = async () => {
    setBusyPdf('pdf')
    try {
      const { blob, filename } = await generateNutritionLogPdf(buildPdfPayload())
      setBusyPdf(null)
      downloadBlob(blob, filename)
      toast.success('Calorie & Activity Report PDF ready to save')
    } catch (e) {
      setBusyPdf(null)
      toast.error((e as Error).message)
    }
  }

  const handleSharePdf = async () => {
    setBusyPdf('share')
    try {
      const { blob, filename } = await generateNutritionLogPdf(buildPdfPayload())
      setBusyPdf(null)
      const mode = await shareOrDownloadFile(blob, filename, {
        title: `Calorie & Activity Report — ${member.full_name}`,
      })
      toast.success(mode === 'shared' ? 'Opened share sheet' : 'Calorie Report PDF ready to attach in WhatsApp')
    } catch (e) {
      setBusyPdf(null)
      toast.error((e as Error).message)
    }
  }

  if (logs.isLoading) return <Skeleton className="h-64" />

  return (
    <div className="flex flex-col gap-4">
      {/* Header + Date + Targets + Export Actions */}
      <section className="panel p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <SectionTitle>Daily Indian Calorie, Macro &amp; Steps Tracker</SectionTitle>
            <p className="mt-1 text-xs text-mute">
              {assignedDiet
                ? `Synced targets from "${assignedDiet.title}"`
                : 'Auto-calculated targets from member profile — customize anytime.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="date"
              max={todayISO()}
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              className="h-9 w-auto font-mono text-xs"
            />
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setTargetDraft(currentTargets)
                setEditTargetsOpen((v) => !v)
              }}
            >
              <SlidersHorizontal className="size-3.5" />
              Targets
            </Button>
          </div>
        </div>

        {/* Editable Daily Targets Panel */}
        {editTargetsOpen && (
          <div className="mt-4 rounded-xl border border-primary/40 bg-ink/80 p-3.5">
            <div className="mb-2.5 font-mono text-[11px] font-semibold tracking-wider text-ember uppercase">
              Customize Daily Nutrition &amp; Steps Targets
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-6">
              <Field label="Calories (kcal)">
                <Input
                  inputMode="numeric"
                  value={String(targetDraft.target_kcal)}
                  onChange={(e) => setTargetDraft((t) => ({ ...t, target_kcal: Number(e.target.value.replace(/[^\d]/g, '')) || 1600 }))}
                  className="num font-mono"
                />
              </Field>
              <Field label="Protein (g)">
                <Input
                  inputMode="numeric"
                  value={String(targetDraft.target_protein_g)}
                  onChange={(e) => setTargetDraft((t) => ({ ...t, target_protein_g: Number(e.target.value.replace(/[^\d]/g, '')) || 100 }))}
                  className="num font-mono"
                />
              </Field>
              <Field label="Carbs (g)">
                <Input
                  inputMode="numeric"
                  value={String(targetDraft.target_carbs_g)}
                  onChange={(e) => setTargetDraft((t) => ({ ...t, target_carbs_g: Number(e.target.value.replace(/[^\d]/g, '')) || 180 }))}
                  className="num font-mono"
                />
              </Field>
              <Field label="Fats (g)">
                <Input
                  inputMode="numeric"
                  value={String(targetDraft.target_fat_g)}
                  onChange={(e) => setTargetDraft((t) => ({ ...t, target_fat_g: Number(e.target.value.replace(/[^\d]/g, '')) || 50 }))}
                  className="num font-mono"
                />
              </Field>
              <Field label="Water (L)">
                <Input
                  inputMode="decimal"
                  value={String(targetDraft.target_water_l)}
                  onChange={(e) => setTargetDraft((t) => ({ ...t, target_water_l: Number(e.target.value) || 3.5 }))}
                  className="num font-mono"
                />
              </Field>
              <Field label="Steps / Day">
                <Input
                  inputMode="numeric"
                  value={String(targetDraft.target_steps)}
                  onChange={(e) => setTargetDraft((t) => ({ ...t, target_steps: Number(e.target.value.replace(/[^\d]/g, '')) || 8000 }))}
                  className="num font-mono"
                />
              </Field>
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={() => setEditTargetsOpen(false)}>
                Cancel
              </Button>
              <Button
                size="sm"
                loading={saveLog.isPending}
                onClick={async () => {
                  await persistDay({ targets: targetDraft })
                  setEditTargetsOpen(false)
                  toast.success('Daily macro & step targets updated')
                }}
              >
                <Save className="size-3.5" />
                Save Targets
              </Button>
            </div>
          </div>
        )}

        {/* Macro Progress Grid + Water Stepper */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <MacroBar label="Calories" actual={totals.kcal} target={currentTargets.target_kcal} unit=" kcal" barTone="bg-primary" textTone="text-white" />
          <MacroBar label="Protein" actual={totals.protein_g} target={currentTargets.target_protein_g} unit="g" barTone="bg-lime" textTone="text-lime" />
          <MacroBar label="Carbs" actual={totals.carbs_g} target={currentTargets.target_carbs_g} unit="g" barTone="bg-amber" textTone="text-amber" />
          <MacroBar label="Fats" actual={totals.fat_g} target={currentTargets.target_fat_g} unit="g" barTone="bg-silver" textTone="text-silver" />

          <div className="flex flex-col justify-between rounded-xl border border-line-soft bg-ink/70 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 font-mono text-[10.5px] font-semibold tracking-wider text-sky uppercase">
                <Droplets className="size-3.5" />
                Water
              </span>
              <span className="num font-mono text-xs font-bold text-sky">
                {waterL}L <span className="text-dim">/ {currentTargets.target_water_l}L</span>
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <Button
                size="sm"
                variant="outline"
                className="h-8 flex-1"
                disabled={waterL <= 0 || saveLog.isPending}
                onClick={() => void persistDay({ water_l: Math.max(0, waterL - 0.5) })}
              >
                <Minus className="size-3.5" />
                0.5L
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-8 flex-1"
                disabled={saveLog.isPending}
                onClick={() => void persistDay({ water_l: waterL + 0.5 })}
              >
                <Plus className="size-3.5" />
                0.5L
              </Button>
            </div>
          </div>
        </div>

        {/* Daily Walking & Steps Progress Bar */}
        <div className="mt-3 rounded-xl border border-lime/25 bg-lime/[0.04] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold tracking-wider text-lime uppercase">
                <Footprints className="size-4" />
                Daily Walking &amp; Steps
              </span>
              <span className="num font-mono text-sm font-bold text-white">
                {steps.toLocaleString('en-IN')}{' '}
                <span className="text-xs font-normal text-mute">
                  / {currentTargets.target_steps.toLocaleString('en-IN')} steps ({stepsPct}%)
                </span>
              </span>
              <span className="num rounded-md bg-ink/80 px-2 py-0.5 font-mono text-[11px] text-silver">
                {walkedKm} km · {walkingMins} min · ~{walkedBurn} kcal burned
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                size="sm"
                variant="outline"
                className="h-7 px-2 font-mono text-[11px]"
                disabled={steps <= 0 || saveLog.isPending}
                onClick={() => void persistDay({ steps: Math.max(0, steps - 1000) })}
              >
                −1k
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-7 px-2.5 font-mono text-[11px]"
                disabled={saveLog.isPending}
                onClick={() => void persistDay({ steps: steps + 1000, walking_mins: walkingMins + 10 })}
              >
                +1,000 steps
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-7 px-2.5 font-mono text-[11px]"
                disabled={saveLog.isPending}
                onClick={() => void persistDay({ steps: steps + 2500, walking_mins: walkingMins + 22 })}
              >
                +2,500 steps
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-7 px-2.5 font-mono text-[11px]"
                disabled={saveLog.isPending}
                onClick={() => void persistDay({ walking_mins: walkingMins + 15, steps: steps + 1650 })}
              >
                +15m Walk
              </Button>
            </div>
          </div>

          <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-coal">
            <div
              className="h-full rounded-full bg-lime transition-[width] duration-300"
              style={{ width: `${stepsPct}%` }}
            />
          </div>
        </div>

        {/* Share & PDF Bar */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <Button size="sm" variant="outline" loading={busyPdf === 'view'} onClick={() => void handleViewPdf()}>
              <ExternalLink className="size-3.5" />
              View Report PDF
            </Button>
            <Button size="sm" variant="outline" loading={busyPdf === 'pdf'} onClick={() => void handleDownloadPdf()}>
              <FileText className="size-3.5" />
              Download PDF
            </Button>
            <Button size="sm" variant="outline" loading={busyPdf === 'share'} onClick={() => void handleSharePdf()}>
              <Share2 className="size-3.5" />
              Share PDF
            </Button>
          </div>

          <MessageButtons
            variant="labeled"
            showLangToggle
            phone={member.phone}
            context="daily calorie & steps scorecard"
            getText={(lang) =>
              nutritionLogShareText({
                memberName: member.full_name,
                loggedOn: selectedDate,
                totalKcal: totals.kcal,
                targetKcal: currentTargets.target_kcal,
                totalProtein: totals.protein_g,
                targetProtein: currentTargets.target_protein_g,
                totalCarbs: totals.carbs_g,
                targetCarbs: currentTargets.target_carbs_g,
                totalFat: totals.fat_g,
                targetFat: currentTargets.target_fat_g,
                waterL,
                targetWaterL: currentTargets.target_water_l,
                steps,
                targetSteps: currentTargets.target_steps,
                walkingMins,
                gymName: settings?.gym_name,
                lang,
              })
            }
          />
        </div>
      </section>

      {/* Two-Column: Quick-Add Indian Foods + Today's Logged Meals */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <section className="panel flex flex-col gap-3 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <SectionTitle>Quick-Add Indian Local Food</SectionTitle>
            <Button size="sm" variant="outline" onClick={() => setCustomOpen((v) => !v)}>
              <Plus className="size-3.5" />
              Custom Dish
            </Button>
          </div>

          {customOpen && (
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-line bg-ink/80 p-3 sm:grid-cols-6">
              <Field label="Dish Name *" className="col-span-2 sm:col-span-3">
                <Input value={customFood.name} onChange={(e) => setCustomFood((c) => ({ ...c, name: e.target.value }))} placeholder="e.g. Home Paneer Paratha" />
              </Field>
              <Field label="Portion" className="col-span-2 sm:col-span-3">
                <Input value={customFood.serving} onChange={(e) => setCustomFood((c) => ({ ...c, serving: e.target.value }))} placeholder="1 plate / 2 pcs" />
              </Field>
              <Field label="Kcal *">
                <Input inputMode="numeric" value={customFood.kcal} onChange={(e) => setCustomFood((c) => ({ ...c, kcal: e.target.value }))} className="num font-mono" />
              </Field>
              <Field label="Prot (g)">
                <Input inputMode="numeric" value={customFood.protein} onChange={(e) => setCustomFood((c) => ({ ...c, protein: e.target.value }))} className="num font-mono" />
              </Field>
              <Field label="Carbs (g)">
                <Input inputMode="numeric" value={customFood.carbs} onChange={(e) => setCustomFood((c) => ({ ...c, carbs: e.target.value }))} className="num font-mono" />
              </Field>
              <Field label="Fat (g)">
                <Input inputMode="numeric" value={customFood.fat} onChange={(e) => setCustomFood((c) => ({ ...c, fat: e.target.value }))} className="num font-mono" />
              </Field>
              <div className="col-span-2 flex items-end justify-end gap-1.5">
                <Button size="sm" variant="ghost" onClick={() => setCustomOpen(false)}>Cancel</Button>
                <Button size="sm" loading={saveLog.isPending} onClick={() => void addCustomFood()}>Log Dish</Button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <NativeSelect value={slot} onChange={(e) => setSlot(e.target.value as MealSlot)}>
              {MEAL_SLOTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </NativeSelect>
            <NativeSelect value={String(servings)} onChange={(e) => setServings(Number(e.target.value))}>
              <option value="0.5">0.5× Serving</option>
              <option value="1">1× Serving</option>
              <option value="1.5">1.5× Servings</option>
              <option value="2">2× Servings</option>
              <option value="3">3× Servings</option>
            </NativeSelect>
            <NativeSelect value={dietFilter} onChange={(e) => setDietFilter(e.target.value as 'all' | DietType)}>
              <option value="all">All Foods</option>
              <option value="veg">Pure Veg</option>
              <option value="eggetarian">Eggetarian</option>
              <option value="non_veg">Non-Veg</option>
            </NativeSelect>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-dim" />
            <Input
              value={foodQuery}
              onChange={(e) => setFoodQuery(e.target.value)}
              placeholder="Search paneer, roti, dal, soya, sattu, chana, egg, chicken..."
              className="pl-9"
            />
          </div>

          <div className="grid max-h-[380px] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
            {filteredFoods.map((f) => (
              <button
                key={f.id}
                type="button"
                disabled={saveLog.isPending}
                onClick={() => void addIndianFood(f)}
                className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-line-soft bg-ink/60 p-2 text-left transition-colors hover:border-primary/55 hover:bg-ink"
              >
                <img
                  src={f.image}
                  alt={f.name}
                  className="size-12 shrink-0 rounded-lg border border-line-soft object-cover"
                  loading="lazy"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold text-white">{f.name}</div>
                  <div className="truncate text-[10.5px] text-dim">
                    {f.hindi} · {f.serving}
                  </div>
                  <div className="num mt-0.5 font-mono text-[10.5px] text-silver">
                    <span className="font-semibold text-ember">{Math.round(f.kcal * servings)} kcal</span> ·{' '}
                    <span className="font-semibold text-lime">{Math.round(f.protein_g * servings)}g P</span>
                  </div>
                </div>
                <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary/15 text-ember">
                  <Plus className="size-4" />
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="panel flex flex-col gap-3 p-4 sm:p-5">
          <SectionTitle
            action={
              <span className="num inline-flex items-center gap-1 font-mono text-xs text-ember">
                <Flame className="size-3.5" />
                {totals.kcal} kcal
              </span>
            }
          >
            Meals Logged · {fmtDate(selectedDate, 'd MMM')}
          </SectionTitle>

          {meals.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line-soft bg-ink/40 px-4 py-10 text-center text-xs text-mute">
              No meals logged for {fmtDate(selectedDate, 'd MMM')} yet. Tap any Indian food on the left to log!
            </div>
          ) : (
            <ul className="flex max-h-[340px] flex-col gap-1.5 overflow-y-auto pr-1">
              {meals.map((m) => (
                <li
                  key={m.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-line-soft bg-ink/65 px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-coal px-1.5 py-0.5 font-mono text-[10px] text-ember uppercase">
                        {m.slot}
                      </span>
                      <span className="truncate text-xs font-semibold text-white">{m.name}</span>
                    </div>
                    <div className="num mt-0.5 font-mono text-[11px] text-mute">
                      {m.serving} · <span className="text-white">{m.kcal} kcal</span> ·{' '}
                      <span className="text-lime">{m.protein_g}g P</span> · {m.carbs_g}g C · {m.fat_g}g F
                    </div>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Remove meal"
                    className="size-8 text-dim hover:text-ember"
                    onClick={() => void removeEntry(m.id)}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </li>
              ))}
            </ul>
          )}

          {(logs.data ?? []).length > 0 && (
            <div className="mt-auto border-t border-line-soft pt-3">
              <div className="label-caps mb-2">Recent 14-Day History</div>
              <div className="flex flex-wrap gap-1.5">
                {(logs.data ?? []).map((log) => (
                  <button
                    key={log.id}
                    type="button"
                    onClick={() => setSelectedDate(log.logged_on)}
                    className={cn(
                      'cursor-pointer rounded-lg border px-2.5 py-1 font-mono text-[11px] transition-colors',
                      log.logged_on === selectedDate
                        ? 'border-primary bg-primary/15 text-white'
                        : 'border-line-soft bg-ink/60 text-mute hover:text-silver',
                    )}
                  >
                    {fmtDate(log.logged_on, 'd MMM')} · {log.total_kcal}k / {log.total_protein_g}p
                    {log.steps ? ` · ${Math.round(log.steps / 1000)}k st` : ''}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
