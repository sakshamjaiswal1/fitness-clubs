import { Droplets, Flame, IndianRupee, Utensils } from 'lucide-react'
import { DIET_TYPE_LABELS, DIET_TYPE_LABELS_HI, type DietType } from '@config/nutritionEngine'
import type { MessageLang } from '@/lib/types'
import { cn } from '@/lib/utils'

export interface Diet3DPlateProps {
  title?: string
  dietType?: DietType
  kcal: number
  proteinG: number
  carbsG: number
  fatG: number
  waterL?: number
  budgetInr?: number
  lang?: MessageLang
  compact?: boolean
  className?: string
}

interface PlateDish {
  role: string
  hindiRole: string
  name: string
  hindiName: string
  image: string
  accentClass: string
}

const THALI_BY_DIET: Record<DietType, PlateDish[]> = {
  veg: [
    {
      role: 'Main Protein',
      hindiRole: 'मुख्य प्रोटीन',
      name: 'Paneer Bhurji / Chilla',
      hindiName: 'पनीर भुर्जी / चीला',
      image: '/images/foods/paneer_bhurji.jpg',
      accentClass: 'text-lime',
    },
    {
      role: 'Clean Carbs',
      hindiRole: 'साफ़ कार्ब्स',
      name: 'Wheat Phulka & Dal',
      hindiName: 'गेहूँ की रोटी व दाल',
      image: '/images/foods/roti.jpg',
      accentClass: 'text-amber',
    },
    {
      role: 'Breakfast / Snack',
      hindiRole: 'नाश्ता / स्नैक',
      name: 'Moong Dal Chilla',
      hindiName: 'मूंग दाल चीला',
      image: '/images/foods/moong_chilla.jpg',
      accentClass: 'text-ember',
    },
    {
      role: 'Gut & Fiber',
      hindiRole: 'पाचन व फाइबर',
      name: 'Dahi & Kachumber',
      hindiName: 'दही व कचूमर सलाद',
      image: '/images/foods/dahi.jpg',
      accentClass: 'text-sky',
    },
  ],
  budget_desi: [
    {
      role: 'Budget Protein',
      hindiRole: 'बजट प्रोटीन',
      name: 'Soya Chunks Pulao',
      hindiName: 'सोया चंक्स पुलाव',
      image: '/images/foods/soya_pulao.jpg',
      accentClass: 'text-lime',
    },
    {
      role: 'Mass Carbs',
      hindiRole: 'ऊर्जा कार्ब्स',
      name: 'Rajma Chawal Bowl',
      hindiName: 'राजमा चावल बाउल',
      image: '/images/foods/rajma_chawal.jpg',
      accentClass: 'text-amber',
    },
    {
      role: 'Desi Shake',
      hindiRole: 'देसी शेक',
      name: 'Chana Sattu Cooler',
      hindiName: 'चना सत्तू कूलर',
      image: '/images/foods/sattu_drink.jpg',
      accentClass: 'text-ember',
    },
    {
      role: 'Crunchy Snack',
      hindiRole: 'हेल्दी स्नैक',
      name: 'Sprouts & Chana',
      hindiName: 'अंकुरित मूंग व चना',
      image: '/images/foods/sprouts_chaat.jpg',
      accentClass: 'text-sky',
    },
  ],
  eggetarian: [
    {
      role: 'Main Protein',
      hindiRole: 'मुख्य प्रोटीन',
      name: 'Desi Egg Bhurji',
      hindiName: 'देसी अंडा भुर्जी',
      image: '/images/foods/egg_bhurji.jpg',
      accentClass: 'text-lime',
    },
    {
      role: 'Pre/Post Eggs',
      hindiRole: 'उबले अंडे',
      name: 'Boiled Eggs',
      hindiName: 'उबले अंडे (सफेदी)',
      image: '/images/foods/boiled_eggs.jpg',
      accentClass: 'text-amber',
    },
    {
      role: 'Home Carbs',
      hindiRole: 'घर के कार्ब्स',
      name: 'Dal Khichdi & Roti',
      hindiName: 'दाल खिचड़ी व रोटी',
      image: '/images/foods/dal_khichdi.jpg',
      accentClass: 'text-ember',
    },
    {
      role: 'Fresh Side',
      hindiRole: 'ताज़ा सलाद',
      name: 'Kachumber & Dahi',
      hindiName: 'कचूमर व दही',
      image: '/images/foods/green_salad.jpg',
      accentClass: 'text-sky',
    },
  ],
  non_veg: [
    {
      role: 'Lean Protein',
      hindiRole: 'लीन प्रोटीन',
      name: 'Tandoori Tawa Chicken',
      hindiName: 'तंदूरी तवा चिकन',
      image: '/images/foods/tandoori_chicken.jpg',
      accentClass: 'text-lime',
    },
    {
      role: 'Omega-3 Dinner',
      hindiRole: 'ओमेगा-3 डिनर',
      name: 'Masala Fish Tikka',
      hindiName: 'मसाला फिश टिक्का',
      image: '/images/foods/fish_tikka.jpg',
      accentClass: 'text-amber',
    },
    {
      role: 'Fuel Carbs',
      hindiRole: 'कार्ब्स ईंधन',
      name: 'Steamed Rice & Dal',
      hindiName: 'चावल व अरहर दाल',
      image: '/images/foods/rice.jpg',
      accentClass: 'text-ember',
    },
    {
      role: 'Morning Protein',
      hindiRole: 'सुबह का प्रोटीन',
      name: 'Egg Bhurji & Salad',
      hindiName: 'अंडा भुर्जी व सलाद',
      image: '/images/foods/egg_bhurji.jpg',
      accentClass: 'text-sky',
    },
  ],
}

function DishPhotoTile({
  dish,
  lang,
  large,
}: {
  dish: PlateDish
  lang: MessageLang
  large?: boolean
}) {
  const roleLabel = lang === 'hi' ? dish.hindiRole : dish.role
  const nameLabel =
    lang === 'hi'
      ? dish.hindiName
      : lang === 'both'
        ? `${dish.name} · ${dish.hindiName}`
        : dish.name

  return (
    <div className="relative h-full min-h-0 w-full overflow-hidden rounded-xl border border-line-soft bg-ink">
      <img
        src={dish.image}
        alt={dish.name}
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 hover:scale-105"
        loading="lazy"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/95 via-ink/25 to-transparent" />
      <div className={cn('absolute right-2 bottom-1.5 left-2', large && 'sm:right-2.5 sm:bottom-2 sm:left-2.5')}>
        <div
          className={cn(
            'truncate font-mono font-bold uppercase',
            large ? 'text-[9px] sm:text-[10px]' : 'text-[8.5px]',
            dish.accentClass,
          )}
        >
          {roleLabel}
        </div>
        <div className={cn('truncate font-semibold text-white', large ? 'text-xs sm:text-sm' : 'text-[11px]')}>
          {nameLabel}
        </div>
      </div>
    </div>
  )
}

/**
 * Real Indian Food Thali & Daily Macro Plate showcase using authentic open-source
 * Indian dish photography tailored to Veg, Desi Budget, Eggetarian, or Non-Veg plans.
 */
export function Diet3DPlate({
  title = 'Daily Indian Meal Plate',
  dietType = 'veg',
  kcal,
  proteinG,
  carbsG,
  fatG,
  waterL = 3.5,
  budgetInr,
  lang = 'en',
  compact = false,
  className,
}: Diet3DPlateProps) {
  const dishes = THALI_BY_DIET[dietType] ?? THALI_BY_DIET.veg
  const hero = dishes[0]!
  const sides = dishes.slice(1)

  const totalMacroKcal = Math.max(1, proteinG * 4 + carbsG * 4 + fatG * 9)
  const pPct = Math.round(((proteinG * 4) / totalMacroKcal) * 100)
  const cPct = Math.round(((carbsG * 4) / totalMacroKcal) * 100)
  const fPct = Math.max(0, 100 - pPct - cPct)
  const isHi = lang === 'hi'
  const dietBadge = isHi ? DIET_TYPE_LABELS_HI[dietType] : DIET_TYPE_LABELS[dietType]

  return (
    <div className={cn('flex min-w-0 max-w-full flex-col overflow-hidden rounded-2xl border border-line bg-ink/90', className)}>
      {/* Header Strip */}
      <div className="flex items-center justify-between gap-2 border-b border-line-soft bg-coal/85 px-3 py-2.5 sm:px-3.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-lime/40 bg-lime/15 px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-lime uppercase">
            <Utensils className="size-3" />
            {dietBadge}
          </span>
          <span className="truncate font-mono text-[11px] text-silver">{title}</span>
        </div>
        <span className="num inline-flex shrink-0 items-center gap-1 font-mono text-xs font-bold text-ember">
          <Flame className="size-3.5" />
          {kcal} kcal
        </span>
      </div>

      {/* Mobile: Clean 2x2 real-dish photo grid so all 4 dishes are large & legible */}
      <div
        className={cn(
          'grid grid-cols-2 grid-rows-2 gap-1.5 overflow-hidden bg-coal/60 p-2 sm:hidden',
          compact ? 'h-[200px]' : 'h-[230px]',
        )}
      >
        {dishes.map((dish) => (
          <DishPhotoTile key={dish.name} dish={dish} lang={lang} />
        ))}
      </div>

      {/* Desktop / Tablet: Hero Dish + 3 Locked Side-Dish Tiles (strict min-h-0 prevents overflow) */}
      <div
        className={cn(
          'hidden overflow-hidden bg-coal/60 p-2 sm:grid sm:grid-cols-12 sm:gap-1.5',
          compact ? 'sm:h-[210px]' : 'sm:h-[260px]',
        )}
      >
        <div className="col-span-7 h-full min-h-0 overflow-hidden">
          <DishPhotoTile dish={hero} lang={lang} large />
        </div>
        <div className="col-span-5 grid h-full min-h-0 grid-rows-[repeat(3,minmax(0,1fr))] gap-1.5 overflow-hidden">
          {sides.map((dish) => (
            <DishPhotoTile key={dish.name} dish={dish} lang={lang} />
          ))}
        </div>
      </div>

      {/* Macro Proportion Bar */}
      <div className="relative z-10 flex h-1.5 w-full shrink-0 overflow-hidden bg-coal">
        <div className="bg-lime transition-[width] duration-300" style={{ width: `${pPct}%` }} />
        <div className="bg-amber transition-[width] duration-300" style={{ width: `${cPct}%` }} />
        <div className="bg-primary transition-[width] duration-300" style={{ width: `${fPct}%` }} />
      </div>

      {/* Macro KPI Tiles */}
      <div className="relative z-10 grid grid-cols-2 gap-2 border-t border-line-soft bg-coal/75 p-2.5 sm:grid-cols-4 sm:p-3">
        <div className="rounded-lg border border-lime/25 bg-lime/[0.06] px-2.5 py-1.5">
          <div className="truncate font-mono text-[9.5px] text-lime uppercase">
            {isHi ? `प्रोटीन (${pPct}%)` : `Protein (${pPct}%)`}
          </div>
          <div className="num font-mono text-sm font-bold text-white">{proteinG}g</div>
        </div>
        <div className="rounded-lg border border-amber/25 bg-amber/[0.06] px-2.5 py-1.5">
          <div className="truncate font-mono text-[9.5px] text-amber uppercase">
            {isHi ? `कार्ब्स (${cPct}%)` : `Carbs (${cPct}%)`}
          </div>
          <div className="num font-mono text-sm font-bold text-white">{carbsG}g</div>
        </div>
        <div className="rounded-lg border border-primary/30 bg-primary/[0.07] px-2.5 py-1.5">
          <div className="truncate font-mono text-[9.5px] text-ember uppercase">
            {isHi ? `फैट (${fPct}%)` : `Fats (${fPct}%)`}
          </div>
          <div className="num font-mono text-sm font-bold text-white">{fatG}g</div>
        </div>
        <div className="rounded-lg border border-sky/25 bg-sky/[0.06] px-2.5 py-1.5">
          <div className="flex items-center gap-1 truncate font-mono text-[9.5px] text-sky uppercase">
            <Droplets className="size-3 shrink-0" />
            {budgetInr ? (isHi ? 'पानी · ₹/दिन' : 'Water · ₹/d') : isHi ? 'पानी' : 'Water'}
          </div>
          <div className="num flex items-center gap-1.5 font-mono text-sm font-bold text-white">
            {waterL}L
            {budgetInr ? (
              <span className="inline-flex items-center text-[11px] text-silver">
                <IndianRupee className="size-3" />
                {budgetInr}
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  )
}
