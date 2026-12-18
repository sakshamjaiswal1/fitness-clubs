import { useMemo, useState } from 'react'
import {
  ChefHat,
  Dumbbell,
  Plus,
  Salad,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  searchIndianFoods,
  sumScheduleMacros,
  type DietType,
  type IndianFoodItem,
  type ProgramMeta,
} from '@config/nutritionEngine'
import {
  EXERCISE_LIBRARY,
  formatExerciseLine,
  INDIAN_RECIPES,
  inferExerciseDetails,
  MUSCLE_GROUPS,
  searchExercises,
  type ExerciseCatalogItem,
  type IndianRecipe,
  type MuscleGroup,
} from '@config/exerciseAndRecipeLibrary'
import type { FitnessGoal } from '@config/fitnessMath'
import { DB_LIMITS, memberPlanLimitForKind } from '@config/dbLimits'
import { Exercise3DViewer } from '@/components/Exercise3DViewer'
import { Diet3DPlate } from '@/components/Diet3DPlate'
import { SquashToggle } from '@/components/interactions'
import { Button, Dialog, Field, Input, NativeSelect, Textarea } from '@/components/ui'
import { validateSafeText } from '@/lib/validation'
import type { ProgramBlock, ProgramKind, ProgramLevel, ProgramTemplate, Trainer } from '@/lib/types'
import { cn } from '@/lib/utils'

export interface ProgramBuilderOutput {
  kind: ProgramKind
  title: string
  goal: FitnessGoal
  level: ProgramLevel
  summary: string
  schedule: ProgramBlock[]
  meta: ProgramMeta
  trainerId?: string | null
  notes?: string | null
  saveAsTemplate?: boolean
  replaceOldest?: boolean
}

interface BuilderState {
  kind: ProgramKind
  title: string
  goal: FitnessGoal
  level: ProgramLevel
  summary: string
  diet_type: DietType
  water_l: string
  budget_per_day_inr: string
  daily_steps_target: string
  split: string
  days_per_week: string
  session_mins: string
  duration_weeks: string
  est_burn_kcal: string
  progression_rule: string
  swapsText: string
  guidelinesText: string
  blocks: ProgramBlock[]
  trainerId: string
  notes: string
  saveAsTemplate: boolean
}

function emptyBuilder(kind: ProgramKind, defaultMemberName?: string): BuilderState {
  return {
    kind,
    title: defaultMemberName
      ? `${defaultMemberName.split(' ')[0]}'s Custom ${kind === 'diet' ? 'Indian Diet' : 'Workout'} Plan`
      : '',
    goal: kind === 'diet' ? 'fat_loss' : 'muscle_gain',
    level: 'beginner',
    summary: '',
    diet_type: 'veg',
    water_l: '3.5',
    budget_per_day_inr: '150',
    daily_steps_target: '8000',
    split: 'Upper / Lower',
    days_per_week: '4',
    session_mins: '55',
    duration_weeks: '8',
    est_burn_kcal: '420',
    progression_rule: 'Add 2.5 kg when you complete all target reps with clean form.',
    swapsText: '150g paneer ↔ 50g boiled soya chunks\n2 wheat rotis ↔ 150g cooked steamed rice',
    guidelinesText: 'Use max 2–3 tsp oil/ghee daily\nHit your daily step goal & drink 3.5L+ water',
    trainerId: '',
    notes: '',
    saveAsTemplate: false,
    blocks:
      kind === 'diet'
        ? [
            {
              label: 'Breakfast · 8:30 AM',
              time: '8:30 AM',
              kcal: 380,
              protein_g: 24,
              carbs_g: 42,
              fat_g: 12,
              tip: 'High-protein desi start',
              items: ['2 Moong Dal / Besan Chilla + 50g paneer (300 kcal · 20g P)', '1 katori dahi (80 kcal · 4g P)'],
            },
            {
              label: 'Lunch · 1:30 PM',
              time: '1:30 PM',
              kcal: 510,
              protein_g: 30,
              carbs_g: 62,
              fat_g: 14,
              tip: 'Eat salad before roti',
              items: ['150g paneer bhurji OR 50g soya chunks sabzi', '1 katori dal + 2 wheat rotis + salad'],
            },
            {
              label: 'Dinner · 8:30 PM',
              time: '8:30 PM',
              kcal: 360,
              protein_g: 28,
              carbs_g: 24,
              fat_g: 14,
              tip: 'Light carbs at night',
              items: ['50g soya chunks stir-fry + 1 wheat roti + green sabzi'],
            },
          ]
        : [
            {
              label: 'Day 1 · Upper Body',
              focus: 'Chest, Back & Shoulders',
              est_mins: 55,
              warmup: '5 min walk + shoulder mobility',
              cardio: '15 min incline treadmill walk (12-3-30)',
              items: [
                'Incline Dumbbell Press — 4 × 10 · Rest 75s',
                'Wide-Grip Lat Pulldown — 4 × 10 · Rest 75s',
                'Seated Dumbbell Shoulder Press — 3 × 10 · Rest 60s',
              ],
            },
            {
              label: 'Day 2 · Lower Body & Core',
              focus: 'Quads, Hamstrings & Abs',
              est_mins: 55,
              warmup: '5 min cycling + 15 bodyweight squats',
              cardio: '10 min brisk cool-down walk',
              items: [
                'Barbell Back Squat — 4 × 8 · Rest 120s',
                'Romanian Deadlift (Barbell / DB) — 3 × 10 · Rest 90s',
                'Forearm Plank Hold — 3 × 45–60s · Rest 45s',
              ],
            },
          ],
  }
}

function templateToBuilder(t: ProgramTemplate, copySuffix = false): BuilderState {
  const m = t.meta ?? {}
  return {
    kind: t.kind,
    title: copySuffix ? `${t.title} (Copy)`.slice(0, 100) : t.title,
    goal: t.goal,
    level: t.level,
    summary: t.summary,
    diet_type: m.diet_type ?? 'veg',
    water_l: String(m.water_l ?? 3.5),
    budget_per_day_inr: String(m.budget_per_day_inr ?? 150),
    daily_steps_target: String(m.daily_steps_target ?? 8000),
    split: m.split ?? 'Structured Split',
    days_per_week: String(m.days_per_week ?? Math.max(t.schedule?.length || 4, 1)),
    session_mins: String(m.session_mins ?? 55),
    duration_weeks: String(m.duration_weeks ?? 8),
    est_burn_kcal: String(m.est_burn_kcal ?? 420),
    progression_rule: m.progression_rule ?? '',
    swapsText: (m.swaps ?? []).join('\n'),
    guidelinesText: (m.guidelines ?? []).join('\n'),
    blocks: (t.schedule ?? []).map((b) => ({ ...b, items: [...(b.items ?? [])] })),
    trainerId: '',
    notes: '',
    saveAsTemplate: false,
  }
}

export interface ProgramBuilderDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialKind?: ProgramKind
  editingTemplate?: ProgramTemplate | null
  duplicate?: boolean
  memberName?: string
  memberPlanCounts?: { workout: number; diet: number }
  trainers?: Trainer[]
  saving?: boolean
  onSubmit: (output: ProgramBuilderOutput) => Promise<void> | void
}

export function ProgramBuilderDialog(props: ProgramBuilderDialogProps) {
  const { open, editingTemplate, duplicate, initialKind = 'workout', memberName } = props
  const resetKey = open
    ? `${editingTemplate?.id ?? 'new'}:${duplicate ? 'dup' : 'edit'}:${initialKind}:${memberName ?? ''}`
    : 'closed'

  return <ProgramBuilderDialogInner key={resetKey} {...props} />
}

function ProgramBuilderDialogInner({
  open,
  onOpenChange,
  initialKind = 'workout',
  editingTemplate = null,
  duplicate = false,
  memberName,
  memberPlanCounts,
  trainers = [],
  saving = false,
  onSubmit,
}: ProgramBuilderDialogProps) {
  const [builder, setBuilder] = useState<BuilderState>(() => {
    if (editingTemplate) return templateToBuilder(editingTemplate, duplicate)
    const fresh = emptyBuilder(initialKind, memberName)
    if (trainers.length > 0) fresh.trainerId = trainers[0]!.id
    return fresh
  })
  const [activeBlockIdx, setActiveBlockIdx] = useState(0)
  const [replaceOldest, setReplaceOldest] = useState(false)

  // Workout exercise picker state
  const [exQuery, setExQuery] = useState('')
  const [muscleFilter, setMuscleFilter] = useState<'all' | MuscleGroup>('all')
  const [previewExercise, setPreviewExercise] = useState<string>(
    () => builder.blocks[0]?.items?.[0] || EXERCISE_LIBRARY[0]!.name,
  )
  const [customEx, setCustomEx] = useState({ name: '', sets: '4', reps: '10', rest: '75s' })

  // Diet food / recipe picker state
  const [dietPickerTab, setDietPickerTab] = useState<'foods' | 'recipes'>('foods')
  const [foodQuery, setFoodQuery] = useState('')
  const [customMealItem, setCustomMealItem] = useState({ name: '', kcal: '', protein: '', carbs: '', fat: '' })

  const filteredExercises = useMemo(() => searchExercises(exQuery, muscleFilter), [exQuery, muscleFilter])
  const pickerFoods = useMemo(
    () => searchIndianFoods(foodQuery, builder.diet_type === 'non_veg' ? 'all' : builder.diet_type).slice(0, 14),
    [builder.diet_type, foodQuery],
  )
  const pickerRecipes = useMemo(() => {
    const q = foodQuery.trim().toLowerCase()
    return INDIAN_RECIPES.filter((r) => {
      if (builder.diet_type === 'veg' || builder.diet_type === 'budget_desi') {
        if (r.dietType !== 'veg' && r.dietType !== 'budget_desi') return false
      }
      if (!q) return true
      return r.title.toLowerCase().includes(q) || r.hindiTitle.includes(q) || r.mealTag.toLowerCase().includes(q)
    })
  }, [builder.diet_type, foodQuery])

  const builderTotals = useMemo(() => sumScheduleMacros(builder.blocks), [builder.blocks])
  const safeIdx = Math.max(0, Math.min(activeBlockIdx, Math.max(0, builder.blocks.length - 1)))
  const activeBlock = builder.blocks[safeIdx]
  const previewDetail = useMemo(() => inferExerciseDetails(previewExercise), [previewExercise])

  const updateBlock = (idx: number, patch: Partial<ProgramBlock>) => {
    setBuilder((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b, i) => (i === idx ? { ...b, ...patch } : b)),
    }))
  }

  const addBlock = () => {
    if (builder.blocks.length >= DB_LIMITS.scheduleBlocksPerPlan) {
      toast.error(`Max ${DB_LIMITS.scheduleBlocksPerPlan} blocks per plan to keep plans crisp & DB storage lean`)
      return
    }
    setBuilder((prev) => {
      if (prev.blocks.length >= DB_LIMITS.scheduleBlocksPerPlan) return prev
      const nextNum = prev.blocks.length + 1
      const nextBlock: ProgramBlock =
        prev.kind === 'diet'
          ? { label: `Meal ${nextNum} · 4:30 PM`, time: '4:30 PM', kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0, items: [] }
          : { label: `Day ${nextNum} · Training`, focus: 'Full Body / Weak Points', est_mins: 55, items: [] }
      setActiveBlockIdx(prev.blocks.length)
      return { ...prev, blocks: [...prev.blocks, nextBlock] }
    })
  }

  const removeBlock = (idx: number) => {
    setBuilder((prev) => {
      if (prev.blocks.length <= 1) return prev
      const next = prev.blocks.filter((_, i) => i !== idx)
      setActiveBlockIdx((curr) => Math.max(0, Math.min(curr, next.length - 1)))
      return { ...prev, blocks: next }
    })
  }

  const addCatalogExercise = (ex: ExerciseCatalogItem) => {
    if (!activeBlock) return
    const line = formatExerciseLine({
      name: ex.name,
      sets: ex.defaultSets,
      reps: ex.defaultReps,
      rest: ex.defaultRest,
    })
    updateBlock(safeIdx, { items: [...(activeBlock.items ?? []), line] })
    setPreviewExercise(line)
    toast.success(`Added ${ex.name} to ${activeBlock.label}`)
  }

  const addCustomExercise = () => {
    if (!activeBlock) return
    const name = customEx.name.trim()
    if (name.length < 2) {
      toast.error('Enter an exercise or walking activity name')
      return
    }
    const line = formatExerciseLine({
      name,
      sets: customEx.sets.trim(),
      reps: customEx.reps.trim() || '10',
      rest: customEx.rest.trim(),
    })
    updateBlock(safeIdx, { items: [...(activeBlock.items ?? []), line] })
    setPreviewExercise(line)
    setCustomEx({ name: '', sets: '4', reps: '10', rest: '75s' })
  }

  const removeItemFromBlock = (itemIdx: number) => {
    if (!activeBlock) return
    updateBlock(safeIdx, { items: (activeBlock.items ?? []).filter((_, i) => i !== itemIdx) })
  }

  const insertIndianFoodIntoBlock = (food: IndianFoodItem) => {
    if (!activeBlock) return
    const line = `${food.name} (${food.serving} · ${food.kcal} kcal · ${food.protein_g}g P)`
    updateBlock(safeIdx, {
      items: [...(activeBlock.items ?? []), line],
      kcal: Math.round((activeBlock.kcal ?? 0) + food.kcal),
      protein_g: Math.round((activeBlock.protein_g ?? 0) + food.protein_g),
      carbs_g: Math.round((activeBlock.carbs_g ?? 0) + food.carbs_g),
      fat_g: Math.round((activeBlock.fat_g ?? 0) + food.fat_g),
    })
  }

  const insertRecipeIntoBlock = (recipe: IndianRecipe) => {
    if (!activeBlock) return
    const line = `Recipe: ${recipe.title} (${recipe.servings} · ${recipe.kcal} kcal · ${recipe.protein_g}g P · ₹${recipe.approxInr})`
    updateBlock(safeIdx, {
      items: [...(activeBlock.items ?? []), line],
      kcal: Math.round((activeBlock.kcal ?? 0) + recipe.kcal),
      protein_g: Math.round((activeBlock.protein_g ?? 0) + recipe.protein_g),
      carbs_g: Math.round((activeBlock.carbs_g ?? 0) + recipe.carbs_g),
      fat_g: Math.round((activeBlock.fat_g ?? 0) + recipe.fat_g),
      tip: activeBlock.tip || recipe.coachTip,
    })
    toast.success(`Attached "${recipe.title}" recipe`)
  }

  const addCustomDishToBlock = () => {
    if (!activeBlock) return
    const name = customMealItem.name.trim()
    if (name.length < 2) {
      toast.error('Enter dish name')
      return
    }
    const kcal = Math.max(0, Number(customMealItem.kcal) || 0)
    const prot = Math.max(0, Number(customMealItem.protein) || 0)
    const carbs = Math.max(0, Number(customMealItem.carbs) || 0)
    const fat = Math.max(0, Number(customMealItem.fat) || 0)
    const suffix = kcal > 0 ? ` (${kcal} kcal · ${prot}g P)` : ''
    updateBlock(safeIdx, {
      items: [...(activeBlock.items ?? []), `${name}${suffix}`],
      kcal: Math.round((activeBlock.kcal ?? 0) + kcal),
      protein_g: Math.round((activeBlock.protein_g ?? 0) + prot),
      carbs_g: Math.round((activeBlock.carbs_g ?? 0) + carbs),
      fat_g: Math.round((activeBlock.fat_g ?? 0) + fat),
    })
    setCustomMealItem({ name: '', kcal: '', protein: '', carbs: '', fat: '' })
  }

  const handleSave = async () => {
    const title = builder.title.trim()
    if (title.length < 2 || title.length > 100) {
      toast.error('Plan title must be 2–100 characters')
      return
    }
    const err = validateSafeText(builder.summary, 300, 'Summary')
    if (err) {
      toast.error(err)
      return
    }
    const cleanBlocks = builder.blocks
      .map((b) => ({
        ...b,
        label: b.label.trim() || 'Block',
        items: (b.items ?? []).map((s) => s.trim()).filter(Boolean),
      }))
      .filter((b) => b.items.length > 0)

    if (cleanBlocks.length === 0) {
      toast.error('Add at least one meal or workout day with items')
      return
    }
    if (cleanBlocks.length > DB_LIMITS.scheduleBlocksPerPlan) {
      toast.error(`Maximum ${DB_LIMITS.scheduleBlocksPerPlan} schedule blocks allowed per plan`)
      return
    }

    const totals = sumScheduleMacros(cleanBlocks)
    const swaps = builder.swapsText.split('\n').map((l) => l.trim()).filter(Boolean)
    const guidelines = builder.guidelinesText.split('\n').map((l) => l.trim()).filter(Boolean)
    const stepsGoal = Number(builder.daily_steps_target) || undefined

    const meta: ProgramMeta =
      builder.kind === 'diet'
        ? {
            diet_type: builder.diet_type,
            target_kcal: totals.kcal || undefined,
            protein_g: totals.protein_g || undefined,
            carbs_g: totals.carbs_g || undefined,
            fat_g: totals.fat_g || undefined,
            water_l: Number(builder.water_l) || 3.5,
            budget_per_day_inr: Number(builder.budget_per_day_inr) || undefined,
            daily_steps_target: stepsGoal,
            duration_weeks: Number(builder.duration_weeks) || 8,
            swaps,
            guidelines,
          }
        : {
            split: builder.split.trim() || 'Custom Split',
            days_per_week: Number(builder.days_per_week) || cleanBlocks.length,
            session_mins: Number(builder.session_mins) || 55,
            duration_weeks: Number(builder.duration_weeks) || 8,
            est_burn_kcal: Number(builder.est_burn_kcal) || 400,
            daily_steps_target: stepsGoal,
            progression_rule: builder.progression_rule.trim() || undefined,
            guidelines,
          }

    await onSubmit({
      kind: builder.kind,
      title,
      goal: builder.goal,
      level: builder.level,
      summary: builder.summary.trim(),
      schedule: cleanBlocks,
      meta,
      trainerId: builder.trainerId || null,
      notes: builder.notes.trim() || null,
      saveAsTemplate: builder.saveAsTemplate,
      replaceOldest,
    })
  }

  const isDiet = builder.kind === 'diet'
  const memberKindCount = memberPlanCounts ? (isDiet ? memberPlanCounts.diet : memberPlanCounts.workout) : 0
  const memberKindLimit = memberPlanLimitForKind(builder.kind)
  const atMemberPlanLimit = Boolean(memberName && memberKindCount >= memberKindLimit)
  const dialogKicker = memberName
    ? `Custom Plan for ${memberName}`
    : editingTemplate && !duplicate
      ? 'Edit Program Template'
      : 'Visual Plan Studio'

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      kicker={dialogKicker}
      title={isDiet ? 'Custom Indian Diet & Recipe Builder' : 'Custom Workout & 3D Exercise Builder'}
      width="max-w-5xl"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={() => void handleSave()} loading={saving}>
            {memberName
              ? `Assign Custom ${isDiet ? 'Diet' : 'Workout'}`
              : editingTemplate && !duplicate
                ? 'Save Plan'
                : 'Create Structured Plan'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {/* Kind Switcher + 1-Click Quick-Start Presets (when creating fresh) */}
        {!editingTemplate && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex w-fit gap-1 rounded-xl border border-line-soft bg-coal p-1">
              <button
                type="button"
                onClick={() => setBuilder(emptyBuilder('workout', memberName))}
                className={cn(
                  'flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors',
                  !isDiet ? 'bg-primary text-white' : 'text-mute hover:text-white',
                )}
              >
                <Dumbbell className="size-3.5" />
                Custom Workout
              </button>
              <button
                type="button"
                onClick={() => setBuilder(emptyBuilder('diet', memberName))}
                className={cn(
                  'flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors',
                  isDiet ? 'bg-primary text-white' : 'text-mute hover:text-white',
                )}
              >
                <Salad className="size-3.5" />
                Custom Indian Diet
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[10px] text-dim uppercase">Quick Start:</span>
              {isDiet ? (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setBuilder((b) => ({
                        ...b,
                        title: memberName ? `${memberName.split(' ')[0]}'s Veg Fat Loss (1650 kcal)` : 'Custom Veg Fat Loss (1650 kcal)',
                        goal: 'fat_loss',
                        diet_type: 'veg',
                        budget_per_day_inr: '140',
                        daily_steps_target: '10000',
                      }))
                    }
                    className="cursor-pointer rounded-lg border border-line-soft bg-ink/80 px-2.5 py-1 font-mono text-[10.5px] text-silver hover:border-lime/50 hover:text-white"
                  >
                    1650 kcal Veg Cut
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setBuilder((b) => ({
                        ...b,
                        title: memberName ? `${memberName.split(' ')[0]}'s Desi Budget Bulk (2450 kcal)` : 'Custom Desi Budget Bulk (2450 kcal)',
                        goal: 'muscle_gain',
                        diet_type: 'budget_desi',
                        budget_per_day_inr: '125',
                        daily_steps_target: '8000',
                      }))
                    }
                    className="cursor-pointer rounded-lg border border-line-soft bg-ink/80 px-2.5 py-1 font-mono text-[10.5px] text-silver hover:border-lime/50 hover:text-white"
                  >
                    Desi Budget Bulk
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setBuilder((b) => ({
                        ...b,
                        title: memberName ? `${memberName.split(' ')[0]}'s 4-Day Fat-Loss + 10k Steps` : '4-Day Fat-Loss + 10k Steps',
                        goal: 'fat_loss',
                        split: 'Upper / Lower + Walk',
                        days_per_week: '4',
                        daily_steps_target: '10000',
                      }))
                    }
                    className="cursor-pointer rounded-lg border border-line-soft bg-ink/80 px-2.5 py-1 font-mono text-[10.5px] text-silver hover:border-primary/50 hover:text-white"
                  >
                    Fat Loss + 10k Steps
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setBuilder((b) => ({
                        ...b,
                        title: memberName ? `${memberName.split(' ')[0]}'s Strength & Hypertrophy` : 'Custom Strength & Hypertrophy',
                        goal: 'muscle_gain',
                        split: 'Push / Pull / Legs',
                        days_per_week: '5',
                        daily_steps_target: '8000',
                      }))
                    }
                    className="cursor-pointer rounded-lg border border-line-soft bg-ink/80 px-2.5 py-1 font-mono text-[10.5px] text-silver hover:border-primary/50 hover:text-white"
                  >
                    5-Day PPL Muscle
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* Top Plan Details + Live 3D Visual Stage */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.95fr)]">
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Plan Title *">
                <Input
                  value={builder.title}
                  onChange={(e) => setBuilder((b) => ({ ...b, title: e.target.value }))}
                  placeholder={isDiet ? 'e.g. Custom 1800 kcal Veg Fat Loss' : 'e.g. Custom 4-Day Hypertrophy + Walk'}
                />
              </Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Level">
                  <NativeSelect
                    value={builder.level}
                    onChange={(e) => setBuilder((b) => ({ ...b, level: e.target.value as ProgramLevel }))}
                  >
                    <option value="beginner">Basic / Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                  </NativeSelect>
                </Field>
                <Field label="Goal">
                  <NativeSelect
                    value={builder.goal}
                    onChange={(e) => setBuilder((b) => ({ ...b, goal: e.target.value as FitnessGoal }))}
                  >
                    <option value="fat_loss">Fat Loss</option>
                    <option value="muscle_gain">Muscle Gain</option>
                    <option value="strength">Strength</option>
                    <option value="general">General Fitness</option>
                  </NativeSelect>
                </Field>
              </div>
            </div>

            <Field label="Plan Summary">
              <Input
                value={builder.summary}
                onChange={(e) => setBuilder((b) => ({ ...b, summary: e.target.value }))}
                placeholder="Who is this plan built for, key focus, home/gym notes..."
              />
            </Field>

            {isDiet ? (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <Field label="Indian Diet Type">
                  <NativeSelect
                    value={builder.diet_type}
                    onChange={(e) => setBuilder((b) => ({ ...b, diet_type: e.target.value as DietType }))}
                  >
                    <option value="veg">Pure Veg</option>
                    <option value="budget_desi">Desi Budget Veg</option>
                    <option value="eggetarian">Eggetarian</option>
                    <option value="non_veg">Non-Veg Desi</option>
                  </NativeSelect>
                </Field>
                <Field label="Water (L/day)">
                  <Input
                    inputMode="decimal"
                    value={builder.water_l}
                    onChange={(e) => setBuilder((b) => ({ ...b, water_l: e.target.value }))}
                    className="num font-mono"
                  />
                </Field>
                <Field label="Est. ₹ / Day">
                  <Input
                    inputMode="numeric"
                    value={builder.budget_per_day_inr}
                    onChange={(e) => setBuilder((b) => ({ ...b, budget_per_day_inr: e.target.value }))}
                    className="num font-mono"
                  />
                </Field>
                <Field label="Daily Steps Goal">
                  <Input
                    inputMode="numeric"
                    value={builder.daily_steps_target}
                    onChange={(e) => setBuilder((b) => ({ ...b, daily_steps_target: e.target.value }))}
                    className="num font-mono"
                    placeholder="8000"
                  />
                </Field>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                <Field label="Split Name" className="col-span-2 sm:col-span-2">
                  <Input
                    value={builder.split}
                    onChange={(e) => setBuilder((b) => ({ ...b, split: e.target.value }))}
                    placeholder="Upper/Lower, PPL..."
                  />
                </Field>
                <Field label="Days/Wk">
                  <Input
                    inputMode="numeric"
                    value={builder.days_per_week}
                    onChange={(e) => setBuilder((b) => ({ ...b, days_per_week: e.target.value }))}
                    className="num font-mono"
                  />
                </Field>
                <Field label="Mins">
                  <Input
                    inputMode="numeric"
                    value={builder.session_mins}
                    onChange={(e) => setBuilder((b) => ({ ...b, session_mins: e.target.value }))}
                    className="num font-mono"
                  />
                </Field>
                <Field label="Steps / Day">
                  <Input
                    inputMode="numeric"
                    value={builder.daily_steps_target}
                    onChange={(e) => setBuilder((b) => ({ ...b, daily_steps_target: e.target.value }))}
                    className="num font-mono"
                    placeholder="8000"
                  />
                </Field>
              </div>
            )}

            {memberName && (
              <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-line-soft bg-ink/50 p-3 sm:grid-cols-2">
                <Field label="Assigned Trainer (optional)">
                  <NativeSelect
                    value={builder.trainerId}
                    onChange={(e) => setBuilder((b) => ({ ...b, trainerId: e.target.value }))}
                  >
                    <option value="">No specific trainer</option>
                    {trainers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.full_name} · {t.specialty}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
                <Field label="Personal Note for Member">
                  <Input
                    value={builder.notes}
                    onChange={(e) => setBuilder((b) => ({ ...b, notes: e.target.value }))}
                    placeholder="Knee friendly, post-dinner 15 min walk..."
                  />
                </Field>
                <label className="flex cursor-pointer items-center gap-2 text-xs text-silver sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={builder.saveAsTemplate}
                    onChange={(e) => setBuilder((b) => ({ ...b, saveAsTemplate: e.target.checked }))}
                    className="size-4 accent-primary"
                  />
                  Also save a copy in Club Program Templates so you can reuse it for other members
                </label>
              </div>
            )}
          </div>

          {/* Live 3D Visual Preview (Exercise Animator OR 3D Indian Macro Thali) */}
          {open &&
            (isDiet ? (
              <Diet3DPlate
                compact
                title={builder.title.trim() || 'Live Custom Indian Plate'}
                dietType={builder.diet_type}
                kcal={builderTotals.kcal}
                proteinG={builderTotals.protein_g}
                carbsG={builderTotals.carbs_g}
                fatG={builderTotals.fat_g}
                waterL={Number(builder.water_l) || 3.5}
                budgetInr={Number(builder.budget_per_day_inr) || undefined}
              />
            ) : (
              <Exercise3DViewer
                compact
                modelId={previewDetail.modelId}
                animation={previewDetail.anim}
                videoUrl={previewDetail.videoUrl}
                videoCredit={previewDetail.videoCredit}
                title={previewDetail.title}
                muscleGroup={previewDetail.muscleGroup}
                equipment={previewDetail.equipment}
                cue={previewDetail.cue}
                fallbackImage={previewDetail.thumbUrl}
              />
            ))}
        </div>

        {/* Visual Day / Meal Tabs */}
        <div className="rounded-xl border border-line bg-ink/70 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {builder.blocks.map((blk, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setActiveBlockIdx(i)}
                  className={cn(
                    'flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors',
                    safeIdx === i
                      ? 'border-primary bg-primary/20 text-white'
                      : 'border-line-soft bg-coal text-mute hover:text-silver',
                  )}
                >
                  <span>{blk.label || `${isDiet ? 'Meal' : 'Day'} ${i + 1}`}</span>
                  <span className="rounded bg-ink/80 px-1 font-mono text-[10px] text-silver">
                    {(blk.items ?? []).length}
                  </span>
                </button>
              ))}
              <Button
                size="sm"
                variant="outline"
                onClick={addBlock}
                disabled={builder.blocks.length >= DB_LIMITS.scheduleBlocksPerPlan}
              >
                <Plus className="size-3.5" />
                Add {isDiet ? 'Meal' : 'Workout Day'} ({builder.blocks.length}/{DB_LIMITS.scheduleBlocksPerPlan})
              </Button>
            </div>
            {builder.blocks.length > 1 && (
              <Button size="sm" variant="ghost" className="text-dim hover:text-ember" onClick={() => removeBlock(safeIdx)}>
                <Trash2 className="size-3.5" />
                Remove {isDiet ? 'Meal' : 'Day'}
              </Button>
            )}
          </div>

          {activeBlock && (
            <div className="mt-3.5 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
              {/* Left Column: Current Day/Meal Details & Structured Items */}
              <div className="flex flex-col gap-3 rounded-xl border border-line-soft bg-coal/55 p-3">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Field label={isDiet ? 'Meal Slot & Time' : 'Day Title'}>
                    <Input
                      value={activeBlock.label}
                      onChange={(e) => updateBlock(safeIdx, { label: e.target.value })}
                    />
                  </Field>
                  {isDiet ? (
                    <Field label="Coach Meal Tip">
                      <Input
                        value={activeBlock.tip ?? ''}
                        onChange={(e) => updateBlock(safeIdx, { tip: e.target.value })}
                        placeholder="e.g. 1 tsp ghee max, eat salad first"
                      />
                    </Field>
                  ) : (
                    <Field label="Muscle Focus">
                      <Input
                        value={activeBlock.focus ?? ''}
                        onChange={(e) => updateBlock(safeIdx, { focus: e.target.value })}
                        placeholder="Chest, Shoulders & Triceps"
                      />
                    </Field>
                  )}
                </div>

                {isDiet ? (
                  <div className="grid grid-cols-4 gap-2">
                    <Field label="Kcal">
                      <Input
                        inputMode="numeric"
                        value={String(activeBlock.kcal ?? 0)}
                        onChange={(e) => updateBlock(safeIdx, { kcal: Number(e.target.value.replace(/[^\d]/g, '')) || 0 })}
                        className="num font-mono text-xs"
                      />
                    </Field>
                    <Field label="Protein (g)">
                      <Input
                        inputMode="numeric"
                        value={String(activeBlock.protein_g ?? 0)}
                        onChange={(e) => updateBlock(safeIdx, { protein_g: Number(e.target.value.replace(/[^\d]/g, '')) || 0 })}
                        className="num font-mono text-xs"
                      />
                    </Field>
                    <Field label="Carbs (g)">
                      <Input
                        inputMode="numeric"
                        value={String(activeBlock.carbs_g ?? 0)}
                        onChange={(e) => updateBlock(safeIdx, { carbs_g: Number(e.target.value.replace(/[^\d]/g, '')) || 0 })}
                        className="num font-mono text-xs"
                      />
                    </Field>
                    <Field label="Fat (g)">
                      <Input
                        inputMode="numeric"
                        value={String(activeBlock.fat_g ?? 0)}
                        onChange={(e) => updateBlock(safeIdx, { fat_g: Number(e.target.value.replace(/[^\d]/g, '')) || 0 })}
                        className="num font-mono text-xs"
                      />
                    </Field>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <Field label="Warm-Up">
                      <Input
                        value={activeBlock.warmup ?? ''}
                        onChange={(e) => updateBlock(safeIdx, { warmup: e.target.value })}
                        placeholder="5 min walk + joint mobility"
                      />
                    </Field>
                    <Field label="Walking / Cardio Finisher">
                      <Input
                        value={activeBlock.cardio ?? ''}
                        onChange={(e) => updateBlock(safeIdx, { cardio: e.target.value })}
                        placeholder="15 min incline walk (12-3-30)"
                      />
                    </Field>
                  </div>
                )}

                {/* Added Items List (Click workout item to animate in 3D!) */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between font-mono text-[10.5px] tracking-wider text-ember uppercase">
                    <span>
                      {isDiet ? `Foods & Recipes in ${activeBlock.label}` : `Exercises in ${activeBlock.label}`}
                    </span>
                    <span className="text-dim">{(activeBlock.items ?? []).length} items</span>
                  </div>
                  {(activeBlock.items ?? []).length === 0 ? (
                    <div className="rounded-lg border border-dashed border-line-soft bg-ink/50 px-3 py-5 text-center text-xs text-mute">
                      {isDiet
                        ? 'Tap any Indian food or recipe on the right to add it here.'
                        : 'Tap any exercise on the right (or add custom below) to build this day.'}
                    </div>
                  ) : (
                    <ul className="flex max-h-[210px] flex-col gap-1.5 overflow-y-auto pr-1">
                      {(activeBlock.items ?? []).map((item, idx) => (
                        <li
                          key={`${item}-${idx}`}
                          className="flex items-center justify-between gap-2 rounded-lg border border-line-soft bg-ink/80 px-2.5 py-2 text-xs text-white"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              if (!isDiet) setPreviewExercise(item)
                            }}
                            className={cn(
                              'flex min-w-0 flex-1 items-center gap-1.5 text-left',
                              !isDiet && 'cursor-pointer hover:text-ember',
                            )}
                          >
                            {!isDiet && <Sparkles className="size-3 shrink-0 text-ember" />}
                            <span className="truncate">{item}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => removeItemFromBlock(idx)}
                            aria-label="Remove item"
                            className="cursor-pointer rounded p-1 text-dim hover:text-ember"
                          >
                            <X className="size-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Add Custom Exercise / Custom Dish inline row */}
                {isDiet ? (
                  <div className="rounded-lg border border-line-soft bg-ink/60 p-2.5">
                    <div className="mb-1.5 font-mono text-[10px] font-semibold text-mute uppercase">
                      + Add Custom Homemade Dish
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-6">
                      <Input
                        value={customMealItem.name}
                        onChange={(e) => setCustomMealItem((c) => ({ ...c, name: e.target.value }))}
                        placeholder="e.g. 2 Besan Roti + Bhindi"
                        className="col-span-2 h-8 text-xs sm:col-span-3"
                      />
                      <Input
                        inputMode="numeric"
                        value={customMealItem.kcal}
                        onChange={(e) => setCustomMealItem((c) => ({ ...c, kcal: e.target.value }))}
                        placeholder="kcal"
                        className="num h-8 font-mono text-xs"
                      />
                      <Input
                        inputMode="numeric"
                        value={customMealItem.protein}
                        onChange={(e) => setCustomMealItem((c) => ({ ...c, protein: e.target.value }))}
                        placeholder="Prot g"
                        className="num h-8 font-mono text-xs"
                      />
                      <Button size="sm" className="h-8" onClick={addCustomDishToBlock}>
                        <Plus className="size-3.5" />
                        Add
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-lg border border-line-soft bg-ink/60 p-2.5">
                    <div className="mb-1.5 font-mono text-[10px] font-semibold text-mute uppercase">
                      + Add Custom Exercise or Walk
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-6">
                      <Input
                        value={customEx.name}
                        onChange={(e) => setCustomEx((c) => ({ ...c, name: e.target.value }))}
                        placeholder="Exercise / walk name"
                        className="col-span-2 h-8 text-xs sm:col-span-3"
                      />
                      <Input
                        value={customEx.sets}
                        onChange={(e) => setCustomEx((c) => ({ ...c, sets: e.target.value }))}
                        placeholder="Sets"
                        className="num h-8 font-mono text-xs"
                      />
                      <Input
                        value={customEx.reps}
                        onChange={(e) => setCustomEx((c) => ({ ...c, reps: e.target.value }))}
                        placeholder="Reps/Min"
                        className="num h-8 font-mono text-xs"
                      />
                      <Button size="sm" className="h-8" onClick={addCustomExercise}>
                        <Plus className="size-3.5" />
                        Add
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              {/* Right Column: Visual 1-Click Picker (38 Exercises OR 44 Indian Foods + 10 Recipes) */}
              {isDiet ? (
                <div className="flex flex-col gap-2.5 rounded-xl border border-line-soft bg-coal/55 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex gap-1 rounded-lg border border-line-soft bg-ink p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setDietPickerTab('foods')}
                        className={cn(
                          'cursor-pointer rounded-md px-2.5 py-1 font-semibold',
                          dietPickerTab === 'foods' ? 'bg-iron text-white' : 'text-mute hover:text-silver',
                        )}
                      >
                        44 Indian Foods
                      </button>
                      <button
                        type="button"
                        onClick={() => setDietPickerTab('recipes')}
                        className={cn(
                          'inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 font-semibold',
                          dietPickerTab === 'recipes' ? 'bg-iron text-white' : 'text-mute hover:text-silver',
                        )}
                      >
                        <ChefHat className="size-3" />
                        10 Indian Recipes
                      </button>
                    </div>
                  </div>

                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-dim" />
                    <Input
                      value={foodQuery}
                      onChange={(e) => setFoodQuery(e.target.value)}
                      placeholder={
                        dietPickerTab === 'foods'
                          ? 'Search paneer, roti, dal, soya, sattu, egg...'
                          : 'Search paneer bhurji, chilla, sattu shake, pulao...'
                      }
                      className="h-8 pl-8 text-xs"
                    />
                  </div>

                  {dietPickerTab === 'foods' ? (
                    <div className="grid max-h-[300px] grid-cols-1 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
                      {pickerFoods.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => insertIndianFoodIntoBlock(f)}
                          className="flex cursor-pointer items-center gap-2 rounded-lg border border-line-soft bg-ink/80 p-1.5 text-left transition-colors hover:border-primary/60"
                        >
                          <img
                            src={f.image}
                            alt={f.name}
                            className="size-10 shrink-0 rounded-md border border-line-soft object-cover"
                            loading="lazy"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-semibold text-white">{f.name}</div>
                            <div className="font-mono text-[10px] text-mute">
                              {f.kcal}k · <span className="text-lime">{f.protein_g}g P</span> · ₹{f.approxInr}
                            </div>
                          </div>
                          <Plus className="size-3.5 shrink-0 text-ember" />
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="flex max-h-[300px] flex-col gap-1.5 overflow-y-auto pr-1">
                      {pickerRecipes.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => insertRecipeIntoBlock(r)}
                          className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-line-soft bg-ink/80 p-2 text-left transition-colors hover:border-lime/60"
                        >
                          <img
                            src={r.image}
                            alt={r.title}
                            className="size-11 shrink-0 rounded-lg border border-line-soft object-cover"
                            loading="lazy"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-semibold text-white">{r.title}</div>
                            <div className="font-mono text-[10px] text-mute">
                              {r.mealTag} · {r.prepMins}m · <span className="text-ember">{r.kcal} kcal</span> ·{' '}
                              <span className="text-lime">{r.protein_g}g P</span> · ₹{r.approxInr}
                            </div>
                          </div>
                          <span className="inline-flex shrink-0 items-center gap-1 rounded bg-lime/15 px-2 py-1 font-mono text-[10px] font-semibold text-lime">
                            <Plus className="size-3" /> Add
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-2.5 rounded-xl border border-line-soft bg-coal/55 p-3">
                  <div className="flex flex-wrap items-center gap-1">
                    {(['all', ...MUSCLE_GROUPS] as const).map((mg) => (
                      <button
                        key={mg}
                        type="button"
                        onClick={() => setMuscleFilter(mg)}
                        className={cn(
                          'cursor-pointer rounded-md px-2 py-1 font-mono text-[10px] font-semibold transition-colors',
                          muscleFilter === mg
                            ? 'bg-primary text-white'
                            : 'bg-ink text-mute hover:text-white',
                        )}
                      >
                        {mg === 'all' ? 'All (38)' : mg === 'Walking & Cardio' ? 'Walk/Cardio' : mg}
                      </button>
                    ))}
                  </div>

                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-dim" />
                    <Input
                      value={exQuery}
                      onChange={(e) => setExQuery(e.target.value)}
                      placeholder="Search squat, bench, pulldown, walk, plank..."
                      className="h-8 pl-8 text-xs"
                    />
                  </div>

                  <div className="flex max-h-[295px] flex-col gap-1.5 overflow-y-auto pr-1">
                    {filteredExercises.map((ex) => {
                      const exThumb = inferExerciseDetails(ex.name).thumbUrl
                      return (
                        <div
                          key={ex.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-line-soft bg-ink/80 p-1.5 transition-colors hover:border-line"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewExercise(
                                formatExerciseLine({
                                  name: ex.name,
                                  sets: ex.defaultSets,
                                  reps: ex.defaultReps,
                                  rest: ex.defaultRest,
                                }),
                              )
                            }
                            className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                          >
                            <img
                              src={exThumb}
                              alt={ex.name}
                              className="size-9 shrink-0 rounded-md border border-line-soft bg-coal object-cover"
                              loading="lazy"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1 truncate text-xs font-semibold text-white">
                                <span className="truncate">{ex.name}</span>
                              </div>
                              <div className="font-mono text-[10px] text-mute">
                                {ex.muscleGroup} · {ex.defaultSets}×{ex.defaultReps} · Rest {ex.defaultRest}
                              </div>
                            </div>
                          </button>
                          <Button size="sm" variant="outline" className="h-7 shrink-0 px-2 text-[11px]" onClick={() => addCatalogExercise(ex)}>
                            <Plus className="size-3" />
                            Add
                          </Button>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Swaps / Progression & Coach Rules */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {isDiet ? (
            <Field label="Desi Local Food Swaps (one per line)">
              <Textarea
                rows={3}
                value={builder.swapsText}
                onChange={(e) => setBuilder((b) => ({ ...b, swapsText: e.target.value }))}
              />
            </Field>
          ) : (
            <Field label="Progressive Overload Rule">
              <Textarea
                rows={3}
                value={builder.progression_rule}
                onChange={(e) => setBuilder((b) => ({ ...b, progression_rule: e.target.value }))}
              />
            </Field>
          )}
          <Field label="Coach Guidelines & Walking Notes (one per line)">
            <Textarea
              rows={3}
              value={builder.guidelinesText}
              onChange={(e) => setBuilder((b) => ({ ...b, guidelinesText: e.target.value }))}
            />
          </Field>
        </div>

        {atMemberPlanLimit && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-amber/45 bg-amber/[0.08] px-3.5 py-2.5 text-xs">
            <div className="min-w-0">
              <div className="font-semibold text-white">
                {memberName} already has {memberKindCount}/{memberKindLimit} {isDiet ? 'diet' : 'workout'} plans saved
              </div>
              <div className="text-[11px] text-silver">
                Turn on to automatically replace the oldest {isDiet ? 'diet' : 'workout'} plan when saving
              </div>
            </div>
            <SquashToggle
              checked={replaceOldest}
              onChange={setReplaceOldest}
              label="Replace oldest plan automatically"
            />
          </div>
        )}
      </div>
    </Dialog>
  )
}
