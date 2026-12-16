import { useMemo, useState } from 'react'
import {
  Calculator,
  ChefHat,
  Droplets,
  Dumbbell,
  IndianRupee,
  Pencil,
  Plus,
  RotateCcw,
  Salad,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@clubs/auth/src/access'
import {
  calculateDailyNutritionTargets,
  DIET_TYPE_LABELS,
  DIET_TYPE_LABELS_HI,
  FOOD_CATEGORY_LABELS,
  FOOD_CATEGORY_LABELS_HI,
  GOAL_LABELS_HI,
  LEVEL_LABELS_HI,
  searchIndianFoods,
  sumScheduleMacros,
  type DietType,
  type FoodCategory,
  type IndianFoodItem,
} from '@config/nutritionEngine'
import {
  EXERCISE_LIBRARY,
  EXERCISE_MODELS,
  EXERCISE_VIDEOS,
  type ExerciseModelId,
  type ExerciseVideoId,
} from '@config/exerciseAndRecipeLibrary'
import type { FitnessGoal } from '@config/fitnessMath'
import { PageHeader } from '@/components/AppShell'
import { Diet3DPlate } from '@/components/Diet3DPlate'
import { Exercise3DViewer } from '@/components/Exercise3DViewer'
import {
  ExpandableSearch,
  GlideTabs,
  HoldToConfirmButton,
  MagneticButton,
  SkeletonHandoff,
  SquashToggle,
} from '@/components/interactions'
import { LangPicker } from '@/components/MessageButtons'
import { ProgramBuilderDialog, type ProgramBuilderOutput } from '@/components/ProgramBuilderDialog'
import { ProgramCard } from '@/components/ProgramCard'
import { RecipesAndWalkingHub } from '@/components/RecipesAndWalkingHub'
import { Button, Dialog, Empty, Field, Input, NativeSelect, SectionTitle, Skeleton, Stamp } from '@/components/ui'
import { getSavedMessageLang, setSavedMessageLang } from '@/lib/messaging'
import {
  useDeleteProgramTemplate,
  useDeleteTrainer,
  useProgramTemplates,
  useSaveProgramTemplate,
  useSaveTrainer,
  useTrainers,
} from '@/lib/queries'
import { validatePersonName } from '@/lib/validation'
import type { MessageLang, ProgramKind, ProgramLevel, ProgramTemplate, Trainer } from '@/lib/types'
import { cn } from '@/lib/utils'

const TRAINER_SPECIALTIES = [
  'Strength & Conditioning',
  'Fat Loss & Body Recomposition',
  'Muscle Gain & Hypertrophy',
  'Powerlifting & Barbell Form',
  'Indian Nutrition & Diet Coaching',
  'Cardio, Walking & Mobility',
  'Personal Training & Rehab',
] as const

function parseSpecialties(raw: string): string[] {
  const sep = /[·|]/.test(raw) ? /[·|]/ : /,/
  return raw
    .split(sep)
    .map((s) => s.trim())
    .filter(Boolean)
}

const SHOWCASE_MOVES: {
  id: string
  modelId: ExerciseModelId
  videoId: ExerciseVideoId
  label: string
  exId: string
  cueFallback?: string
}[] = [
  { id: 'back_squat', modelId: 'back_squat', videoId: 'back_squat', label: 'Barbell Squat', exId: 'barbell-back-squat' },
  { id: 'bench_press', modelId: 'push_up', videoId: 'bench_press', label: 'Bench Press', exId: 'bench-barbell' },
  { id: 'deadlift', modelId: 'deadlift', videoId: 'deadlift', label: 'Deadlift', exId: 'conventional-deadlift' },
  { id: 'lat_pulldown', modelId: 'bent_over_row', videoId: 'lat_pulldown', label: 'Lat Pulldown', exId: 'lat-pulldown' },
  { id: 'barbell_row', modelId: 'bent_over_row', videoId: 'bent_over_row', label: 'Barbell Row', exId: 'barbell-row' },
  { id: 'overhead_press', modelId: 'overhead_press', videoId: 'shoulder_press', label: 'Overhead Press', exId: 'standing-barbell-ohp' },
  { id: 'bicep_curl', modelId: 'bicep_curl', videoId: 'pull_ups', label: 'DB Bicep Curl', exId: 'ez-bar-curl' },
  { id: 'lunge', modelId: 'lunge', videoId: 'squat', label: 'Walking Lunges', exId: 'walking-lunges' },
  { id: 'lateral_raise', modelId: 'lateral_raise', videoId: 'shoulder_press', label: 'Lateral Raises', exId: 'db-lateral-raise' },
  { id: 'plank', modelId: 'plank', videoId: 'leg_raises', label: 'Core Plank', exId: 'forearm-plank' },
  { id: 'kb_swing', modelId: 'kettlebell_swing', videoId: 'deadlift', label: 'KB Swing', exId: 'romanian-deadlift', cueFallback: 'Hinge sharply at hips, snap glutes forward to float kettlebell to chest height with arms straight.' },
  { id: 'walk', modelId: 'walk', videoId: 'farmer_walk', label: '12-3-30 Walk', exId: 'incline-treadmill-walk' },
]

function CalorieFoodExplorer({ lang }: { lang: MessageLang }) {
  const isHi = lang === 'hi'
  const [weightKg, setWeightKg] = useState('72')
  const [heightCm, setHeightCm] = useState('173')
  const [age, setAge] = useState('26')
  const [sex, setSex] = useState<'male' | 'female'>('male')
  const [goal, setGoal] = useState<FitnessGoal>('fat_loss')
  const [daysPerWeek, setDaysPerWeek] = useState('5')

  const [foodQuery, setFoodQuery] = useState('')
  const [dietFilter, setDietFilter] = useState<'all' | DietType>('all')
  const [catFilter, setCatFilter] = useState<'all' | FoodCategory>('all')
  const [plate, setPlate] = useState<{ food: IndianFoodItem; qty: number }[]>([])

  const targets = useMemo(
    () =>
      calculateDailyNutritionTargets({
        weightKg: Number(weightKg) || 70,
        heightCm: Number(heightCm) || 170,
        age: Number(age) || 26,
        sex,
        goal,
        daysPerWeek: Number(daysPerWeek) || 4,
      }),
    [age, daysPerWeek, goal, heightCm, sex, weightKg],
  )

  const foods = useMemo(() => searchIndianFoods(foodQuery, dietFilter, catFilter), [catFilter, dietFilter, foodQuery])

  const plateTotals = useMemo(
    () =>
      plate.reduce(
        (acc, p) => ({
          kcal: acc.kcal + Math.round(p.food.kcal * p.qty),
          protein: acc.protein + Math.round(p.food.protein_g * p.qty),
          carbs: acc.carbs + Math.round(p.food.carbs_g * p.qty),
          fat: acc.fat + Math.round(p.food.fat_g * p.qty),
          inr: acc.inr + Math.round(p.food.approxInr * p.qty),
        }),
        { kcal: 0, protein: 0, carbs: 0, fat: 0, inr: 0 },
      ),
    [plate],
  )

  const addToPlate = (food: IndianFoodItem) => {
    setPlate((prev) => {
      const idx = prev.findIndex((p) => p.food.id === food.id)
      if (idx >= 0) {
        return prev.map((p, i) => (i === idx ? { ...p, qty: Math.min(10, p.qty + 1) } : p))
      }
      return [...prev, { food, qty: 1 }]
    })
  }

  return (
    <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <div className="flex flex-col gap-4">
        <section className="panel p-4 sm:p-5">
          <SectionTitle>Member Calorie &amp; Macro Calculator</SectionTitle>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Field label="Weight (kg)">
              <Input inputMode="decimal" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} className="num font-mono" />
            </Field>
            <Field label="Height (cm)">
              <Input inputMode="decimal" value={heightCm} onChange={(e) => setHeightCm(e.target.value)} className="num font-mono" />
            </Field>
            <Field label="Age">
              <Input inputMode="numeric" value={age} onChange={(e) => setAge(e.target.value)} className="num font-mono" />
            </Field>
            <Field label="Sex">
              <NativeSelect value={sex} onChange={(e) => setSex(e.target.value as 'male' | 'female')}>
                <option value="male">Male</option>
                <option value="female">Female</option>
              </NativeSelect>
            </Field>
            <Field label="Goal">
              <NativeSelect value={goal} onChange={(e) => setGoal(e.target.value as FitnessGoal)}>
                <option value="fat_loss">Fat Loss (−450 kcal)</option>
                <option value="muscle_gain">Muscle Gain (+300 kcal)</option>
                <option value="strength">Strength (+150 kcal)</option>
                <option value="general">Maintenance / Recomp</option>
              </NativeSelect>
            </Field>
            <Field label="Gym Days / Wk">
              <NativeSelect value={daysPerWeek} onChange={(e) => setDaysPerWeek(e.target.value)}>
                {[2, 3, 4, 5, 6, 7].map((d) => (
                  <option key={d} value={String(d)}>
                    {d} days / week
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <div className="rounded-xl border border-primary/40 bg-primary/10 p-3">
              <div className="label-caps">Daily Target</div>
              <div className="num mt-1 font-display text-2xl font-bold text-white">{targets.target_kcal} kcal</div>
              <div className="font-mono text-[10.5px] text-silver">TDEE {targets.tdee} · BMR {targets.bmr}</div>
            </div>
            <div className="rounded-xl border border-lime/35 bg-lime/[0.08] p-3">
              <div className="label-caps">Protein</div>
              <div className="num mt-1 font-display text-2xl font-bold text-lime">{targets.target_protein_g}g</div>
              <div className="font-mono text-[10.5px] text-silver">Build &amp; retain muscle</div>
            </div>
            <div className="rounded-xl border border-line-soft bg-ink/70 p-3">
              <div className="label-caps">Carbs / Fat / Water</div>
              <div className="num mt-1 font-mono text-sm font-bold text-white">
                {targets.target_carbs_g}g C · {targets.target_fat_g}g F
              </div>
              <div className="mt-0.5 flex items-center gap-1 font-mono text-[11px] text-sky">
                <Droplets className="size-3" />
                {targets.target_water_l} L water/day
              </div>
            </div>
          </div>
        </section>

        <section className="panel p-4 sm:p-5">
          <SectionTitle
            action={
              plate.length > 0 ? (
                <Button size="sm" variant="ghost" onClick={() => setPlate([])}>
                  Clear
                </Button>
              ) : null
            }
          >
            Test Desi Meal Plate
          </SectionTitle>
          <p className="mt-1 text-xs text-mute">
            Tap any local Indian food on the right to see exact calories, protein &amp; daily ₹ budget against this target.
          </p>

          <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-line-soft bg-ink/70 p-2.5 text-center sm:grid-cols-4">
            <div>
              <div className="font-mono text-[10px] text-dim uppercase">{isHi ? 'कैलोरी' : 'Kcal'}</div>
              <div className="num font-mono text-sm font-bold text-ember">
                {plateTotals.kcal} / {targets.target_kcal}
              </div>
            </div>
            <div>
              <div className="font-mono text-[10px] text-dim uppercase">{isHi ? 'प्रोटीन' : 'Protein'}</div>
              <div className="num font-mono text-sm font-bold text-lime">
                {plateTotals.protein}g / {targets.target_protein_g}g
              </div>
            </div>
            <div>
              <div className="font-mono text-[10px] text-dim uppercase">{isHi ? 'कार्ब्स / फैट' : 'Carbs / Fat'}</div>
              <div className="num font-mono text-xs font-semibold text-silver">
                {plateTotals.carbs}g / {plateTotals.fat}g
              </div>
            </div>
            <div>
              <div className="font-mono text-[10px] text-dim uppercase">{isHi ? 'खर्च' : 'Est. Cost'}</div>
              <div className="num font-mono text-sm font-bold text-amber">₹{plateTotals.inr}</div>
            </div>
          </div>

          {plate.length === 0 ? (
            <p className="mt-3 text-center text-xs text-dim">No foods added yet — click + on any Indian food item.</p>
          ) : (
            <ul className="mt-3 flex flex-col gap-1.5">
              {plate.map(({ food, qty }) => (
                <li
                  key={food.id}
                  className="flex items-center justify-between gap-2.5 rounded-xl border border-line-soft bg-ink/60 px-2.5 py-2 text-xs"
                >
                  <img
                    src={food.image}
                    alt={food.name}
                    className="size-10 shrink-0 rounded-lg border border-line-soft object-cover"
                    loading="lazy"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-white">
                      {food.name} <span className="font-mono text-ember">×{qty}</span>
                    </div>
                    <div className="font-mono text-[10.5px] text-mute">
                      {Math.round(food.kcal * qty)} kcal · {Math.round(food.protein_g * qty)}g P · ₹{Math.round(food.approxInr * qty)}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setPlate((prev) =>
                          prev
                            .map((p) => (p.food.id === food.id ? { ...p, qty: p.qty - 1 } : p))
                            .filter((p) => p.qty > 0),
                        )
                      }
                      className="grid size-6 cursor-pointer place-items-center rounded bg-coal text-silver hover:text-white"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      onClick={() => addToPlate(food)}
                      className="grid size-6 cursor-pointer place-items-center rounded bg-coal text-silver hover:text-white"
                    >
                      +
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="panel flex flex-col gap-3 p-4 sm:p-5">
        <SectionTitle action={<span className="font-mono text-xs text-mute">{foods.length} Indian foods</span>}>
          Indian Local Food Database
        </SectionTitle>
        <div className="flex flex-wrap items-center gap-2">
          <ExpandableSearch
            defaultExpanded
            value={foodQuery}
            onChange={setFoodQuery}
            placeholder="Search paneer, roti, soya, chana, sattu, anda, दही..."
            className="min-w-0 flex-1 sm:w-auto"
          />
          <NativeSelect value={dietFilter} onChange={(e) => setDietFilter(e.target.value as 'all' | DietType)} className="w-full sm:w-40">
            <option value="all">All Diets</option>
            <option value="veg">Pure Veg</option>
            <option value="eggetarian">Eggetarian</option>
            <option value="non_veg">Non-Veg</option>
          </NativeSelect>
        </div>

        {/* One-Tap Food Category Pills */}
        <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
          {(['all', ...(Object.keys(FOOD_CATEGORY_LABELS) as FoodCategory[])] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCatFilter(cat)}
              className={cn(
                'shrink-0 cursor-pointer rounded-lg border px-2.5 py-1.5 font-mono text-[10.5px] font-semibold whitespace-nowrap transition-colors',
                catFilter === cat
                  ? 'border-primary bg-primary/20 text-white'
                  : 'border-line-soft bg-ink/70 text-mute hover:text-silver',
              )}
            >
              {cat === 'all' ? (isHi ? 'सभी आइटम' : 'All Items') : isHi ? FOOD_CATEGORY_LABELS_HI[cat] : FOOD_CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>

        <div className="grid max-h-[580px] grid-cols-1 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
          {foods.map((food) => (
            <div
              key={food.id}
              className="flex items-center gap-3 rounded-xl border border-line-soft bg-ink/60 p-2.5 transition-colors hover:border-line"
            >
              <img
                src={food.image}
                alt={food.name}
                className="size-14 shrink-0 rounded-xl border border-line-soft object-cover"
                loading="lazy"
              />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-semibold text-white">
                  {isHi ? food.hindi : food.name}
                </div>
                <div className="truncate text-[11px] text-dim">
                  {isHi ? food.name : food.hindi} · {food.serving}
                </div>
                <div className="num mt-1 flex flex-wrap items-center gap-1.5 font-mono text-[10.5px]">
                  <span className="font-bold text-ember">{food.kcal} kcal</span>
                  <span className="font-bold text-lime">{food.protein_g}g P</span>
                  <span className="text-amber">{food.carbs_g}g C</span>
                  <span className="inline-flex items-center text-mute">
                    <IndianRupee className="size-2.5" />
                    {food.approxInr}
                  </span>
                </div>
              </div>
              <Button size="icon" variant="outline" className="size-8 shrink-0" aria-label={`Add ${food.name}`} onClick={() => addToPlate(food)}>
                <Plus className="size-3.5" />
              </Button>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

export default function Programs() {
  const { owner } = useAuth()
  const templates = useProgramTemplates()
  const trainers = useTrainers()
  const saveTpl = useSaveProgramTemplate()
  const delTpl = useDeleteProgramTemplate()
  const saveTrainer = useSaveTrainer()
  const delTrainer = useDeleteTrainer()

  const [tab, setTab] = useState<'diet' | 'workout' | 'recipes_walk' | 'calculator' | 'trainers'>('workout')
  const [levelFilter, setLevelFilter] = useState<'all' | ProgramLevel>('all')
  const [goalFilter, setGoalFilter] = useState<'all' | FitnessGoal>('all')
  const [dietFilter, setDietFilter] = useState<'all' | DietType>('all')
  const [filterSheetOpen, setFilterSheetOpen] = useState(false)
  const [lang, setLangState] = useState<MessageLang>(() => getSavedMessageLang())
  const setLang = (next: MessageLang) => {
    setLangState(next)
    setSavedMessageLang(next)
  }
  const isHi = lang === 'hi'
  const activeFilterCount =
    (levelFilter !== 'all' ? 1 : 0) +
    (goalFilter !== 'all' ? 1 : 0) +
    (tab === 'diet' && dietFilter !== 'all' ? 1 : 0)
  const resetFilters = () => {
    setLevelFilter('all')
    setGoalFilter('all')
    setDietFilter('all')
  }

  // Interactive 3D + Video Studio Showcase state (1 active WebGL context per tab!)
  const [showcaseId, setShowcaseId] = useState<string>('back_squat')
  const [featuredDietIdx, setFeaturedDietIdx] = useState(0)

  // Builder Dialog state
  const [builderOpen, setBuilderOpen] = useState(false)
  const [builderKind, setBuilderKind] = useState<ProgramKind>('workout')
  const [editTpl, setEditTpl] = useState<ProgramTemplate | null>(null)
  const [duplicateTpl, setDuplicateTpl] = useState(false)

  // Trainer Dialog state
  const [trOpen, setTrOpen] = useState(false)
  const [editTr, setEditTr] = useState<Trainer | null>(null)
  const [trForm, setTrForm] = useState({ full_name: '', phone: '', specialty: 'Strength & Conditioning', active: true })

  const filteredTemplates = useMemo(() => {
    if (tab !== 'workout' && tab !== 'diet') return []
    return (templates.data ?? []).filter((t) => {
      if (t.kind !== tab) return false
      if (levelFilter !== 'all' && t.level !== levelFilter) return false
      if (goalFilter !== 'all' && t.goal !== goalFilter) return false
      if (tab === 'diet' && dietFilter !== 'all' && t.meta?.diet_type !== dietFilter) return false
      return true
    })
  }, [dietFilter, goalFilter, levelFilter, tab, templates.data])

  const showcaseChoice = useMemo(
    () => SHOWCASE_MOVES.find((m) => m.id === showcaseId) ?? SHOWCASE_MOVES[0]!,
    [showcaseId],
  )
  const showcaseExercise = useMemo(
    () => EXERCISE_LIBRARY.find((e) => e.id === showcaseChoice.exId) ?? EXERCISE_LIBRARY[0]!,
    [showcaseChoice.exId],
  )
  const showcaseVideo = EXERCISE_VIDEOS[showcaseChoice.videoId]

  const featuredDiet = useMemo(() => {
    const diets = filteredTemplates.filter((t) => t.kind === 'diet')
    if (diets.length === 0) return null
    return diets[Math.min(featuredDietIdx, diets.length - 1)] ?? diets[0]!
  }, [featuredDietIdx, filteredTemplates])

  const featuredDietMacros = useMemo(() => {
    if (!featuredDiet) return { kcal: 1850, protein: 118, carbs: 210, fat: 54, water: 3.5, budget: 145 }
    const m = featuredDiet.meta ?? {}
    const s = sumScheduleMacros(featuredDiet.schedule ?? [])
    return {
      kcal: m.target_kcal || s.kcal || 1850,
      protein: m.protein_g || s.protein_g || 118,
      carbs: m.carbs_g || s.carbs_g || 210,
      fat: m.fat_g || s.fat_g || 54,
      water: m.water_l || 3.5,
      budget: m.budget_per_day_inr,
    }
  }, [featuredDiet])

  const openNewTemplate = (kind: ProgramKind) => {
    setEditTpl(null)
    setDuplicateTpl(false)
    setBuilderKind(kind)
    setBuilderOpen(true)
  }

  const openEditTemplate = (t: ProgramTemplate, duplicate = false) => {
    setEditTpl(t)
    setDuplicateTpl(duplicate)
    setBuilderKind(t.kind)
    setBuilderOpen(true)
  }

  const handleSaveTemplate = async (output: ProgramBuilderOutput) => {
    try {
      await saveTpl.mutateAsync({
        id: editTpl && !duplicateTpl ? editTpl.id : undefined,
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
      toast.success(editTpl && !duplicateTpl ? 'Plan updated' : 'Custom structured plan created!')
      setBuilderOpen(false)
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
        kicker={isHi ? 'वीडियो व 3D लैब · इंडियन डाइट · रेसिपी व वॉकिंग' : 'Video & 3D Lab · Indian Diets · Recipes & Walking'}
        title={isHi ? 'प्रोग्राम्स व डाइट' : 'Programs & Diets'}
        actions={
          tab === 'trainers' ? (
            owner ? (
              <MagneticButton
                className="w-full sm:w-auto"
                onClick={() => {
                  setEditTr(null)
                  setTrForm({ full_name: '', phone: '', specialty: 'Strength & Conditioning', active: true })
                  setTrOpen(true)
                }}
              >
                <Plus className="size-4" />
                {isHi ? 'नया ट्रेनर जोड़ें' : 'Add Trainer'}
              </MagneticButton>
            ) : null
          ) : (
            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
              <Button variant="outline" size="sm" className="sm:h-10 sm:px-4 sm:text-sm" onClick={() => openNewTemplate('workout')}>
                <Dumbbell className="size-4 shrink-0" />
                <span className="truncate">{isHi ? 'नया वर्कआउट' : 'Custom Workout'}</span>
              </Button>
              <MagneticButton size="sm" className="sm:h-10 sm:px-4 sm:text-sm" onClick={() => openNewTemplate('diet')}>
                <Salad className="size-4 shrink-0" />
                <span className="truncate">{isHi ? 'नई डाइट' : 'Custom Diet'}</span>
              </MagneticButton>
            </div>
          )
        }
      />

      {/* Row 1: Primary Studio Glide Tabs + Live EN/Hindi Toggle */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <GlideTabs
          value={tab}
          onChange={setTab}
          items={[
            { id: 'workout', label: <><Dumbbell className="size-3.5 shrink-0" /><span>{isHi ? 'वर्कआउट' : 'Workouts'}</span></> },
            { id: 'diet', label: <><Salad className="size-3.5 shrink-0" /><span>{isHi ? 'इंडियन डाइट' : 'Indian Diets'}</span></> },
            { id: 'recipes_walk', label: <><ChefHat className="size-3.5 shrink-0" /><span>{isHi ? 'रेसिपी व वॉक' : 'Recipes & Walking'}</span></> },
            { id: 'calculator', label: <><Calculator className="size-3.5 shrink-0" /><span>{isHi ? 'कैलोरी लैब' : 'Calorie & Food Lab'}</span></> },
            { id: 'trainers', label: <><Users className="size-3.5 shrink-0" /><span>{isHi ? 'ट्रेनर्स' : 'Trainers'}</span></> },
          ]}
        />

        <div className="flex items-center justify-between gap-2 sm:justify-end">
          <span className="font-mono text-[10.5px] text-mute sm:hidden">
            {isHi ? 'भाषा चुनें' : 'Display & PDF Language'}
          </span>
          <LangPicker value={lang} onChange={setLang} />
        </div>
      </div>

      {/* Row 2: Dedicated Clean Filter Bar for Workouts & Indian Diets (zero jagged wrapping!) */}
      {(tab === 'diet' || tab === 'workout') && (
        <div className="mt-3 flex flex-col gap-2 rounded-xl border border-line-soft bg-coal/80 p-2.5 sm:flex-row sm:items-center sm:justify-between">
          {/* Mobile: Quick Filter Sheet trigger + swipeable Level/Diet pills */}
          <div className="flex items-center gap-2 sm:hidden">
            <button
              type="button"
              onClick={() => setFilterSheetOpen(true)}
              className={cn(
                'inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors',
                activeFilterCount > 0
                  ? 'border-primary/60 bg-primary/15 text-white'
                  : 'border-line bg-ink/80 text-silver',
              )}
            >
              <SlidersHorizontal className="size-3.5 text-ember" />
              {isHi ? 'फ़िल्टर' : 'Filters'}
              {activeFilterCount > 0 && (
                <span className="num grid size-4 place-items-center rounded-full bg-primary font-mono text-[10px] font-bold text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>

            <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
              {tab === 'diet'
                ? (['all', 'veg', 'budget_desi', 'eggetarian', 'non_veg'] as const).map((dt) => (
                    <button
                      key={dt}
                      type="button"
                      onClick={() => setDietFilter(dt)}
                      className={cn(
                        'h-8 shrink-0 cursor-pointer rounded-lg border px-2.5 text-[11.5px] font-medium whitespace-nowrap transition-colors',
                        dietFilter === dt
                          ? 'border-lime/60 bg-lime/15 text-white'
                          : 'border-line-soft bg-ink/70 text-mute',
                      )}
                    >
                      {dt === 'all' ? (isHi ? 'सभी' : 'All') : isHi ? DIET_TYPE_LABELS_HI[dt] : DIET_TYPE_LABELS[dt]}
                    </button>
                  ))
                : (['all', 'beginner', 'intermediate', 'advanced'] as const).map((lv) => (
                    <button
                      key={lv}
                      type="button"
                      onClick={() => setLevelFilter(lv)}
                      className={cn(
                        'h-8 shrink-0 cursor-pointer rounded-lg border px-2.5 text-[11.5px] font-medium whitespace-nowrap transition-colors',
                        levelFilter === lv
                          ? 'border-primary/60 bg-primary/15 text-white'
                          : 'border-line-soft bg-ink/70 text-mute',
                      )}
                    >
                      {lv === 'all' ? (isHi ? 'सभी लेवल' : 'All Levels') : isHi ? LEVEL_LABELS_HI[lv] : lv === 'beginner' ? 'Basic' : lv}
                    </button>
                  ))}
            </div>
          </div>

          {/* Desktop / Tablet: Clean single-row evenly aligned filter strip */}
          <div className="hidden flex-1 items-center gap-2 sm:flex">
            <span className="inline-flex shrink-0 items-center gap-1.5 pl-1 font-mono text-[11px] font-semibold tracking-wider text-mute uppercase">
              <SlidersHorizontal className="size-3.5 text-ember" />
              {isHi ? 'फ़िल्टर' : 'Filter'}
            </span>
            <NativeSelect
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value as 'all' | ProgramLevel)}
              className="h-9 w-[156px] text-xs"
            >
              <option value="all">{isHi ? 'सभी लेवल' : 'All Levels'}</option>
              <option value="beginner">{isHi ? LEVEL_LABELS_HI.beginner : 'Basic / Beginner'}</option>
              <option value="intermediate">{isHi ? LEVEL_LABELS_HI.intermediate : 'Intermediate'}</option>
              <option value="advanced">{isHi ? LEVEL_LABELS_HI.advanced : 'Advanced'}</option>
            </NativeSelect>
            <NativeSelect
              value={goalFilter}
              onChange={(e) => setGoalFilter(e.target.value as 'all' | FitnessGoal)}
              className="h-9 w-[160px] text-xs"
            >
              <option value="all">{isHi ? 'सभी लक्ष्य' : 'All Goals'}</option>
              <option value="fat_loss">{isHi ? GOAL_LABELS_HI.fat_loss : 'Fat Loss'}</option>
              <option value="muscle_gain">{isHi ? GOAL_LABELS_HI.muscle_gain : 'Muscle Gain'}</option>
              <option value="strength">{isHi ? GOAL_LABELS_HI.strength : 'Strength'}</option>
              <option value="general">{isHi ? GOAL_LABELS_HI.general : 'General Fitness'}</option>
            </NativeSelect>
            {tab === 'diet' && (
              <NativeSelect
                value={dietFilter}
                onChange={(e) => setDietFilter(e.target.value as 'all' | DietType)}
                className="h-9 w-[168px] text-xs"
              >
                <option value="all">{isHi ? 'सभी डाइट प्रकार' : 'All Diet Types'}</option>
                <option value="veg">{isHi ? DIET_TYPE_LABELS_HI.veg : DIET_TYPE_LABELS.veg}</option>
                <option value="budget_desi">{isHi ? DIET_TYPE_LABELS_HI.budget_desi : DIET_TYPE_LABELS.budget_desi}</option>
                <option value="eggetarian">{isHi ? DIET_TYPE_LABELS_HI.eggetarian : DIET_TYPE_LABELS.eggetarian}</option>
                <option value="non_veg">{isHi ? DIET_TYPE_LABELS_HI.non_veg : DIET_TYPE_LABELS.non_veg}</option>
              </NativeSelect>
            )}
          </div>

          <div className="hidden items-center gap-2 sm:flex">
            <span className="num font-mono text-[11px] text-mute">
              {filteredTemplates.length} {isHi ? 'प्लान' : filteredTemplates.length === 1 ? 'plan' : 'plans'}
            </span>
            {activeFilterCount > 0 && (
              <Button size="sm" variant="ghost" onClick={resetFilters} className="h-8 px-2.5 text-xs">
                <RotateCcw className="size-3.5" />
                {isHi ? 'रीसेट' : 'Reset'}
              </Button>
            )}
          </div>
        </div>
      )}

      {/* TAB CONTENT */}
      {tab === 'recipes_walk' ? (
        <div className="mt-4">
          <RecipesAndWalkingHub lang={lang} onLangChange={setLang} />
        </div>
      ) : tab === 'calculator' ? (
        <CalorieFoodExplorer lang={lang} />
      ) : tab === 'trainers' ? (
        <div className="mt-4 grid grid-cols-1 items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
          {trainers.isLoading ? (
            <Skeleton className="h-32" />
          ) : (trainers.data ?? []).length === 0 ? (
            <div className="panel md:col-span-2 xl:col-span-3">
              <Empty icon={<Users className="size-5" />} label="No trainers added yet" />
            </div>
          ) : (
            (trainers.data ?? []).map((t) => {
              const specs = parseSpecialties(t.specialty)
              return (
                <div key={t.id} className="panel flex flex-col justify-between gap-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="grid size-11 shrink-0 place-items-center rounded-xl border border-primary/40 bg-primary/15 font-display text-lg font-bold text-ember uppercase">
                        {t.full_name.trim().slice(0, 1) || 'T'}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate text-[17px] font-semibold text-white">{t.full_name}</h3>
                          <Stamp status={t.active ? 'active' : 'archived'}>{t.active ? 'Active' : 'Off'}</Stamp>
                        </div>
                        {t.phone ? (
                          <div className="mt-0.5 font-mono text-xs text-mute">{t.phone}</div>
                        ) : (
                          <div className="mt-0.5 text-xs text-dim">Head Club Coach · All Programs</div>
                        )}
                      </div>
                    </div>
                    {owner && (
                      <div className="flex shrink-0 gap-1">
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
                        <HoldToConfirmButton
                          size="icon"
                          variant="ghost"
                          aria-label="Hold to delete trainer"
                          title="Press & hold to remove trainer"
                          onConfirm={() => delTrainer.mutateAsync(t.id).then(() => toast.success('Trainer removed'))}
                        >
                          <Trash2 className="size-4" />
                        </HoldToConfirmButton>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5 border-t border-line-soft pt-3">
                    {specs.map((spec) => (
                      <span
                        key={spec}
                        className="rounded-lg border border-primary/25 bg-primary/[0.08] px-2 py-0.5 font-mono text-[10.5px] font-medium text-silver"
                      >
                        {spec}
                      </span>
                    ))}
                  </div>
                </div>
              )
            })
          )}
        </div>
      ) : (
        <div className="mt-4 flex flex-col gap-5">
          {/* Interactive 3D Hero Stage (Workouts -> 3D Exercise Animator; Diets -> 3D Indian Macro Thali) */}
          {tab === 'workout' ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.22fr)_minmax(0,0.95fr)]">
              <Exercise3DViewer
                modelId={showcaseChoice.modelId}
                animation={showcaseExercise.animationType}
                videoUrl={showcaseVideo.videoUrl}
                videoCredit={showcaseVideo.credit}
                title={showcaseChoice.id === 'kb_swing' ? 'Kettlebell Swing (Hip Power)' : showcaseExercise.name}
                hindiTitle={showcaseChoice.id === 'kb_swing' ? 'केटलबेल स्विंग (हिप पावर)' : showcaseExercise.hindiName}
                muscleGroup={showcaseExercise.muscleGroup}
                equipment={showcaseChoice.id === 'kb_swing' ? 'Cast-Iron Kettlebell' : showcaseExercise.equipment}
                cue={showcaseChoice.cueFallback ?? showcaseExercise.cue}
                hindiCue={
                  showcaseChoice.id === 'kb_swing'
                    ? 'कूल्हों से झुकें और ग्लूट्स को आगे लॉक करते हुए केटलबेल को छाती की ऊँचाई तक स्विंग करें।'
                    : showcaseExercise.hindiCue
                }
                lang={lang}
                fallbackImage={EXERCISE_MODELS[showcaseChoice.modelId].thumbUrl}
              />
              <section className="panel flex flex-col justify-between gap-3.5 p-3.5 sm:p-5">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-md border border-primary/40 bg-primary/15 px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-ember uppercase">
                      <Sparkles className="size-3" />
                      {isHi ? 'रियल वीडियो + 3D एनाटॉमी' : 'Real Video + 3D Anatomy'}
                    </span>
                    <span className="font-mono text-[11px] text-mute">13 Videos · 19 GLBs</span>
                  </div>
                  <h2 className="mt-2 font-display text-xl font-semibold tracking-wide text-white uppercase sm:text-2xl">
                    {isHi ? 'किसी भी एक्सरसाइज़ पर टैप करें' : 'Tap Any Movement To Watch Form'}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-mute">
                    {isHi
                      ? 'डिफ़ॉल्ट रूप से रियल ह्यूमन वीडियो देखें — या 360° घुमाकर मसल्स देखने के लिए 3D एनाटॉमी चुनें।'
                      : 'Watch Real Video demonstrations by default — or switch to 3D Anatomy anytime for 360° orbit and highlighted muscles.'}
                  </p>

                  {/* Mobile: horizontal swipe carousel; sm+: 3-column grid */}
                  <div className="no-scrollbar -mx-3.5 mt-3 flex gap-2 overflow-x-auto px-3.5 pb-1 sm:mx-0 sm:mt-3.5 sm:grid sm:grid-cols-3 sm:gap-1.5 sm:px-0 sm:pb-0">
                    {SHOWCASE_MOVES.map((m) => {
                      const active = showcaseChoice.id === m.id
                      const thumb = EXERCISE_MODELS[m.modelId].thumbUrl
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setShowcaseId(m.id)}
                          className={cn(
                            'flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border p-1.5 pr-3 text-left text-xs font-semibold transition-colors sm:shrink sm:pr-1.5',
                            active
                              ? 'border-primary bg-primary/20 text-white'
                              : 'border-line-soft bg-ink/70 text-silver hover:border-line hover:text-white',
                          )}
                        >
                          <img
                            src={thumb}
                            alt={m.label}
                            className="size-9 shrink-0 rounded-lg border border-line-soft bg-coal object-cover"
                            loading="lazy"
                          />
                          <span className="truncate">{m.label}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-3">
                  <span className="font-mono text-[11px] text-dim">
                    {showcaseExercise.muscleGroup} · Video + 3D
                  </span>
                  <Button size="sm" onClick={() => openNewTemplate('workout')}>
                    <Plus className="size-3.5" />
                    {isHi ? 'कस्टम वर्कआउट बनाएँ' : 'Build Custom Workout'}
                  </Button>
                </div>
              </section>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)]">
              <Diet3DPlate
                title={featuredDiet?.title ?? 'Balanced Indian Meal Plate'}
                dietType={featuredDiet?.meta?.diet_type ?? 'veg'}
                kcal={featuredDietMacros.kcal}
                proteinG={featuredDietMacros.protein}
                carbsG={featuredDietMacros.carbs}
                fatG={featuredDietMacros.fat}
                waterL={featuredDietMacros.water}
                budgetInr={featuredDietMacros.budget}
                lang={lang}
              />
              <section className="panel flex flex-col justify-between gap-3.5 p-3.5 sm:p-5">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-md border border-lime/35 bg-lime/10 px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-lime uppercase">
                      <Sparkles className="size-3" />
                      {isHi ? 'असली इंडियन भोजन थाली' : 'Real Indian Food Plate'}
                    </span>
                    <span className="font-mono text-[11px] text-mute">Roti · Dal · Paneer · Soya · Eggs</span>
                  </div>
                  <h2 className="mt-2 font-display text-xl font-semibold tracking-wide text-white uppercase sm:text-2xl">
                    {isHi ? 'देसी डाइट और रेसिपी स्टूडियो' : 'Visual Desi Diet & Recipe Studio'}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-mute">
                    {isHi
                      ? 'नीचे किसी भी इंडियन डाइट प्लान पर टैप करें और असली भोजन, प्रोटीन/कार्ब्स/फैट, पानी और दैनिक ₹ बजट देखें।'
                      : 'Tap any Indian diet plan below to preview real Indian dishes, Protein/Carbs/Fats split, Water & daily ₹ budget — or build a custom diet in seconds.'}
                  </p>

                  {filteredTemplates.length > 0 && (
                    <div className="no-scrollbar -mx-3.5 mt-3 flex gap-1.5 overflow-x-auto px-3.5 pb-1 sm:mx-0 sm:mt-3.5 sm:flex-wrap sm:px-0 sm:pb-0">
                      {filteredTemplates.slice(0, 6).map((d, idx) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => setFeaturedDietIdx(idx)}
                          className={cn(
                            'shrink-0 cursor-pointer rounded-xl border px-2.5 py-1.5 text-left text-xs font-medium whitespace-nowrap transition-colors sm:whitespace-normal',
                            (featuredDiet?.id ?? '') === d.id
                              ? 'border-lime bg-lime/15 text-white'
                              : 'border-line-soft bg-ink/70 text-mute hover:text-silver',
                          )}
                        >
                          {d.title.split('(')[0]?.trim() || d.title}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 border-t border-line-soft pt-3 sm:flex sm:flex-wrap sm:items-center">
                  <Button size="sm" onClick={() => openNewTemplate('diet')}>
                    <Plus className="size-3.5" />
                    <span className="truncate">{isHi ? 'नई डाइट' : 'Build Custom Diet'}</span>
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setTab('recipes_walk')}>
                    <ChefHat className="size-3.5" />
                    <span className="truncate">{isHi ? 'रेसिपी व वॉक' : 'Recipes & Walking'}</span>
                  </Button>
                </div>
              </section>
            </div>
          )}

          {/* Visual Plan Cards Grid with Skeleton Handoff (items-start prevents sibling void stretch!) */}
          <SkeletonHandoff
            loading={templates.isLoading}
            skeleton={
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <Skeleton className="h-72" />
                <Skeleton className="h-72" />
              </div>
            }
          >
            <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
              {filteredTemplates.length === 0 ? (
                <div className="panel xl:col-span-2">
                  <Empty
                    icon={tab === 'diet' ? <Salad className="size-5" /> : <Dumbbell className="size-5" />}
                    label={isHi ? 'कोई मैचिंग प्लान नहीं — फ़िल्टर बदलें या नया प्लान बनाएँ' : 'No matching plans — try changing filters or build a custom plan'}
                  />
                </div>
              ) : (
                filteredTemplates.map((t) => (
                  <ProgramCard
                    key={t.id}
                    kind={t.kind}
                    title={t.title}
                    goal={t.goal}
                    level={t.level}
                    summary={t.summary}
                    schedule={t.schedule ?? []}
                    meta={t.meta}
                    lang={lang}
                    onEdit={() => openEditTemplate(t, false)}
                    onDuplicate={() => openEditTemplate(t, true)}
                    onDelete={
                      owner
                        ? () => delTpl.mutateAsync(t.id).then(() => toast.success('Template deleted'))
                        : undefined
                    }
                  />
                ))
              )}
            </div>
          </SkeletonHandoff>
        </div>
      )}

      {/* Mobile Filter Bottom Sheet */}
      <Dialog
        open={filterSheetOpen}
        onOpenChange={setFilterSheetOpen}
        kicker={tab === 'diet' ? (isHi ? 'इंडियन डाइट फ़िल्टर' : 'Indian Diet Filters') : isHi ? 'वर्कआउट फ़िल्टर' : 'Workout Filters'}
        title={isHi ? 'प्लान फ़िल्टर करें' : 'Filter Plans'}
        width="max-w-md"
        footer={
          <div className="flex w-full items-center gap-2">
            <Button variant="outline" className="flex-1" onClick={resetFilters}>
              <RotateCcw className="size-3.5" />
              {isHi ? 'रीसेट' : 'Reset'}
            </Button>
            <Button className="flex-1" onClick={() => setFilterSheetOpen(false)}>
              {isHi ? `${filteredTemplates.length} प्लान देखें` : `Show ${filteredTemplates.length} Plans`}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <Field label={isHi ? 'लेवल (Level)' : 'Difficulty Level'}>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ['all', isHi ? 'सभी लेवल' : 'All Levels'],
                  ['beginner', isHi ? LEVEL_LABELS_HI.beginner : 'Basic'],
                  ['intermediate', isHi ? LEVEL_LABELS_HI.intermediate : 'Intermediate'],
                  ['advanced', isHi ? LEVEL_LABELS_HI.advanced : 'Advanced'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setLevelFilter(id)}
                  className={cn(
                    'h-10 cursor-pointer rounded-xl border px-3 text-xs font-semibold transition-colors',
                    levelFilter === id
                      ? 'border-primary bg-primary/20 text-white'
                      : 'border-line-soft bg-ink/70 text-mute',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </Field>

          <Field label={isHi ? 'लक्ष्य (Goal)' : 'Fitness Goal'}>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ['all', isHi ? 'सभी लक्ष्य' : 'All Goals'],
                  ['fat_loss', isHi ? GOAL_LABELS_HI.fat_loss : 'Fat Loss'],
                  ['muscle_gain', isHi ? GOAL_LABELS_HI.muscle_gain : 'Muscle Gain'],
                  ['strength', isHi ? GOAL_LABELS_HI.strength : 'Strength'],
                  ['general', isHi ? GOAL_LABELS_HI.general : 'General'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setGoalFilter(id)}
                  className={cn(
                    'h-10 cursor-pointer rounded-xl border px-3 text-xs font-semibold transition-colors',
                    goalFilter === id
                      ? 'border-primary bg-primary/20 text-white'
                      : 'border-line-soft bg-ink/70 text-mute',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </Field>

          {tab === 'diet' && (
            <Field label={isHi ? 'डाइट प्रकार (Diet Type)' : 'Indian Diet Type'}>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['all', isHi ? 'सभी प्रकार' : 'All Diets'],
                    ['veg', isHi ? DIET_TYPE_LABELS_HI.veg : DIET_TYPE_LABELS.veg],
                    ['budget_desi', isHi ? DIET_TYPE_LABELS_HI.budget_desi : DIET_TYPE_LABELS.budget_desi],
                    ['eggetarian', isHi ? DIET_TYPE_LABELS_HI.eggetarian : DIET_TYPE_LABELS.eggetarian],
                    ['non_veg', isHi ? DIET_TYPE_LABELS_HI.non_veg : DIET_TYPE_LABELS.non_veg],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setDietFilter(id)}
                    className={cn(
                      'h-10 cursor-pointer rounded-xl border px-3 text-xs font-semibold transition-colors',
                      dietFilter === id
                        ? 'border-lime bg-lime/15 text-white'
                        : 'border-line-soft bg-ink/70 text-mute',
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </Field>
          )}
        </div>
      </Dialog>

      {/* Visual Custom Workout & Indian Diet Builder Dialog */}
      <ProgramBuilderDialog
        open={builderOpen}
        onOpenChange={setBuilderOpen}
        initialKind={builderKind}
        editingTemplate={editTpl}
        duplicate={duplicateTpl}
        saving={saveTpl.isPending}
        onSubmit={handleSaveTemplate}
      />

      {/* Trainer Dialog */}
      <Dialog
        open={trOpen}
        onOpenChange={setTrOpen}
        kicker="Coaching Staff"
        title={editTr ? 'Edit Trainer' : 'Add Trainer'}
        width="max-w-md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setTrOpen(false)}>
              Cancel
            </Button>
            <Button onClick={submitTrainer} loading={saveTrainer.isPending}>
              {editTr ? 'Save' : 'Add Trainer'}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3.5">
          <Field label="Full Name *">
            <Input
              value={trForm.full_name}
              onChange={(e) => setTrForm((f) => ({ ...f, full_name: e.target.value }))}
              placeholder="Coach Vikram"
            />
          </Field>
          <Field label="Phone">
            <Input
              inputMode="tel"
              value={trForm.phone}
              onChange={(e) => setTrForm((f) => ({ ...f, phone: e.target.value }))}
              placeholder="9876543210"
            />
          </Field>
          <Field label="Specialties (tap chips to toggle or select all)">
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setTrForm((f) => ({ ...f, specialty: TRAINER_SPECIALTIES.join(' · ') }))}
                  className="cursor-pointer rounded-lg border border-lime/40 bg-lime/10 px-2.5 py-1 font-mono text-[10.5px] font-semibold text-lime hover:bg-lime/20"
                >
                  Select All Specialties
                </button>
                {TRAINER_SPECIALTIES.map((spec) => {
                  const selected = parseSpecialties(trForm.specialty)
                  const active = selected.includes(spec)
                  return (
                    <button
                      key={spec}
                      type="button"
                      onClick={() => {
                        const next = active ? selected.filter((s) => s !== spec) : [...selected, spec]
                        setTrForm((f) => ({
                          ...f,
                          specialty: next.length > 0 ? next.join(' · ') : spec,
                        }))
                      }}
                      className={cn(
                        'cursor-pointer rounded-lg border px-2 py-1 font-mono text-[10.5px] transition-colors',
                        active
                          ? 'border-primary bg-primary/20 text-white'
                          : 'border-line-soft bg-ink/70 text-mute hover:text-silver',
                      )}
                    >
                      {spec}
                    </button>
                  )
                })}
              </div>
              <Input
                value={trForm.specialty}
                onChange={(e) => setTrForm((f) => ({ ...f, specialty: e.target.value }))}
                placeholder="Strength & Conditioning · Indian Nutrition..."
              />
            </div>
          </Field>
          <div className="flex items-center justify-between rounded-xl border border-line-soft bg-ink/60 px-3.5 py-2.5">
            <div>
              <div className="text-xs font-semibold text-white">Active Coach</div>
              <div className="text-[11px] text-mute">Available for program assignment</div>
            </div>
            <SquashToggle
              checked={trForm.active}
              onChange={(active) => setTrForm((f) => ({ ...f, active }))}
              label="Toggle coach active status"
            />
          </div>
        </div>
      </Dialog>
    </>
  )
}
