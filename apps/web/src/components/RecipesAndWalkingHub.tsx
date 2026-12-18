import { useMemo, useState } from 'react'
import {
  Check,
  ChefHat,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Flame,
  Footprints,
  IndianRupee,
  Plus,
  Send,
  Share2,
  Sparkles,
} from 'lucide-react'
import { toast } from 'sonner'
import { DIET_TYPE_LABELS, DIET_TYPE_LABELS_HI, LEVEL_LABELS_HI, type DietType } from '@config/nutritionEngine'
import {
  estimateWalkingBurnKcal,
  INDIAN_RECIPES,
  MEAL_TAG_LABELS_HI,
  stepsToKm,
  WALKING_PLANS,
  type IndianRecipe,
  type WalkingPlan,
} from '@config/exerciseAndRecipeLibrary'
import { Exercise3DViewer } from '@/components/Exercise3DViewer'
import { GlideTabs, LiquidHeart, ProgressButton, VelocityScrubber } from '@/components/interactions'
import { LangPicker, MessageButtons } from '@/components/MessageButtons'
import { Button, Dialog, Field, Input, NativeSelect, SectionTitle, Stamp, Textarea } from '@/components/ui'
import {
  getSavedMessageLang,
  recipeShareText,
  setSavedMessageLang,
  walkingPlanShareText,
  whatsappShareHref,
} from '@/lib/messaging'
import {
  downloadBlob,
  generateRecipePdf,
  generateWalkingPlanPdf,
  openPdfInNewTab,
  reservePdfPreviewTab,
  shareOrDownloadFile,
} from '@/lib/pdfService'
import { useSettings } from '@/lib/queries'
import type { MessageLang } from '@/lib/types'
import { cn } from '@/lib/utils'

export interface RecipesAndWalkingHubProps {
  memberName?: string
  memberPhone?: string
  memberWeightKg?: number
  lang?: MessageLang
  onLangChange?: (lang: MessageLang) => void
  onApplyStepsGoal?: (steps: number, planTitle: string) => void
}

const RECIPE_DIET_PILLS: { id: 'all' | 'saved' | DietType; en: string; hi: string }[] = [
  { id: 'all', en: 'All Recipes', hi: 'सभी रेसिपी' },
  { id: 'saved', en: 'Favorites ♥', hi: 'पसंदीदा ♥' },
  { id: 'veg', en: 'Pure Veg', hi: 'शुद्ध शाकाहारी' },
  { id: 'budget_desi', en: 'Budget Desi', hi: 'बजट देसी' },
  { id: 'eggetarian', en: 'Eggetarian', hi: 'अंडा (एग)' },
  { id: 'non_veg', en: 'Non-Veg', hi: 'नॉन-वेज' },
]

export function RecipesAndWalkingHub({
  memberName,
  memberPhone,
  memberWeightKg = 70,
  lang: controlledLang,
  onLangChange,
  onApplyStepsGoal,
}: RecipesAndWalkingHubProps) {
  const { data: settings } = useSettings()
  const [section, setSection] = useState<'recipes' | 'walking'>('recipes')
  const [dietFilter, setDietFilter] = useState<'all' | 'saved' | DietType>('all')
  const [favRecipes, setFavRecipes] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('gym_fav_recipes')
      return raw ? (JSON.parse(raw) as string[]) : []
    } catch {
      return []
    }
  })
  const toggleFavRecipe = (id: string) => {
    setFavRecipes((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
      try {
        localStorage.setItem('gym_fav_recipes', JSON.stringify(next))
      } catch {
        /* ignore storage restrictions */
      }
      return next
    })
  }
  const [expandedRecipeId, setExpandedRecipeId] = useState<string | null>(INDIAN_RECIPES[0]!.id)
  const [localLang, setLocalLang] = useState<MessageLang>(() => getSavedMessageLang())
  const lang = controlledLang ?? localLang
  const setLang = (next: MessageLang) => {
    setLocalLang(next)
    setSavedMessageLang(next)
    onLangChange?.(next)
  }
  const isHi = lang === 'hi'
  const isBoth = lang === 'both'
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  // Custom recipes & walking protocols created in-session for instant PDF & WhatsApp sharing
  const [customRecipes, setCustomRecipes] = useState<IndianRecipe[]>([])
  const [recipeModalOpen, setRecipeModalOpen] = useState(false)
  const [recipeDraft, setRecipeDraft] = useState({
    title: '',
    hindiTitle: '',
    dietType: 'veg' as DietType,
    mealTag: 'Lunch' as IndianRecipe['mealTag'],
    prepMins: '15',
    servings: '1 bowl / plate',
    kcal: '320',
    protein_g: '24',
    carbs_g: '32',
    fat_g: '10',
    approxInr: '45',
    oilLimit: '1 tsp mustard oil / ghee',
    ingredients: '120g paneer or 40g soya chunks\n1 onion, 1 tomato, green chilli\nHaldi, jeera, rock salt, coriander',
    steps: 'Sauté onion & spices in 1 tsp oil for 2 mins.\nAdd main protein and cook covered 5 mins.\nServe hot with lemon squeeze.',
    coachTip: 'Eat fresh with kachumber salad for steady energy.',
  })

  // Walking calculator + custom walking plan state
  const [weightKg, setWeightKg] = useState(String(Math.round(memberWeightKg || 70)))
  const [calcSteps, setCalcSteps] = useState('10000')
  const [calcIncline, setCalcIncline] = useState('0')
  const [customWalks, setCustomWalks] = useState<WalkingPlan[]>([])
  const [walkModalOpen, setWalkModalOpen] = useState(false)
  const [walkDraft, setWalkDraft] = useState({
    title: '',
    hindiTitle: '',
    level: 'beginner' as WalkingPlan['level'],
    goal: 'Fat Loss & Daily Steps',
    dailySteps: '8500',
    durationMins: '55',
    paceKmh: '5.0',
    inclinePct: '0',
    bestTime: 'Morning 6:30 AM + 10 min after dinner',
    schedule: 'Morning: 35 min brisk walk (~4,500 steps)\nAfter Dinner: 15 min relaxed walk (~1,800 steps)\nDaytime movement: ~2,200 steps',
    coachTips: 'Wear supportive walking shoes\nHydrate with 500ml water before heading out',
  })

  const allRecipes = useMemo(() => [...customRecipes, ...INDIAN_RECIPES], [customRecipes])
  const filteredRecipes = useMemo(
    () =>
      allRecipes.filter((r) =>
        dietFilter === 'all' ? true : dietFilter === 'saved' ? favRecipes.includes(r.id) : r.dietType === dietFilter,
      ),
    [allRecipes, dietFilter, favRecipes],
  )
  const allWalkPlans = useMemo(() => [...customWalks, ...WALKING_PLANS], [customWalks])

  const parsedWeight = Math.max(40, Math.min(180, Number(weightKg) || 70))
  const parsedCalcSteps = Math.max(500, Number(calcSteps) || 8000)
  const parsedCalcIncline = Math.max(0, Math.min(18, Number(calcIncline) || 0))
  const calcKm = stepsToKm(parsedCalcSteps)
  const calcBurn = estimateWalkingBurnKcal(parsedCalcSteps, parsedWeight, parsedCalcIncline)

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(id)
      toast.success('Copied formatted message to clipboard')
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000)
    } catch {
      toast.error('Copy blocked by browser')
    }
  }

  const runRecipePdf = async (recipe: IndianRecipe, mode: 'view' | 'pdf' | 'share') => {
    const key = `${recipe.id}-${mode}`
    const tab = mode === 'view' ? reservePdfPreviewTab() : null
    setBusyKey(key)
    try {
      const { blob, filename } = await generateRecipePdf({
        recipe,
        gymName: settings?.gym_name,
        gymPhone: settings?.phone,
        memberName,
        lang,
      })
      setBusyKey(null)
      if (mode === 'view') {
        const opened = openPdfInNewTab(blob, filename, tab)
        if (!opened) toast.info('Popup blocked — Recipe PDF downloaded instead')
      } else if (mode === 'pdf') {
        downloadBlob(blob, filename)
        toast.success('Recipe Card PDF ready to save')
      } else {
        const res = await shareOrDownloadFile(blob, filename, {
          title: recipe.title,
          text: recipeShareText({ recipe, memberName, gymName: settings?.gym_name, lang }),
        })
        toast.success(res === 'shared' ? 'Opened share sheet' : 'Recipe PDF ready — attach in WhatsApp')
      }
    } catch (e) {
      if (tab && !tab.closed) tab.close()
      setBusyKey(null)
      toast.error((e as Error).message)
    }
  }

  const runWalkPdf = async (plan: WalkingPlan, mode: 'view' | 'pdf' | 'share') => {
    const key = `${plan.id}-${mode}`
    const tab = mode === 'view' ? reservePdfPreviewTab() : null
    setBusyKey(key)
    try {
      const { blob, filename } = await generateWalkingPlanPdf({
        plan,
        weightKg: parsedWeight,
        gymName: settings?.gym_name,
        gymPhone: settings?.phone,
        memberName,
        lang,
      })
      setBusyKey(null)
      if (mode === 'view') {
        const opened = openPdfInNewTab(blob, filename, tab)
        if (!opened) toast.info('Popup blocked — Walking Plan PDF downloaded instead')
      } else if (mode === 'pdf') {
        downloadBlob(blob, filename)
        toast.success('Walking Plan PDF ready to save')
      } else {
        const res = await shareOrDownloadFile(blob, filename, {
          title: plan.title,
          text: walkingPlanShareText({ plan, weightKg: parsedWeight, memberName, gymName: settings?.gym_name, lang }),
        })
        toast.success(res === 'shared' ? 'Opened share sheet' : 'Walking PDF ready — attach in WhatsApp')
      }
    } catch (e) {
      if (tab && !tab.closed) tab.close()
      setBusyKey(null)
      toast.error((e as Error).message)
    }
  }

  const saveCustomRecipe = () => {
    const title = recipeDraft.title.trim()
    if (title.length < 3) {
      toast.error('Enter a recipe title')
      return
    }
    const ingredients = recipeDraft.ingredients.split('\n').map((s) => s.trim()).filter(Boolean)
    const steps = recipeDraft.steps.split('\n').map((s) => s.trim()).filter(Boolean)
    if (ingredients.length === 0 || steps.length === 0) {
      toast.error('Add at least one ingredient and one cooking step')
      return
    }
    const created: IndianRecipe = {
      id: `custom-recipe-${Date.now()}`,
      title,
      hindiTitle: recipeDraft.hindiTitle.trim() || title,
      dietType: recipeDraft.dietType,
      mealTag: recipeDraft.mealTag,
      prepMins: Math.max(2, Number(recipeDraft.prepMins) || 15),
      servings: recipeDraft.servings.trim() || '1 serving',
      kcal: Math.max(50, Number(recipeDraft.kcal) || 300),
      protein_g: Math.max(0, Number(recipeDraft.protein_g) || 20),
      carbs_g: Math.max(0, Number(recipeDraft.carbs_g) || 30),
      fat_g: Math.max(0, Number(recipeDraft.fat_g) || 10),
      approxInr: Math.max(5, Number(recipeDraft.approxInr) || 40),
      oilLimit: recipeDraft.oilLimit.trim() || '1 tsp oil',
      image: '/images/foods/paneer_bhurji.jpg',
      ingredients,
      steps,
      coachTip: recipeDraft.coachTip.trim() || 'Cook with minimal oil and pair with green salad.',
    }
    setCustomRecipes((prev) => [created, ...prev])
    setExpandedRecipeId(created.id)
    setRecipeModalOpen(false)
    toast.success(`Created "${created.title}" — ready to share on WhatsApp or export PDF!`)
  }

  const saveCustomWalk = () => {
    const title = walkDraft.title.trim()
    if (title.length < 3) {
      toast.error('Enter a walking plan title')
      return
    }
    const schedule = walkDraft.schedule.split('\n').map((s) => s.trim()).filter(Boolean)
    const coachTips = walkDraft.coachTips.split('\n').map((s) => s.trim()).filter(Boolean)
    const created: WalkingPlan = {
      id: `custom-walk-${Date.now()}`,
      title,
      hindiTitle: walkDraft.hindiTitle.trim() || title,
      level: walkDraft.level,
      goal: walkDraft.goal.trim() || 'Daily Walking & Steps',
      dailySteps: Math.max(1000, Number(walkDraft.dailySteps) || 8000),
      durationMins: Math.max(10, Number(walkDraft.durationMins) || 45),
      paceKmh: Math.max(2, Number(walkDraft.paceKmh) || 5),
      inclinePct: Math.max(0, Math.min(20, Number(walkDraft.inclinePct) || 0)),
      bestTime: walkDraft.bestTime.trim() || 'Morning / Post-Dinner',
      schedule: schedule.length > 0 ? schedule : ['30 min brisk walk + 10 min post-dinner walk'],
      coachTips: coachTips.length > 0 ? coachTips : ['Stay hydrated and track steps daily.'],
      image: '/images/cardio.jpg',
    }
    setCustomWalks((prev) => [created, ...prev])
    setWalkModalOpen(false)
    toast.success(`Created "${created.title}" walking plan!`)
  }

  return (
    <div className="flex min-w-0 flex-col gap-3.5 sm:gap-4">
      {/* Row 1: Glide Tab Switcher + Live English/Hindi Switcher */}
      <div className="flex min-w-0 flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <GlideTabs
          value={section}
          onChange={setSection}
          className="sm:w-auto"
          items={[
            {
              id: 'recipes',
              label: (
                <>
                  <ChefHat className="size-3.5 shrink-0" />
                  <span>{isHi ? `इंडियन रेसिपी (${allRecipes.length})` : `Recipes (${allRecipes.length})`}</span>
                </>
              ),
            },
            {
              id: 'walking',
              label: (
                <>
                  <Footprints className="size-3.5 shrink-0" />
                  <span>{isHi ? `वॉकिंग व कदम (${allWalkPlans.length})` : `Walking & Steps (${allWalkPlans.length})`}</span>
                </>
              ),
            },
          ]}
        />

        <div className="flex items-center justify-between gap-2 sm:justify-end">
          {!controlledLang && <LangPicker value={lang} onChange={setLang} />}
          {section === 'recipes' ? (
            <Button size="sm" onClick={() => setRecipeModalOpen(true)}>
              <Plus className="size-3.5" />
              {isHi ? 'नई रेसिपी' : 'Custom Recipe'}
            </Button>
          ) : (
            <Button size="sm" onClick={() => setWalkModalOpen(true)}>
              <Plus className="size-3.5" />
              {isHi ? 'नया वॉक प्लान' : 'Custom Walk'}
            </Button>
          )}
        </div>
      </div>

      {/* Row 2 (Recipes): Clean Swipeable Diet Filter Pills (zero jagged select wrapping) */}
      {section === 'recipes' && (
        <div className="no-scrollbar -mx-3 flex touch-pan-x items-center gap-1.5 overflow-x-auto px-3 pb-0.5 sm:mx-0 sm:flex-wrap sm:px-0">
          {RECIPE_DIET_PILLS.map((pill) => {
            const active = dietFilter === pill.id
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setDietFilter(pill.id)}
                className={cn(
                  'inline-flex h-8 shrink-0 cursor-pointer items-center rounded-xl border px-3 text-xs font-medium whitespace-nowrap transition-colors',
                  active
                    ? 'border-primary/60 bg-primary/15 text-white'
                    : 'border-line-soft bg-coal text-mute hover:text-silver',
                )}
              >
                {isHi ? pill.hi : pill.en}
              </button>
            )
          })}
        </div>
      )}

      {/* SECTION 1: INDIAN FITNESS RECIPES */}
      {section === 'recipes' ? (
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
          {filteredRecipes.map((r) => {
            const expanded = expandedRecipeId === r.id
            const shareText = recipeShareText({ recipe: r, memberName, gymName: settings?.gym_name, lang })
            const primaryTitle = isHi ? r.hindiTitle || r.title : r.title
            const secondaryTitle = isHi ? r.title : r.hindiTitle
            const dietLabel = isHi ? DIET_TYPE_LABELS_HI[r.dietType] : DIET_TYPE_LABELS[r.dietType]
            const mealLabel = isHi ? MEAL_TAG_LABELS_HI[r.mealTag] : r.mealTag
            const servingsText = isHi ? r.hindiServings || r.servings : r.servings
            const oilText = isHi ? r.hindiOilLimit || r.oilLimit : r.oilLimit
            const hiIngredients = r.hindiIngredients && r.hindiIngredients.length > 0 ? r.hindiIngredients : r.ingredients
            const hiSteps = r.hindiSteps && r.hindiSteps.length > 0 ? r.hindiSteps : r.steps
            const hiTip = r.hindiCoachTip || r.coachTip
            return (
              <article key={r.id} className="panel flex min-w-0 flex-col overflow-hidden">
                {/* Visual Photography Header */}
                <div className="relative flex min-h-36 w-full flex-col justify-between gap-4 overflow-hidden border-b border-line-soft p-3 sm:min-h-40 sm:p-3.5">
                  <img
                    src={r.image}
                    alt={r.title}
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55"
                    loading="lazy"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink via-ink/65 to-transparent" />
                  <div className="relative z-10 flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                      <Stamp status="upcoming">{dietLabel}</Stamp>
                      <span className="rounded-md border border-line bg-ink/85 px-2 py-0.5 font-mono text-[10px] font-semibold text-silver">
                        {mealLabel}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-md border border-line bg-ink/85 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-lime">
                        <Clock className="size-3" />
                        {r.prepMins} {isHi ? 'मिनट' : 'min'}
                      </span>
                      <LiquidHeart
                        active={favRecipes.includes(r.id)}
                        onToggle={() => toggleFavRecipe(r.id)}
                        label={favRecipes.includes(r.id) ? 'Remove from favorite recipes' : 'Save recipe to favorites'}
                      />
                    </div>
                  </div>
                  <div className="relative z-10 min-w-0">
                    <h3 className="font-display text-lg leading-tight font-semibold tracking-wide text-white uppercase sm:text-xl">
                      {primaryTitle}
                    </h3>
                    <div className="mt-0.5 truncate text-xs text-silver">
                      {secondaryTitle} · {servingsText}
                    </div>
                  </div>
                </div>

                {/* Body */}
                <div className="flex flex-col gap-3 p-3.5 sm:p-4">
                  {/* Macro KPI Bar */}
                  <div className="grid grid-cols-5 gap-1 rounded-xl border border-line-soft bg-ink/70 p-2 text-center sm:gap-1.5 sm:p-2.5">
                    <div>
                      <div className="font-mono text-[9px] text-dim uppercase sm:text-[9.5px]">{isHi ? 'कैलोरी' : 'Kcal'}</div>
                      <div className="num font-mono text-xs font-bold text-ember">{r.kcal}</div>
                    </div>
                    <div>
                      <div className="font-mono text-[9px] text-dim uppercase sm:text-[9.5px]">{isHi ? 'प्रोटीन' : 'Protein'}</div>
                      <div className="num font-mono text-xs font-bold text-lime">{r.protein_g}g</div>
                    </div>
                    <div>
                      <div className="font-mono text-[9px] text-dim uppercase sm:text-[9.5px]">{isHi ? 'कार्ब्स' : 'Carbs'}</div>
                      <div className="num font-mono text-xs font-semibold text-amber">{r.carbs_g}g</div>
                    </div>
                    <div>
                      <div className="font-mono text-[9px] text-dim uppercase sm:text-[9.5px]">{isHi ? 'फैट' : 'Fat'}</div>
                      <div className="num font-mono text-xs font-semibold text-silver">{r.fat_g}g</div>
                    </div>
                    <div>
                      <div className="font-mono text-[9px] text-dim uppercase sm:text-[9.5px]">{isHi ? 'खर्च' : 'Cost'}</div>
                      <div className="num inline-flex items-center justify-center font-mono text-xs font-semibold text-white">
                        <IndianRupee className="size-2.5" />
                        {r.approxInr}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-mute">
                    <span className="min-w-0 truncate">
                      {isHi ? 'तेल / घी: ' : 'Oil Guide: '}
                      <strong className="text-silver">{oilText}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setExpandedRecipeId(expanded ? null : r.id)}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-primary/30 bg-primary/[0.08] px-2.5 py-1 text-xs font-semibold text-ember transition-colors hover:bg-primary/15"
                    >
                      {expanded ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
                      {expanded
                        ? isHi
                          ? 'विधि छुपाएँ'
                          : 'Hide steps'
                        : isHi
                          ? 'सामग्री व विधि देखें'
                          : 'Ingredients & Steps'}
                    </button>
                  </div>

                  {expanded && (
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div className="rounded-xl border border-line-soft bg-ink/60 p-3">
                        <div className="font-mono text-[10px] font-bold tracking-wider text-ember uppercase">
                          {isHi ? 'सामग्री' : isBoth ? 'Ingredients · सामग्री' : 'Ingredients'}
                        </div>
                        <ul className="mt-1.5 flex flex-col gap-1.5 text-xs leading-snug text-silver">
                          {(isHi ? hiIngredients : r.ingredients).map((item, i) => (
                            <li key={i}>
                              <div>• {item}</div>
                              {isBoth && hiIngredients[i] && hiIngredients[i] !== item && (
                                <div className="pl-2.5 text-[11px] text-mute">{hiIngredients[i]}</div>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-xl border border-line-soft bg-ink/60 p-3">
                        <div className="font-mono text-[10px] font-bold tracking-wider text-lime uppercase">
                          {isHi ? 'बनाने की विधि' : isBoth ? 'Cooking Steps · विधि' : 'Cooking Steps'}
                        </div>
                        <ol className="mt-1.5 flex flex-col gap-1.5 text-xs leading-snug text-silver">
                          {(isHi ? hiSteps : r.steps).map((step, i) => (
                            <li key={i}>
                              <div>
                                <span className="font-mono font-bold text-white">{i + 1}.</span> {step}
                              </div>
                              {isBoth && hiSteps[i] && hiSteps[i] !== step && (
                                <div className="pl-3.5 text-[11px] text-mute">{hiSteps[i]}</div>
                              )}
                            </li>
                          ))}
                        </ol>
                      </div>
                      <div className="rounded-xl border border-lime/25 bg-lime/[0.06] px-3 py-2 text-xs text-silver sm:col-span-2">
                        <div>
                          <strong className="text-lime">{isHi ? 'कोच टिप:' : 'Coach Tip:'}</strong>{' '}
                          {isHi ? hiTip : r.coachTip}
                        </div>
                        {isBoth && hiTip !== r.coachTip && (
                          <div className="mt-1 text-[11px] text-silver/90">
                            <strong className="text-lime">कोच टिप:</strong> {hiTip}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Footer PDF + WhatsApp Actions (clean mobile rows) */}
                  <div className="flex flex-col gap-2 border-t border-line-soft pt-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                    <div className="grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap sm:items-center">
                      <Button size="sm" variant="outline" loading={busyKey === `${r.id}-view`} onClick={() => void runRecipePdf(r, 'view')}>
                        <ExternalLink className="size-3.5" />
                        <span>{isHi ? 'देखें' : 'View'}</span>
                      </Button>
                      <ProgressButton size="sm" variant="outline" doneLabel={isHi ? 'तैयार' : 'Saved'} onAction={() => runRecipePdf(r, 'pdf')}>
                        <FileText className="size-3.5" />
                        <span>PDF</span>
                      </ProgressButton>
                      <ProgressButton size="sm" variant="outline" doneLabel={isHi ? 'शेयर' : 'Ready'} onAction={() => runRecipePdf(r, 'share')}>
                        <Share2 className="size-3.5" />
                        <span>{isHi ? 'शेयर' : 'Share'}</span>
                      </ProgressButton>
                    </div>

                    {memberPhone ? (
                      <MessageButtons
                        variant="labeled"
                        showLangToggle
                        phone={memberPhone}
                        context="Indian fitness recipe"
                        getText={(l) => recipeShareText({ recipe: r, memberName, gymName: settings?.gym_name, lang: l })}
                      />
                    ) : (
                      <div className="grid grid-cols-2 gap-1.5 sm:flex sm:items-center">
                        <Button size="sm" variant="ghost" className="border border-line-soft sm:border-transparent" onClick={() => void copyText(r.id, shareText)}>
                          {copiedId === r.id ? <Check className="size-3.5 text-lime" /> : <Copy className="size-3.5" />}
                          {isHi ? 'कॉपी' : 'Copy'}
                        </Button>
                        <a
                          href={whatsappShareHref(shareText)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[10px] border border-lime/30 bg-lime/10 px-3 text-xs font-semibold text-lime hover:bg-lime/20 sm:h-8"
                        >
                          <Send className="size-3.5" />
                          WhatsApp
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      ) : (
        /* SECTION 2: WALKING, DAILY STEPS & 3D TREADMILL PLANNER */
        <div className="flex flex-col gap-4">
          {/* Interactive 3D Walking / Treadmill Studio + Burn Calculator */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
            <Exercise3DViewer
              modelId="walk"
              animation="walk"
              videoUrl="/videos/exercises/farmer_walk.webm"
              videoCredit="Taco Fleur · CC BY-SA 4.0"
              title="Brisk Walking & 12-3-30 Incline Treadmill Gait"
              hindiTitle="तेज़ वॉक और 12-3-30 इन्क्लाइन ट्रेडमिल गाइड"
              muscleGroup="Walking & Cardio"
              equipment="Treadmill / Outdoor Track"
              cue="Walk tall with natural arm swing — avoid leaning on handrails to maximize fat burn and protect lower back."
              hindiCue="बिना हैंडल पकड़े सीधे चलें और हाथों को स्वाभाविक रूप से झुलाएँ — इससे फैट बर्न बढ़ता है और कमर सुरक्षित रहती है।"
              lang={lang}
              fallbackImage="/models/thumbs/walk.png"
            />

            <section className="panel flex flex-col justify-between gap-4 p-3.5 sm:p-5">
              <div>
                <SectionTitle>
                  {isHi ? 'दैनिक कदम व कैलोरी बर्न कैलकुलेटर' : 'Daily Steps & Walking Burn Calculator'}
                </SectionTitle>
                <p className="mt-1 text-xs text-mute">
                  {isHi
                    ? 'वजन, दैनिक कदम और ट्रेडमिल इन्क्लाइन बदलें और हर वॉक प्लान की अनुमानित दूरी व कैलोरी बर्न देखें।'
                    : 'Adjust member bodyweight, daily step target, and treadmill incline to preview distance & calories burned across every walking plan below.'}
                </p>

                <div className="mt-3.5 grid grid-cols-3 gap-2 sm:gap-2.5">
                  <Field label={isHi ? 'वजन (kg)' : 'Weight (kg)'}>
                    <Input
                      inputMode="numeric"
                      value={weightKg}
                      onChange={(e) => setWeightKg(e.target.value)}
                      className="num font-mono"
                    />
                  </Field>
                  <Field label={isHi ? 'लक्ष्य कदम' : 'Target Steps'}>
                    <Input
                      inputMode="numeric"
                      value={calcSteps}
                      onChange={(e) => setCalcSteps(e.target.value)}
                      className="num font-mono"
                    />
                  </Field>
                  <Field label={isHi ? 'इन्क्लाइन (%)' : 'Incline (%)'}>
                    <Input
                      inputMode="numeric"
                      value={calcIncline}
                      onChange={(e) => setCalcIncline(e.target.value)}
                      className="num font-mono"
                    />
                  </Field>
                </div>

                <div className="mt-3.5 flex flex-col gap-2">
                  <div className="flex items-center justify-between font-mono text-[10.5px] text-mute">
                    <span>{isHi ? 'कदम स्लाइडर खींचें' : 'Drag Daily Steps Target'}</span>
                    <span className="num font-semibold text-white">
                      {parsedCalcSteps.toLocaleString('en-IN')} {isHi ? 'कदम' : 'steps'}
                    </span>
                  </div>
                  <VelocityScrubber
                    min={2000}
                    max={18000}
                    step={500}
                    value={Math.min(18000, Math.max(2000, parsedCalcSteps))}
                    ariaLabel="Daily steps slider"
                    formatBubble={(v) => `${(v / 1000).toFixed(1)}k · ${estimateWalkingBurnKcal(v, parsedWeight, parsedCalcIncline)} kcal`}
                    onChange={(v) => setCalcSteps(String(v))}
                  />
                </div>

                <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap">
                  {[6000, 8000, 10000, 12000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setCalcSteps(String(preset))}
                      className={cn(
                        'shrink-0 cursor-pointer rounded-lg border px-2.5 py-1.5 font-mono text-[11px] font-semibold whitespace-nowrap transition-colors',
                        Number(calcSteps) === preset
                          ? 'border-primary bg-primary/20 text-white'
                          : 'border-line-soft bg-ink/70 text-mute hover:text-silver',
                      )}
                    >
                      {preset.toLocaleString('en-IN')} {isHi ? 'कदम' : 'steps'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                <div className="rounded-xl border border-primary/35 bg-primary/10 p-2.5 sm:p-3">
                  <div className="truncate font-mono text-[9.5px] text-ember uppercase sm:text-[10px]">
                    {isHi ? 'अनुमानित बर्न' : 'Est. Burn'}
                  </div>
                  <div className="num mt-1 flex items-center gap-1 font-display text-xl font-bold text-white sm:text-2xl">
                    <Flame className="size-3.5 shrink-0 text-ember sm:size-4" />
                    {calcBurn}
                  </div>
                  <div className="font-mono text-[10px] text-silver">{isHi ? 'kcal / दिन' : 'kcal / day'}</div>
                </div>
                <div className="rounded-xl border border-lime/30 bg-lime/[0.08] p-2.5 sm:p-3">
                  <div className="truncate font-mono text-[9.5px] text-lime uppercase sm:text-[10px]">
                    {isHi ? 'दूरी' : 'Distance'}
                  </div>
                  <div className="num mt-1 font-display text-xl font-bold text-lime sm:text-2xl">{calcKm} km</div>
                  <div className="font-mono text-[10px] text-silver">
                    ~{Math.round(parsedCalcSteps / 115)} {isHi ? 'मिनट' : 'min walk'}
                  </div>
                </div>
                <div className="rounded-xl border border-line-soft bg-ink/70 p-2.5 sm:p-3">
                  <div className="truncate font-mono text-[9.5px] text-dim uppercase sm:text-[10px]">
                    {isHi ? 'साप्ताहिक' : 'Weekly Eq.'}
                  </div>
                  <div className="num mt-1 font-display text-xl font-bold text-white sm:text-2xl">
                    ~{Math.round((calcBurn * 7) / 100) / 10}k
                  </div>
                  <div className="font-mono text-[10px] text-silver">{isHi ? 'kcal / सप्ताह' : 'kcal / wk'}</div>
                </div>
              </div>
            </section>
          </div>

          {/* Walking & Steps Plan Cards */}
          <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
            {allWalkPlans.map((plan) => {
              const km = stepsToKm(plan.dailySteps)
              const burn = estimateWalkingBurnKcal(plan.dailySteps, parsedWeight, plan.inclinePct)
              const shareText = walkingPlanShareText({
                plan,
                weightKg: parsedWeight,
                memberName,
                gymName: settings?.gym_name,
                lang,
              })
              const hiSched = plan.hindiSchedule && plan.hindiSchedule.length > 0 ? plan.hindiSchedule : plan.schedule
              const hiTips = plan.hindiCoachTips && plan.hindiCoachTips.length > 0 ? plan.hindiCoachTips : plan.coachTips
              const bestTimeLabel = isHi ? plan.hindiBestTime || plan.bestTime : plan.bestTime
              return (
                <article key={plan.id} className="panel flex flex-col overflow-hidden">
                  <div className="relative flex min-h-34 w-full flex-col justify-between gap-3.5 overflow-hidden border-b border-line-soft p-3 sm:p-3.5">
                    <img
                      src={plan.image}
                      alt={plan.title}
                      className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-50"
                      loading="lazy"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink via-ink/65 to-transparent" />
                    <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
                      <Stamp status="active">
                        <Footprints className="size-3" />
                        {isHi ? plan.hindiGoal || plan.goal : plan.goal}
                      </Stamp>
                      <span className="rounded-md border border-line bg-ink/85 px-2 py-0.5 font-mono text-[10px] font-semibold text-lime uppercase">
                        {isHi ? LEVEL_LABELS_HI[plan.level] : plan.level}
                      </span>
                    </div>
                    <div className="relative z-10 min-w-0">
                      <h3 className="font-display text-lg leading-tight font-semibold tracking-wide text-white uppercase">
                        {isHi ? plan.hindiTitle || plan.title : plan.title}
                      </h3>
                      <div className="mt-0.5 truncate text-xs text-silver">{isHi ? plan.title : plan.hindiTitle}</div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-3 p-3.5 sm:p-4">
                    <div className="grid grid-cols-2 gap-2 rounded-xl border border-line-soft bg-ink/70 p-2.5 text-center sm:grid-cols-4">
                      <div>
                        <div className="font-mono text-[9.5px] text-dim uppercase">{isHi ? 'कदम' : 'Steps'}</div>
                        <div className="num font-mono text-xs font-bold text-white">
                          {plan.dailySteps.toLocaleString('en-IN')}
                        </div>
                      </div>
                      <div>
                        <div className="font-mono text-[9.5px] text-dim uppercase">{isHi ? 'दूरी' : 'Distance'}</div>
                        <div className="num font-mono text-xs font-bold text-lime">{km} km</div>
                      </div>
                      <div>
                        <div className="font-mono text-[9.5px] text-dim uppercase">{isHi ? 'समय / गति' : 'Time / Pace'}</div>
                        <div className="num font-mono text-xs font-semibold text-silver">
                          {plan.durationMins}m · {plan.inclinePct > 0 ? `${plan.inclinePct}%` : `${plan.paceKmh}k`}
                        </div>
                      </div>
                      <div>
                        <div className="font-mono text-[9.5px] text-dim uppercase">{isHi ? 'बर्न' : 'Est. Burn'}</div>
                        <div className="num font-mono text-xs font-bold text-ember">~{burn} kcal</div>
                      </div>
                    </div>

                    <div className="rounded-xl border border-line-soft bg-ink/60 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[10px] font-bold tracking-wider text-ember uppercase">
                        <span>{isHi ? 'दैनिक वॉक शेड्यूल' : isBoth ? 'Walking Split · वॉक शेड्यूल' : 'Daily Walking Split'}</span>
                        <span className="text-mute">{bestTimeLabel}</span>
                      </div>
                      <ul className="mt-1.5 flex flex-col gap-1.5 text-xs text-silver">
                        {(isHi ? hiSched : plan.schedule).map((s, idx) => (
                          <li key={idx}>
                            <div>• {s}</div>
                            {isBoth && hiSched[idx] && hiSched[idx] !== s && (
                              <div className="pl-2.5 text-[11px] text-mute">{hiSched[idx]}</div>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <ul className="flex flex-col gap-1 text-[11.5px] text-mute">
                      {(isHi ? hiTips : plan.coachTips).map((t, idx) => (
                        <li key={idx}>
                          <div>✓ {t}</div>
                          {isBoth && hiTips[idx] && hiTips[idx] !== t && (
                            <div className="pl-3 text-[11px] text-dim">{hiTips[idx]}</div>
                          )}
                        </li>
                      ))}
                    </ul>

                    <div className="flex flex-col gap-2 border-t border-line-soft pt-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                      <div className="grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap sm:items-center">
                        <Button size="sm" variant="outline" loading={busyKey === `${plan.id}-view`} onClick={() => void runWalkPdf(plan, 'view')}>
                          <ExternalLink className="size-3.5" />
                          <span>{isHi ? 'देखें' : 'View'}</span>
                        </Button>
                        <ProgressButton size="sm" variant="outline" doneLabel={isHi ? 'तैयार' : 'Saved'} onAction={() => runWalkPdf(plan, 'pdf')}>
                          <FileText className="size-3.5" />
                          <span>PDF</span>
                        </ProgressButton>
                        <ProgressButton size="sm" variant="outline" doneLabel={isHi ? 'शेयर' : 'Ready'} onAction={() => runWalkPdf(plan, 'share')}>
                          <Share2 className="size-3.5" />
                          <span>{isHi ? 'शेयर' : 'Share'}</span>
                        </ProgressButton>
                        {onApplyStepsGoal && (
                          <Button
                            size="sm"
                            className="col-span-3 sm:col-span-1"
                            onClick={() => onApplyStepsGoal(plan.dailySteps, plan.title)}
                          >
                            <Sparkles className="size-3.5" />
                            {isHi ? 'लक्ष्य सेट करें' : 'Set Goal'}
                          </Button>
                        )}
                      </div>

                      {memberPhone ? (
                        <MessageButtons
                          variant="labeled"
                          showLangToggle
                          phone={memberPhone}
                          context="walking & steps plan"
                          getText={(l) =>
                            walkingPlanShareText({
                              plan,
                              weightKg: parsedWeight,
                              memberName,
                              gymName: settings?.gym_name,
                              lang: l,
                            })
                          }
                        />
                      ) : (
                        <div className="grid grid-cols-2 gap-1.5 sm:flex sm:items-center">
                          <Button size="sm" variant="ghost" className="border border-line-soft sm:border-transparent" onClick={() => void copyText(plan.id, shareText)}>
                            {copiedId === plan.id ? <Check className="size-3.5 text-lime" /> : <Copy className="size-3.5" />}
                            {isHi ? 'कॉपी' : 'Copy'}
                          </Button>
                          <a
                            href={whatsappShareHref(shareText)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[10px] border border-lime/30 bg-lime/10 px-3 text-xs font-semibold text-lime hover:bg-lime/20 sm:h-8"
                          >
                            <Send className="size-3.5" />
                            WhatsApp
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        </div>
      )}

      {/* Custom Recipe Composer Dialog */}
      <Dialog
        open={recipeModalOpen}
        onOpenChange={setRecipeModalOpen}
        kicker="Indian Nutrition Kitchen"
        title="Create Custom Shareable Recipe"
        width="max-w-2xl"
        footer={
          <>
            <Button variant="ghost" onClick={() => setRecipeModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={saveCustomRecipe}>Add Recipe Card</Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Recipe Title *">
              <Input
                value={recipeDraft.title}
                onChange={(e) => setRecipeDraft((d) => ({ ...d, title: e.target.value }))}
                placeholder="e.g. Desi Sprouts Paneer Tikki"
              />
            </Field>
            <Field label="Hindi Title (optional)">
              <Input
                value={recipeDraft.hindiTitle}
                onChange={(e) => setRecipeDraft((d) => ({ ...d, hindiTitle: e.target.value }))}
                placeholder="अंकुरित पनीर टिक्की"
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <Field label="Diet Type">
              <NativeSelect
                value={recipeDraft.dietType}
                onChange={(e) => setRecipeDraft((d) => ({ ...d, dietType: e.target.value as DietType }))}
              >
                <option value="veg">Pure Veg</option>
                <option value="budget_desi">Desi Budget Veg</option>
                <option value="eggetarian">Eggetarian</option>
                <option value="non_veg">Non-Veg Desi</option>
              </NativeSelect>
            </Field>
            <Field label="Meal Slot">
              <NativeSelect
                value={recipeDraft.mealTag}
                onChange={(e) => setRecipeDraft((d) => ({ ...d, mealTag: e.target.value as IndianRecipe['mealTag'] }))}
              >
                <option value="Breakfast">Breakfast</option>
                <option value="Lunch">Lunch</option>
                <option value="Dinner">Dinner</option>
                <option value="Pre-Workout">Pre-Workout</option>
                <option value="Post-Workout">Post-Workout</option>
                <option value="Snack">Snack</option>
              </NativeSelect>
            </Field>
            <Field label="Prep Mins">
              <Input inputMode="numeric" value={recipeDraft.prepMins} onChange={(e) => setRecipeDraft((d) => ({ ...d, prepMins: e.target.value }))} className="num font-mono" />
            </Field>
            <Field label="Est. Cost ₹">
              <Input inputMode="numeric" value={recipeDraft.approxInr} onChange={(e) => setRecipeDraft((d) => ({ ...d, approxInr: e.target.value }))} className="num font-mono" />
            </Field>
          </div>
          <div className="grid grid-cols-4 gap-2">
            <Field label="Kcal">
              <Input inputMode="numeric" value={recipeDraft.kcal} onChange={(e) => setRecipeDraft((d) => ({ ...d, kcal: e.target.value }))} className="num font-mono" />
            </Field>
            <Field label="Protein (g)">
              <Input inputMode="numeric" value={recipeDraft.protein_g} onChange={(e) => setRecipeDraft((d) => ({ ...d, protein_g: e.target.value }))} className="num font-mono" />
            </Field>
            <Field label="Carbs (g)">
              <Input inputMode="numeric" value={recipeDraft.carbs_g} onChange={(e) => setRecipeDraft((d) => ({ ...d, carbs_g: e.target.value }))} className="num font-mono" />
            </Field>
            <Field label="Fat (g)">
              <Input inputMode="numeric" value={recipeDraft.fat_g} onChange={(e) => setRecipeDraft((d) => ({ ...d, fat_g: e.target.value }))} className="num font-mono" />
            </Field>
          </div>
          <Field label="Ingredients (one per line)">
            <Textarea rows={3} value={recipeDraft.ingredients} onChange={(e) => setRecipeDraft((d) => ({ ...d, ingredients: e.target.value }))} />
          </Field>
          <Field label="Cooking Steps (one per line)">
            <Textarea rows={3} value={recipeDraft.steps} onChange={(e) => setRecipeDraft((d) => ({ ...d, steps: e.target.value }))} />
          </Field>
          <Field label="Coach Tip">
            <Input value={recipeDraft.coachTip} onChange={(e) => setRecipeDraft((d) => ({ ...d, coachTip: e.target.value }))} />
          </Field>
        </div>
      </Dialog>

      {/* Custom Walking Plan Dialog */}
      <Dialog
        open={walkModalOpen}
        onOpenChange={setWalkModalOpen}
        kicker="Walking & Daily Activity"
        title="Create Custom Walking / Steps Plan"
        width="max-w-xl"
        footer={
          <>
            <Button variant="ghost" onClick={() => setWalkModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={saveCustomWalk}>Add Walking Plan</Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Plan Title *">
              <Input
                value={walkDraft.title}
                onChange={(e) => setWalkDraft((d) => ({ ...d, title: e.target.value }))}
                placeholder="e.g. 9,000 Steps Belly-Fat Walk"
              />
            </Field>
            <Field label="Hindi Title (optional)">
              <Input
                value={walkDraft.hindiTitle}
                onChange={(e) => setWalkDraft((d) => ({ ...d, hindiTitle: e.target.value }))}
                placeholder="9,000 कदम फैट-बर्न वॉक"
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <Field label="Daily Steps">
              <Input inputMode="numeric" value={walkDraft.dailySteps} onChange={(e) => setWalkDraft((d) => ({ ...d, dailySteps: e.target.value }))} className="num font-mono" />
            </Field>
            <Field label="Duration (min)">
              <Input inputMode="numeric" value={walkDraft.durationMins} onChange={(e) => setWalkDraft((d) => ({ ...d, durationMins: e.target.value }))} className="num font-mono" />
            </Field>
            <Field label="Pace (km/h)">
              <Input inputMode="decimal" value={walkDraft.paceKmh} onChange={(e) => setWalkDraft((d) => ({ ...d, paceKmh: e.target.value }))} className="num font-mono" />
            </Field>
            <Field label="Incline (%)">
              <Input inputMode="numeric" value={walkDraft.inclinePct} onChange={(e) => setWalkDraft((d) => ({ ...d, inclinePct: e.target.value }))} className="num font-mono" />
            </Field>
          </div>
          <Field label="Best Time">
            <Input value={walkDraft.bestTime} onChange={(e) => setWalkDraft((d) => ({ ...d, bestTime: e.target.value }))} />
          </Field>
          <Field label="Daily Walking Split (one per line)">
            <Textarea rows={3} value={walkDraft.schedule} onChange={(e) => setWalkDraft((d) => ({ ...d, schedule: e.target.value }))} />
          </Field>
          <Field label="Coach Tips (one per line)">
            <Textarea rows={2} value={walkDraft.coachTips} onChange={(e) => setWalkDraft((d) => ({ ...d, coachTips: e.target.value }))} />
          </Field>
        </div>
      </Dialog>
    </div>
  )
}
