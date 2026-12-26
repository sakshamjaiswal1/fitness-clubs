import type { FitnessGoal } from './fitnessMath'

export type DietType = 'veg' | 'eggetarian' | 'non_veg' | 'budget_desi'
export type FoodDietTag = 'veg' | 'egg' | 'non_veg'
export type FoodCategory = 'protein' | 'grains' | 'dal_sabzi' | 'snacks' | 'dairy_fats' | 'drinks'

export interface ProgramMeta {
  diet_type?: DietType
  target_kcal?: number
  protein_g?: number
  carbs_g?: number
  fat_g?: number
  fiber_g?: number
  water_l?: number
  budget_per_day_inr?: number
  split?: string
  days_per_week?: number
  session_mins?: number
  duration_weeks?: number
  est_burn_kcal?: number
  daily_steps_target?: number
  progression_rule?: string
  swaps?: string[]
  guidelines?: string[]
}

export interface RichProgramBlock {
  label: string
  items: string[]
  time?: string
  kcal?: number
  protein_g?: number
  carbs_g?: number
  fat_g?: number
  tip?: string
  focus?: string
  warmup?: string
  cardio?: string
  est_mins?: number
}

export interface IndianFoodItem {
  id: string
  name: string
  hindi: string
  category: FoodCategory
  diet: FoodDietTag
  serving: string
  kcal: number
  protein_g: number
  carbs_g: number
  fat_g: number
  approxInr: number
  image: string
}

export interface LoggedFoodEntry {
  id: string
  slot: MealSlot
  food_id?: string
  name: string
  serving: string
  servings: number
  kcal: number
  protein_g: number
  carbs_g: number
  fat_g: number
}

export type MealSlot =
  | 'Early Morning'
  | 'Breakfast'
  | 'Mid-Morning'
  | 'Lunch'
  | 'Pre-Workout'
  | 'Post-Workout'
  | 'Dinner'
  | 'Bedtime'

export const MEAL_SLOTS: MealSlot[] = [
  'Early Morning',
  'Breakfast',
  'Mid-Morning',
  'Lunch',
  'Pre-Workout',
  'Post-Workout',
  'Dinner',
  'Bedtime',
]

export const DIET_TYPE_LABELS: Record<DietType, string> = {
  veg: 'Pure Veg',
  budget_desi: 'Desi Budget Veg',
  eggetarian: 'Eggetarian',
  non_veg: 'Non-Veg Desi',
}

export const DIET_TYPE_LABELS_HI: Record<DietType, string> = {
  veg: 'शुद्ध शाकाहारी',
  budget_desi: 'देसी बजट वेज',
  eggetarian: 'एगेटेरियन (अंडा)',
  non_veg: 'नॉन-वेज देसी',
}

export const FOOD_CATEGORY_LABELS: Record<FoodCategory, string> = {
  protein: 'High-Protein Desi',
  grains: 'Roti, Rice & Grains',
  dal_sabzi: 'Dal & Ghar Sabzi',
  snacks: 'Indian Breakfast & Snacks',
  dairy_fats: 'Dahi, Milk & Nuts',
  drinks: 'Shakes & Supplements',
}

export const FOOD_CATEGORY_LABELS_HI: Record<FoodCategory, string> = {
  protein: 'हाई-प्रोटीन देसी',
  grains: 'रोटी, चावल व अनाज',
  dal_sabzi: 'दाल व घर की सब्ज़ी',
  snacks: 'नाश्ता व हेल्दी स्नैक्स',
  dairy_fats: 'दही, दूध व मेवे',
  drinks: 'शेक व ड्रिंक्स',
}

export const MEAL_SLOT_LABELS_HI: Record<MealSlot, string> = {
  'Early Morning': 'सुबह खाली पेट',
  Breakfast: 'नाश्ता',
  'Mid-Morning': 'मिड-मॉर्निंग',
  Lunch: 'दोपहर का भोजन',
  'Pre-Workout': 'प्री-वर्कआउट',
  'Post-Workout': 'पोस्ट-वर्कआउट',
  Dinner: 'रात का भोजन',
  Bedtime: 'सोने से पहले',
}

export const GOAL_LABELS_HI: Record<FitnessGoal, string> = {
  fat_loss: 'फैट लॉस',
  muscle_gain: 'मसल गेन',
  strength: 'ताकत (स्ट्रेंथ)',
  mobility: 'मोबिलिटी व फ्लेक्सिबिलिटी',
  general: 'जनरल फिटनेस',
}

export const LEVEL_LABELS_HI: Record<'beginner' | 'intermediate' | 'advanced', string> = {
  beginner: 'बेसिक / शुरुआती',
  intermediate: 'मध्यम (इंटरमीडिएट)',
  advanced: 'एडवांस्ड',
}

/**
 * 44 practical Indian local gym & home foods with realistic portions and macro values (IFCT / NIN reference).
 */
export const INDIAN_FOODS: IndianFoodItem[] = [
  // High-Protein Desi Staples
  { id: 'paneer-100', name: 'Paneer (Low-Fat / Home)', hindi: 'पनीर 100g', category: 'protein', diet: 'veg', serving: '100g', kcal: 245, protein_g: 18, carbs_g: 3, fat_g: 18, approxInr: 42, image: '/images/foods/paneer.jpg' },
  { id: 'soya-50', name: 'Soya Chunks (Dry Weight)', hindi: 'सोया चंक्स 50g', category: 'protein', diet: 'veg', serving: '50g dry', kcal: 172, protein_g: 26, carbs_g: 16, fat_g: 0.5, approxInr: 12, image: '/images/foods/soya_chunks.jpg' },
  { id: 'tofu-100', name: 'Tofu / Soya Paneer', hindi: 'टोफू 100g', category: 'protein', diet: 'veg', serving: '100g', kcal: 115, protein_g: 13, carbs_g: 2, fat_g: 6, approxInr: 30, image: '/images/foods/paneer.jpg' },
  { id: 'sattu-50', name: 'Chana Sattu (Roasted)', hindi: 'चना सत्तू 50g', category: 'protein', diet: 'veg', serving: '50g (3 tbsp)', kcal: 195, protein_g: 11, carbs_g: 31, fat_g: 3, approxInr: 10, image: '/images/foods/sattu_drink.jpg' },
  { id: 'chana-40', name: 'Bhuna / Roasted Chana', hindi: 'भुना चना 40g', category: 'protein', diet: 'veg', serving: '40g', kcal: 145, protein_g: 9, carbs_g: 23, fat_g: 2, approxInr: 8, image: '/images/foods/roasted_chana.jpg' },
  { id: 'sprouts-100', name: 'Moong + Kala Chana Sprouts', hindi: 'अंकुरित मूंग चना', category: 'protein', diet: 'veg', serving: '100g bowl', kcal: 120, protein_g: 9, carbs_g: 19, fat_g: 1, approxInr: 12, image: '/images/foods/sprouts_chaat.jpg' },
  { id: 'egg-whole', name: 'Boiled Whole Egg', hindi: 'उबला अंडा (पूरा)', category: 'protein', diet: 'egg', serving: '1 large egg', kcal: 74, protein_g: 6.3, carbs_g: 0.6, fat_g: 5, approxInr: 7, image: '/images/foods/boiled_eggs.jpg' },
  { id: 'egg-white', name: 'Boiled Egg Whites (3)', hindi: '3 अंडे का सफेद भाग', category: 'protein', diet: 'egg', serving: '3 whites', kcal: 51, protein_g: 11, carbs_g: 0.7, fat_g: 0.2, approxInr: 21, image: '/images/foods/boiled_eggs.jpg' },
  { id: 'egg-bhurji', name: 'Desi Egg Bhurji (2W + 3Wh)', hindi: 'अंडा भुर्जी', category: 'protein', diet: 'egg', serving: '1 plate', kcal: 245, protein_g: 24, carbs_g: 5, fat_g: 14, approxInr: 35, image: '/images/foods/egg_bhurji.jpg' },
  { id: 'chicken-150', name: 'Tawa / Tandoori Chicken Breast', hindi: 'तवा चिकन ब्रेस्ट 150g', category: 'protein', diet: 'non_veg', serving: '150g cooked', kcal: 245, protein_g: 42, carbs_g: 2, fat_g: 6, approxInr: 65, image: '/images/foods/tandoori_chicken.jpg' },
  { id: 'chicken-curry', name: 'Home Chicken Curry (Light Oil)', hindi: 'चिकन करी (कम तेल)', category: 'protein', diet: 'non_veg', serving: '150g bowl', kcal: 285, protein_g: 34, carbs_g: 6, fat_g: 13, approxInr: 70, image: '/images/foods/chicken_curry.jpg' },
  { id: 'fish-150', name: 'Grilled / Tawa Rohu Fish', hindi: 'तवा मछली 150g', category: 'protein', diet: 'non_veg', serving: '150g', kcal: 210, protein_g: 30, carbs_g: 2, fat_g: 9, approxInr: 75, image: '/images/foods/fish_tikka.jpg' },

  // Roti, Rice & Grains
  { id: 'roti-wheat', name: 'Wheat Phulka Roti (No Ghee)', hindi: 'गेहूँ की रोटी', category: 'grains', diet: 'veg', serving: '1 medium roti', kcal: 85, protein_g: 3, carbs_g: 17, fat_g: 0.6, approxInr: 5, image: '/images/foods/roti.jpg' },
  { id: 'roti-multigrain', name: 'Multigrain / Jowar / Bajra Roti', hindi: 'मल्टीग्रेन / ज्वार रोटी', category: 'grains', diet: 'veg', serving: '1 roti', kcal: 95, protein_g: 3.4, carbs_g: 18, fat_g: 1, approxInr: 7, image: '/images/foods/roti.jpg' },
  { id: 'paratha-aloo', name: 'Home Aloo / Paneer Paratha (Light)', hindi: 'पराठा (1 चम्मच घी)', category: 'grains', diet: 'veg', serving: '1 paratha', kcal: 240, protein_g: 7, carbs_g: 34, fat_g: 8, approxInr: 18, image: '/images/foods/roti.jpg' },
  { id: 'rice-150', name: 'Steamed White / Jeera Rice', hindi: 'उबले चावल 150g', category: 'grains', diet: 'veg', serving: '150g cooked', kcal: 195, protein_g: 4, carbs_g: 42, fat_g: 0.5, approxInr: 10, image: '/images/foods/rice.jpg' },
  { id: 'brown-rice-150', name: 'Brown Rice (Cooked)', hindi: 'ब्राउन राइस 150g', category: 'grains', diet: 'veg', serving: '150g cooked', kcal: 175, protein_g: 4.2, carbs_g: 36, fat_g: 1.4, approxInr: 15, image: '/images/foods/soya_pulao.jpg' },
  { id: 'oats-50', name: 'Rolled / Masala Oats (Dry)', hindi: 'ओट्स 50g', category: 'grains', diet: 'veg', serving: '50g dry', kcal: 190, protein_g: 6.5, carbs_g: 33, fat_g: 3.5, approxInr: 12, image: '/images/foods/masala_oats.jpg' },
  { id: 'daliya-150', name: 'Veg Daliya / Cracked Wheat', hindi: 'सब्ज़ी दलिया', category: 'grains', diet: 'veg', serving: '1 bowl (150g)', kcal: 170, protein_g: 6, carbs_g: 32, fat_g: 2, approxInr: 10, image: '/images/foods/masala_oats.jpg' },
  { id: 'bread-brown', name: 'Whole Wheat Brown Bread', hindi: 'ब्राउन ब्रेड (2 स्लाइस)', category: 'grains', diet: 'veg', serving: '2 slices', kcal: 145, protein_g: 6, carbs_g: 26, fat_g: 2, approxInr: 10, image: '/images/foods/egg_bhurji.jpg' },

  // Dal & Ghar Sabzi
  { id: 'dal-moong', name: 'Yellow Moong / Toor Dal', hindi: 'मूंग / अरहर दाल', category: 'dal_sabzi', diet: 'veg', serving: '1 katori (150ml)', kcal: 115, protein_g: 7, carbs_g: 18, fat_g: 1.5, approxInr: 12, image: '/images/foods/dal_tadka.jpg' },
  { id: 'rajma-chole', name: 'Rajma / Chole / Kala Chana Curry', hindi: 'राजमा / छोले', category: 'dal_sabzi', diet: 'veg', serving: '1 katori (160g)', kcal: 175, protein_g: 9, carbs_g: 27, fat_g: 3.5, approxInr: 16, image: '/images/foods/rajma_chawal.jpg' },
  { id: 'sabzi-green', name: 'Seasonal Green Sabzi (Palak/Bhindi/Lauki)', hindi: 'हरी सब्ज़ी (कम तेल)', category: 'dal_sabzi', diet: 'veg', serving: '1 katori', kcal: 95, protein_g: 3, carbs_g: 12, fat_g: 4, approxInr: 14, image: '/images/foods/palak_sabzi.jpg' },
  { id: 'salad-kachumber', name: 'Cucumber Tomato Kachumber Salad', hindi: 'कचूमर सलाद', category: 'dal_sabzi', diet: 'veg', serving: '1 full plate', kcal: 45, protein_g: 1.5, carbs_g: 9, fat_g: 0.3, approxInr: 10, image: '/images/foods/green_salad.jpg' },
  { id: 'khichdi-bowl', name: 'Moong Dal Khichdi', hindi: 'मूंग दाल खिचड़ी', category: 'dal_sabzi', diet: 'veg', serving: '1 large bowl (250g)', kcal: 275, protein_g: 11, carbs_g: 46, fat_g: 5, approxInr: 20, image: '/images/foods/dal_khichdi.jpg' },

  // Indian Breakfast & Snacks
  { id: 'poha-bowl', name: 'Kanda / Peanut Poha', hindi: 'पोहा + मूंगफली', category: 'snacks', diet: 'veg', serving: '1 bowl (180g)', kcal: 250, protein_g: 6, carbs_g: 42, fat_g: 6.5, approxInr: 15, image: '/images/foods/poha.jpg' },
  { id: 'moong-chilla', name: 'Moong Dal / Besan Chilla (2)', hindi: '2 मूंग दाल / बेसन चीला', category: 'snacks', diet: 'veg', serving: '2 medium chillas', kcal: 240, protein_g: 13, carbs_g: 32, fat_g: 6, approxInr: 18, image: '/images/foods/moong_chilla.jpg' },
  { id: 'idli-sambar', name: 'Steamed Idli (3) + Sambar', hindi: '3 इडली + सांभर', category: 'snacks', diet: 'veg', serving: '3 idlis + bowl', kcal: 265, protein_g: 9, carbs_g: 52, fat_g: 2.5, approxInr: 25, image: '/images/foods/idli_sambar.jpg' },
  { id: 'upma-bowl', name: 'Suji Veg Upma', hindi: 'सूजी उपमा', category: 'snacks', diet: 'veg', serving: '1 bowl (180g)', kcal: 240, protein_g: 6, carbs_g: 38, fat_g: 7, approxInr: 15, image: '/images/foods/upma.jpg' },
  { id: 'makhana-30', name: 'Roasted Makhana (Fox Nuts)', hindi: 'भुना मखाना 30g', category: 'snacks', diet: 'veg', serving: '30g bowl', kcal: 110, protein_g: 3, carbs_g: 22, fat_g: 0.5, approxInr: 25, image: '/images/foods/roasted_chana.jpg' },
  { id: 'banana-1', name: 'Banana (Medium)', hindi: 'केला (1 मध्यम)', category: 'snacks', diet: 'veg', serving: '1 banana', kcal: 105, protein_g: 1.3, carbs_g: 27, fat_g: 0.3, approxInr: 6, image: '/images/foods/banana.jpg' },
  { id: 'apple-guava', name: 'Apple / Guava / Papaya', hindi: 'सेब / अमरूद / पपीता', category: 'snacks', diet: 'veg', serving: '150g serving', kcal: 80, protein_g: 1.5, carbs_g: 19, fat_g: 0.4, approxInr: 18, image: '/images/foods/green_salad.jpg' },
  { id: 'sweet-potato', name: 'Boiled Shakarkandi (Sweet Potato)', hindi: 'उबली शकरकंदी 150g', category: 'snacks', diet: 'veg', serving: '150g', kcal: 135, protein_g: 2.4, carbs_g: 31, fat_g: 0.2, approxInr: 12, image: '/images/foods/banana.jpg' },

  // Dairy & Healthy Fats
  { id: 'dahi-150', name: 'Homemade Curd / Dahi (Toned)', hindi: 'घर का दही 150g', category: 'dairy_fats', diet: 'veg', serving: '1 katori (150g)', kcal: 95, protein_g: 5.5, carbs_g: 7, fat_g: 4.5, approxInr: 12, image: '/images/foods/dahi.jpg' },
  { id: 'milk-250', name: 'Toned Milk / Haldi Doodh', hindi: 'टोंड दूध 250ml', category: 'dairy_fats', diet: 'veg', serving: '1 glass (250ml)', kcal: 150, protein_g: 8, carbs_g: 12, fat_g: 7.5, approxInr: 15, image: '/images/foods/milk_shake.jpg' },
  { id: 'chaach-250', name: 'Masala Chaach / Buttermilk', hindi: 'मसाला छाछ 250ml', category: 'dairy_fats', diet: 'veg', serving: '1 glass', kcal: 48, protein_g: 3, carbs_g: 5, fat_g: 1.5, approxInr: 8, image: '/images/foods/sattu_drink.jpg' },
  { id: 'peanuts-30', name: 'Roasted Peanuts (Moongfali)', hindi: 'भुनी मूंगफली 30g', category: 'dairy_fats', diet: 'veg', serving: '30g handful', kcal: 175, protein_g: 7.5, carbs_g: 5, fat_g: 15, approxInr: 8, image: '/images/foods/almonds.jpg' },
  { id: 'pb-1tbsp', name: 'Unsweetened Peanut Butter', hindi: 'पीनट बटर 1 चम्मच', category: 'dairy_fats', diet: 'veg', serving: '1 tbsp (16g)', kcal: 96, protein_g: 4.5, carbs_g: 3, fat_g: 8, approxInr: 10, image: '/images/foods/peanut_butter.jpg' },
  { id: 'almonds-10', name: 'Soaked Almonds (10 pcs)', hindi: '10 भीगे बादाम', category: 'dairy_fats', diet: 'veg', serving: '10 almonds (~14g)', kcal: 82, protein_g: 3, carbs_g: 3, fat_g: 7, approxInr: 14, image: '/images/foods/almonds.jpg' },
  { id: 'ghee-1tsp', name: 'Desi Cow Ghee (1 tsp)', hindi: 'देसी घी (1 छोटा चम्मच)', category: 'dairy_fats', diet: 'veg', serving: '1 tsp (5g)', kcal: 45, protein_g: 0, carbs_g: 0, fat_g: 5, approxInr: 5, image: '/images/foods/dahi.jpg' },

  // Shakes & Supplements
  { id: 'whey-1', name: 'Whey Protein (1 Scoop in Water)', hindi: 'व्हे प्रोटीन (1 स्कूप)', category: 'drinks', diet: 'veg', serving: '1 scoop (32g)', kcal: 125, protein_g: 24, carbs_g: 3, fat_g: 1.5, approxInr: 68, image: '/images/foods/milk_shake.jpg' },
  { id: 'sattu-shake', name: 'Desi Sattu + Banana Milk Shake', hindi: 'सत्तू केला शेक', category: 'drinks', diet: 'veg', serving: '1 tall glass', kcal: 360, protein_g: 19, carbs_g: 52, fat_g: 8, approxInr: 30, image: '/images/foods/sattu_drink.jpg' },
  { id: 'black-coffee', name: 'Black Coffee / Green Tea (0 Sugar)', hindi: 'ब्लैक कॉफी (बिना चीनी)', category: 'drinks', diet: 'veg', serving: '1 cup', kcal: 5, protein_g: 0, carbs_g: 1, fat_g: 0, approxInr: 5, image: '/images/foods/sattu_drink.jpg' },
  { id: 'nimbu-paani', name: 'Nimbu Paani + Pink Salt (0 Sugar)', hindi: 'नींबू पानी (काला नमक)', category: 'drinks', diet: 'veg', serving: '1 glass', kcal: 15, protein_g: 0, carbs_g: 4, fat_g: 0, approxInr: 4, image: '/images/foods/sattu_drink.jpg' },
]

export function searchIndianFoods(query: string, dietFilter: 'all' | DietType = 'all', category: 'all' | FoodCategory = 'all'): IndianFoodItem[] {
  const q = query.trim().toLowerCase()
  return INDIAN_FOODS.filter((f) => {
    if (category !== 'all' && f.category !== category) return false
    if ((dietFilter === 'veg' || dietFilter === 'budget_desi') && f.diet !== 'veg') return false
    if (dietFilter === 'eggetarian' && f.diet === 'non_veg') return false
    if (!q) return true
    return (
      f.name.toLowerCase().includes(q) ||
      f.hindi.toLowerCase().includes(q) ||
      f.serving.toLowerCase().includes(q)
    )
  })
}

export function scaleFoodToEntry(food: IndianFoodItem, slot: MealSlot, servings = 1): LoggedFoodEntry {
  const safeServings = Number.isFinite(servings) && servings > 0 ? servings : 1
  const qty = Math.max(0.25, Math.min(10, Math.round(safeServings * 4) / 4))
  return {
    id: `${food.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    slot,
    food_id: food.id,
    name: food.name,
    serving: qty === 1 ? food.serving : `${qty} × ${food.serving}`,
    servings: qty,
    kcal: Math.round(food.kcal * qty),
    protein_g: Math.round(food.protein_g * qty),
    carbs_g: Math.round(food.carbs_g * qty),
    fat_g: Math.round(food.fat_g * qty),
  }
}

export interface MacroTotals {
  kcal: number
  protein_g: number
  carbs_g: number
  fat_g: number
}

export function sumLoggedFoods(entries: Pick<LoggedFoodEntry, 'kcal' | 'protein_g' | 'carbs_g' | 'fat_g'>[]): MacroTotals {
  const safe = (v: number | undefined) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : 0)
  return entries.reduce(
    (acc, item) => ({
      kcal: acc.kcal + safe(item.kcal),
      protein_g: acc.protein_g + safe(item.protein_g),
      carbs_g: acc.carbs_g + safe(item.carbs_g),
      fat_g: acc.fat_g + safe(item.fat_g),
    }),
    { kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0 },
  )
}

export function sumScheduleMacros(blocks: RichProgramBlock[]): MacroTotals {
  const safe = (v: number | undefined) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : 0)
  return blocks.reduce(
    (acc, b) => ({
      kcal: acc.kcal + safe(b.kcal),
      protein_g: acc.protein_g + safe(b.protein_g),
      carbs_g: acc.carbs_g + safe(b.carbs_g),
      fat_g: acc.fat_g + safe(b.fat_g),
    }),
    { kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0 },
  )
}

export interface NutritionTargetInput {
  weightKg: number
  heightCm: number
  age: number
  sex: 'male' | 'female'
  goal: FitnessGoal
  daysPerWeek: number
}

export interface NutritionTargetResult {
  bmr: number
  tdee: number
  target_kcal: number
  target_protein_g: number
  target_carbs_g: number
  target_fat_g: number
  target_water_l: number
}

export function calculateDailyNutritionTargets(input: NutritionTargetInput): NutritionTargetResult {
  const weight = Math.max(35, Math.min(200, Number.isFinite(input.weightKg) && input.weightKg > 0 ? input.weightKg : 70))
  const height = Math.max(130, Math.min(220, Number.isFinite(input.heightCm) && input.heightCm > 0 ? input.heightCm : 170))
  const age = Math.max(15, Math.min(80, Number.isFinite(input.age) && input.age > 0 ? input.age : 26))
  const days = Math.max(1, Math.min(7, Number.isFinite(input.daysPerWeek) && input.daysPerWeek > 0 ? input.daysPerWeek : 4))

  const bmr = Math.round(10 * weight + 6.25 * height - 5 * age + (input.sex === 'male' ? 5 : -161))
  const mult = days <= 2 ? 1.32 : days <= 4 ? 1.48 : 1.62
  const tdee = Math.round(bmr * mult)

  const delta =
    input.goal === 'fat_loss'
      ? -450
      : input.goal === 'muscle_gain'
        ? 300
        : input.goal === 'strength'
          ? 150
          : 0

  const target_kcal = Math.max(1350, Math.round((tdee + delta) / 10) * 10)
  const proteinPerKg = input.goal === 'fat_loss' ? 2.0 : input.goal === 'muscle_gain' || input.goal === 'strength' ? 1.85 : 1.5
  const target_protein_g = Math.round(weight * proteinPerKg)
  const target_fat_g = Math.max(38, Math.round((target_kcal * (input.goal === 'fat_loss' ? 0.24 : 0.26)) / 9))
  const remainingKcal = Math.max(200, target_kcal - target_protein_g * 4 - target_fat_g * 9)
  const target_carbs_g = Math.round(remainingKcal / 4)
  const target_water_l = Math.round(Math.max(2.5, Math.min(5.0, weight * 0.045 + (days >= 5 ? 0.4 : 0.2))) * 2) / 2

  return {
    bmr,
    tdee,
    target_kcal,
    target_protein_g,
    target_carbs_g,
    target_fat_g,
    target_water_l,
  }
}

export function macroPct(actual: number, target: number): number {
  if (!Number.isFinite(actual) || !Number.isFinite(target) || target <= 0) return 0
  return Math.min(100, Math.max(0, Math.round((actual / target) * 100)))
}
