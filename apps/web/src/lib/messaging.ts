import client from '#client'
import { buildPublicUpiPayUrl, isValidUpiId } from '@config/upi'
import { DIET_TYPE_LABELS, sumScheduleMacros, type ProgramMeta } from '@config/nutritionEngine'
import {
  estimateWalkingBurnKcal,
  stepsToKm,
  type IndianRecipe,
  type WalkingPlan,
} from '@config/exerciseAndRecipeLibrary'
import {
  SUPPLEMENT_TIER_LABELS,
  type SupplementGuide,
  type SupplementStack,
} from '@config/supplementLibrary'
import { durationLabel, fmtDate, inr } from './format'
import type { FeeStatus, MessageLang, ProgramBlock, Trainer } from './types'

const DEFAULT_GYM = client.name
const LANG_STORAGE_KEY = 'club-msg-lang'

export function getSavedMessageLang(): MessageLang {
  if (typeof localStorage === 'undefined') return 'en'
  const raw = localStorage.getItem(LANG_STORAGE_KEY)
  return raw === 'hi' || raw === 'both' ? raw : 'en'
}

export function setSavedMessageLang(lang: MessageLang): void {
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang)
  } catch {
    /* ignore storage failures */
  }
}

/** Normalize phone to digits with default Indian country code (91) for 10-digit numbers. */
export function normalizePhone(phone: string | null | undefined): string {
  const digits = (phone ?? '').replace(/\D/g, '')
  if (!digits) return ''
  if (digits.length === 10) return `91${digits}`
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`
  return digits
}

export function whatsappHref(phone: string | null | undefined, text: string): string | null {
  const digits = normalizePhone(phone)
  if (!digits) return null
  return `https://api.whatsapp.com/send?phone=${digits}&text=${encodeURIComponent(text)}`
}

export function whatsappShareHref(text: string): string {
  return `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`
}

export function smsHref(phone: string | null | undefined, text: string): string | null {
  const digits = normalizePhone(phone)
  if (!digits) return null
  return `sms:+${digits}?body=${encodeURIComponent(text)}`
}

const firstName = (name: string) => name.trim().split(/\s+/)[0] || 'there'

function bilingual(lang: MessageLang, en: string, hi: string): string {
  if (lang === 'hi') return hi
  if (lang === 'both') return `${en}\n\n---\n\n${hi}`
  return en
}

export function feeReminderText({
  memberName,
  memberCode,
  refCode,
  planName,
  months,
  balance,
  dueDate,
  feeStatus,
  gymName,
  upiId,
  baseOrigin,
  lang = 'en',
}: {
  memberName: string
  memberCode?: string
  refCode?: string
  planName: string
  months?: number
  balance: number
  dueDate?: string
  feeStatus?: FeeStatus
  gymName?: string
  upiId?: string
  baseOrigin?: string
  lang?: MessageLang
}) {
  const first = firstName(memberName)
  const gym = gymName?.trim() || DEFAULT_GYM
  const upi = upiId?.trim() ?? ''
  const hasUpi = isValidUpiId(upi)
  const due = dueDate ? fmtDate(dueDate, 'd MMM yyyy') : ''
  const planLine = months ? `${planName} (${durationLabel(months)})` : planName
  const payUrl = hasUpi
    ? buildPublicUpiPayUrl({
        upiId: upi,
        payeeName: gym,
        amount: balance,
        refCode,
        memberName,
        memberCode,
        planName,
        dueDate,
        baseOrigin,
      })
    : ''

  const enDue = due ? (feeStatus === 'overdue' ? `📅 Due date: ${due} (⚠️ Overdue)` : `📅 Due date: ${due}`) : ''
  const enPay = hasUpi
    ? [
        `📲 Pay instantly via UPI (GPay / PhonePe / Paytm):`,
        `• *UPI ID:* ${upi}`,
        `• *Tap to Pay Now:*`,
        payUrl,
        `✅ Reply with a screenshot/UTR once paid, or clear it at the desk on your next visit.`,
      ].join('\n')
    : `✅ You can clear it at the desk on your next visit — or reply here if you need our UPI details!`

  const en = [
    `👋 Hi *${first}*!`,
    '',
    `🏋️ Friendly fee reminder from *${gym}*:`,
    `📋 Plan: ${planLine}`,
    memberCode ? `🪪 Member ID: ${memberCode}` : '',
    `💰 Balance due: *${inr(balance)}*`,
    enDue,
    '',
    enPay,
    '',
    `Let's keep the gains going! 💪🔥`,
  ]
    .filter((line, idx, arr) => line !== '' || (idx > 0 && arr[idx - 1] !== ''))
    .join('\n')

  const hiDue = due ? (feeStatus === 'overdue' ? `📅 अंतिम तिथि: ${due} (⚠️ बकाया)` : `📅 देय तिथि: ${due}`) : ''
  const hiPay = hasUpi
    ? [
        `📲 तुरंत UPI से भुगतान करें (GPay / PhonePe / Paytm):`,
        `• *UPI ID:* ${upi}`,
        `• *Pay Now लिंक:*`,
        payUrl,
        `✅ भुगतान के बाद स्क्रीनशॉट/UTR भेजें, या अगली बार जिम डेस्क पर जमा कर दें।`,
      ].join('\n')
    : `✅ कृपया अगली बार जिम डेस्क पर शुल्क जमा कर दें या UPI विवरण के लिए उत्तर दें।`

  const hi = [
    `🙏 नमस्ते *${first}* जी!`,
    '',
    `🏋️ *${gym}* की ओर से फीस रिमाइंडर:`,
    `📋 प्लान: ${planLine}`,
    memberCode ? `🪪 मेंबर आईडी: ${memberCode}` : '',
    `💰 बकाया राशि: *${inr(balance)}*`,
    hiDue,
    '',
    hiPay,
    '',
    `धन्यवाद, टीम *${gym}* 💪`,
  ]
    .filter((line, idx, arr) => line !== '' || (idx > 0 && arr[idx - 1] !== ''))
    .join('\n')

  return bilingual(lang, en, hi)
}

export function paymentConfirmationText({
  memberName,
  receiptCode,
  planName,
  amountPaid,
  balanceAfter,
  method,
  paidOn,
  gymName,
  upiId,
  baseOrigin,
  lang = 'en',
}: {
  memberName: string
  receiptCode: string
  planName?: string
  amountPaid: number
  balanceAfter: number
  method: string
  paidOn: string
  gymName?: string
  upiId?: string
  baseOrigin?: string
  lang?: MessageLang
}) {
  const first = firstName(memberName)
  const gym = gymName?.trim() || DEFAULT_GYM
  const upi = upiId?.trim() ?? ''
  const payUrl =
    balanceAfter > 0 && isValidUpiId(upi)
      ? buildPublicUpiPayUrl({
          upiId: upi,
          payeeName: gym,
          amount: balanceAfter,
          refCode: receiptCode,
          memberName,
          planName,
          baseOrigin,
        })
      : ''

  const en = [
    `✅ Payment received — thank you, *${first}*!`,
    '',
    `🏋️ *${gym}* Official Receipt`,
    `🧾 Receipt #: *${receiptCode}*`,
    planName ? `📋 Plan: ${planName}` : '',
    `💰 Amount received: *${inr(amountPaid)}* (${method.toUpperCase()})`,
    `📅 Date: ${fmtDate(paidOn, 'd MMM yyyy')}`,
    `📌 Balance remaining: *${balanceAfter > 0 ? inr(balanceAfter) : '₹0 (Paid in full)'}*`,
    payUrl ? `\n📲 Pay remaining balance via UPI:\n${payUrl}` : '',
    '',
    `See you on the floor! 💪🔥`,
  ]
    .filter(Boolean)
    .join('\n')

  const hi = [
    `✅ भुगतान प्राप्त हुआ — धन्यवाद *${first}* जी!`,
    '',
    `🏋️ *${gym}* आधिकारिक रसीद`,
    `🧾 रसीद संख्या: *${receiptCode}*`,
    planName ? `📋 प्लान: ${planName}` : '',
    `💰 प्राप्त राशि: *${inr(amountPaid)}* (${method.toUpperCase()})`,
    `📅 तिथि: ${fmtDate(paidOn, 'd MMM yyyy')}`,
    `📌 शेष बकाया: *${balanceAfter > 0 ? inr(balanceAfter) : '₹0 (पूर्ण भुगतान)'}*`,
    payUrl ? `\n📲 शेष राशि UPI से भुगतान करें:\n${payUrl}` : '',
    '',
    `धन्यवाद, टीम *${gym}* 💪🔥`,
  ]
    .filter(Boolean)
    .join('\n')

  return bilingual(lang, en, hi)
}

export function missedGymText({
  memberName,
  daysMissed,
  gymName,
  lang = 'en',
}: {
  memberName: string
  daysMissed: number | null
  gymName?: string
  lang?: MessageLang
}) {
  const first = firstName(memberName)
  const gym = gymName?.trim() || DEFAULT_GYM

  const en =
    daysMissed === null
      ? [
          `👋 Hey *${first}*!`,
          '',
          `🏋️ We haven't seen you at *${gym}* yet since joining!`,
          `💪 Ready to kick off your first session?`,
          '',
          `Everything alright? Reply and let us know when you're coming in — see you on the floor! 🔥🙌`,
        ].join('\n')
      : daysMissed <= 1
        ? [
            `👋 Hey *${first}*!`,
            '',
            `👀 Missed you at *${gym}* today!`,
            `💪 Don't break the streak — even a quick workout counts!`,
            '',
            `Everything good? Reply and let us know when you're hitting the gym next! 🔥🙌`,
          ].join('\n')
        : [
            `👋 Hey *${first}*!`,
            '',
            `🏋️ We've been missing you at *${gym}* — it's been *${daysMissed} days* since your last workout! 👀`,
            `💪 Consistency is where the magic happens!`,
            '',
            `Everything alright? Reply and let us know when you're coming back — see you on the floor soon! 🔥🙌`,
          ].join('\n')

  const hi =
    daysMissed === null
      ? [
          `🙏 नमस्ते *${first}* जी!`,
          '',
          `🏋️ जॉइन करने के बाद से आप अभी तक *${gym}* नहीं आए हैं।`,
          `💪 आइए अपना पहला वर्कआउट शुरू करें — हमारी टीम आपकी मदद के लिए तैयार है!`,
          '',
          `टीम *${gym}* 🔥`,
        ].join('\n')
      : [
          `🙏 नमस्ते *${first}* जी!`,
          '',
          `🏋️ *${gym}* में आपकी कमी खल रही है — पिछले वर्कआउट को *${daysMissed} दिन* हो गए हैं!`,
          `💪 नियमित अभ्यास से ही बेहतरीन नतीजे मिलते हैं। कल फ्लोर पर मिलते हैं!`,
          '',
          `टीम *${gym}* 🔥`,
        ].join('\n')

  return bilingual(lang, en, hi)
}

export function trialInviteText({
  leadName,
  goal,
  slot,
  gymName,
  lang = 'en',
}: {
  leadName: string
  goal: string
  slot: string
  gymName?: string
  lang?: MessageLang
}) {
  const first = firstName(leadName)
  const gym = gymName?.trim() || DEFAULT_GYM
  const niceGoal = goal.replace('_', ' ')

  const en = [
    `👋 Hi *${first}*!`,
    '',
    `🔥 Welcome to *${gym}*! Your *1-Day Free Trial Pass* is confirmed.`,
    `🎯 Goal: ${niceGoal} · ⏰ Preferred slot: ${slot}`,
    '',
    `Carry clean training shoes and a water bottle — our trainer will guide your first workout & fitness assessment! 💪`,
  ].join('\n')

  const hi = [
    `🙏 नमस्ते *${first}* जी!`,
    '',
    `🔥 *${gym}* में आपका स्वागत है! आपका *1-दिन का फ्री ट्रायल पास* बुक हो गया है।`,
    `🎯 लक्ष्य: ${niceGoal} · ⏰ समय: ${slot}`,
    '',
    `कृपया ट्रेनिंग शूज़ और पानी की बोतल साथ लाएँ — हमारे ट्रेनर आपके पहले सेशन में पूरा मार्गदर्शन करेंगे! 💪`,
  ].join('\n')

  return bilingual(lang, en, hi)
}

export function progressReportText({
  memberName,
  weightKg,
  weightDelta,
  waistCm,
  benchKg,
  squatKg,
  deadliftKg,
  gymName,
  lang = 'en',
}: {
  memberName: string
  weightKg: number | null
  weightDelta?: number | null
  waistCm?: number | null
  benchKg?: number | null
  squatKg?: number | null
  deadliftKg?: number | null
  gymName?: string
  lang?: MessageLang
}) {
  const first = firstName(memberName)
  const gym = gymName?.trim() || DEFAULT_GYM
  const deltaStr =
    typeof weightDelta === 'number' && weightDelta !== 0
      ? ` (${weightDelta > 0 ? '+' : ''}${weightDelta.toFixed(1)} kg)`
      : ''

  const linesEn = [
    `🏆 Awesome work, *${first}*! Here is your latest progress snapshot from *${gym}*:`,
    weightKg ? `⚖️ Weight: *${weightKg} kg*${deltaStr}` : null,
    waistCm ? `📏 Waist: *${waistCm} cm*` : null,
    benchKg || squatKg || deadliftKg
      ? `🏋️ Strength PRs: ${[
          benchKg ? `Bench ${benchKg}kg` : null,
          squatKg ? `Squat ${squatKg}kg` : null,
          deadliftKg ? `Deadlift ${deadliftKg}kg` : null,
        ]
          .filter(Boolean)
          .join(' · ')}`
      : null,
    '',
    `Keep pushing — consistency pays off! 💪🔥`,
  ].filter((x): x is string => x !== null)

  const linesHi = [
    `🏆 शानदार प्रदर्शन *${first}* जी! *${gym}* से आपकी ताज़ा फिटनेस रिपोर्ट:`,
    weightKg ? `⚖️ वज़न: *${weightKg} किग्रा*${deltaStr}` : null,
    waistCm ? `📏 कमर: *${waistCm} सेमी*` : null,
    benchKg || squatKg || deadliftKg
      ? `🏋️ स्ट्रेंथ रिकॉर्ड: ${[
          benchKg ? `बेंच ${benchKg}kg` : null,
          squatKg ? `स्क्वाट ${squatKg}kg` : null,
          deadliftKg ? `डेडलिफ्ट ${deadliftKg}kg` : null,
        ]
          .filter(Boolean)
          .join(' · ')}`
      : null,
    '',
    `ऐसे ही मेहनत जारी रखें! टीम *${gym}* 💪🔥`,
  ].filter((x): x is string => x !== null)

  return bilingual(lang, linesEn.join('\n'), linesHi.join('\n'))
}

export function programShareText({
  memberName,
  kind,
  title,
  trainerName,
  schedule,
  meta,
  gymName,
  lang = 'en',
}: {
  memberName: string
  kind: 'workout' | 'diet'
  title: string
  trainerName?: string | null
  schedule: ProgramBlock[]
  meta?: ProgramMeta | null
  gymName?: string
  lang?: MessageLang
}) {
  const first = firstName(memberName)
  const gym = gymName?.trim() || DEFAULT_GYM
  const schedTotals = sumScheduleMacros(schedule)
  const kcal = meta?.target_kcal || schedTotals.kcal || 0
  const prot = meta?.protein_g || schedTotals.protein_g || 0
  const carbs = meta?.carbs_g || schedTotals.carbs_g || 0
  const fat = meta?.fat_g || schedTotals.fat_g || 0

  const summaryEn =
    kind === 'diet' && kcal > 0
      ? `🔥 Target: *${kcal} kcal* · Protein *${prot}g* · Carbs ${carbs}g · Fats ${fat}g${meta?.water_l ? ` · Water ${meta.water_l}L` : ''}${meta?.daily_steps_target ? ` · 🚶 ${meta.daily_steps_target.toLocaleString('en-IN')} steps/day` : ''}${meta?.diet_type ? ` (${DIET_TYPE_LABELS[meta.diet_type]})` : ''}`
      : kind === 'workout' && (meta?.split || meta?.days_per_week)
        ? `🏋️ Split: *${meta.split ?? 'Structured'}*${meta.days_per_week ? ` · ${meta.days_per_week} days/wk` : ''}${meta.session_mins ? ` · ${meta.session_mins} min/session` : ''}${meta.daily_steps_target ? ` · 🚶 ${meta.daily_steps_target.toLocaleString('en-IN')} steps/day` : ''}`
        : ''

  const summaryHi =
    kind === 'diet' && kcal > 0
      ? `🔥 दैनिक लक्ष्य: *${kcal} kcal* · प्रोटीन *${prot}g* · कार्ब्स ${carbs}g · फैट ${fat}g${meta?.water_l ? ` · पानी ${meta.water_l}L` : ''}${meta?.daily_steps_target ? ` · 🚶 ${meta.daily_steps_target.toLocaleString('en-IN')} कदम/दिन` : ''}`
      : kind === 'workout' && (meta?.split || meta?.days_per_week)
        ? `🏋️ स्प्लिट: *${meta.split ?? 'स्ट्रक्चर्ड'}*${meta.days_per_week ? ` · ${meta.days_per_week} दिन/सप्ताह` : ''}${meta.session_mins ? ` · ${meta.session_mins} मिनट` : ''}${meta.daily_steps_target ? ` · 🚶 ${meta.daily_steps_target.toLocaleString('en-IN')} कदम/दिन` : ''}`
        : ''

  const blocks = schedule
    .map((b) => {
      const sub = b.kcal ? ` (${b.kcal} kcal · ${b.protein_g ?? 0}g P)` : b.focus ? ` — ${b.focus}` : ''
      return `*${b.label}*${sub}\n${b.items.map((item) => `• ${item}`).join('\n')}`
    })
    .join('\n\n')

  const swapsText =
    meta?.swaps && meta.swaps.length > 0
      ? `\n\n🔄 *Desi Swaps:*\n${meta.swaps.map((s) => `• ${s}`).join('\n')}`
      : ''

  const en = [
    `💪 Hi *${first}*! Here is your ${kind === 'workout' ? 'Workout Plan' : 'Indian Diet Chart'} from *${gym}*:`,
    `📋 *${title}*${trainerName ? ` · Coach: ${trainerName}` : ''}`,
    summaryEn,
    '',
    blocks + swapsText,
    '',
    `Stay consistent & hydrated! 🔥`,
  ]
    .filter((l, i, arr) => l !== '' || (i > 0 && arr[i - 1] !== ''))
    .join('\n')

  const hi = [
    `🙏 नमस्ते *${first}* जी! *${gym}* से आपका ${kind === 'workout' ? 'वर्कआउट प्लान' : 'इंडियन डाइट चार्ट'}:`,
    `📋 *${title}*${trainerName ? ` · कोच: ${trainerName}` : ''}`,
    summaryHi,
    '',
    blocks + swapsText,
    '',
    `नियमित रहें और खूब पानी पिएँ! टीम *${gym}* 🔥`,
  ]
    .filter((l, i, arr) => l !== '' || (i > 0 && arr[i - 1] !== ''))
    .join('\n')

  return bilingual(lang, en, hi)
}

export function nutritionLogShareText({
  memberName,
  loggedOn,
  totalKcal,
  targetKcal,
  totalProtein,
  targetProtein,
  totalCarbs,
  targetCarbs,
  totalFat,
  targetFat,
  waterL,
  targetWaterL,
  steps,
  targetSteps,
  walkingMins,
  gymName,
  lang = 'en',
}: {
  memberName: string
  loggedOn: string
  totalKcal: number
  targetKcal: number
  totalProtein: number
  targetProtein: number
  totalCarbs: number
  targetCarbs: number
  totalFat: number
  targetFat: number
  waterL: number
  targetWaterL: number
  steps?: number
  targetSteps?: number
  walkingMins?: number
  gymName?: string
  lang?: MessageLang
}) {
  const first = firstName(memberName)
  const gym = gymName?.trim() || DEFAULT_GYM
  const day = fmtDate(loggedOn, 'd MMM yyyy')
  const hasSteps = typeof steps === 'number' && typeof targetSteps === 'number' && targetSteps > 0
  const km = hasSteps ? stepsToKm(steps) : 0
  const walkBurn = hasSteps ? estimateWalkingBurnKcal(steps) : 0

  const en = [
    `🥗 *${gym}* Daily Calorie & Activity Scorecard (${day})`,
    `Member: *${first}*`,
    `🔥 Calories: *${totalKcal} / ${targetKcal} kcal*`,
    `💪 Protein: *${totalProtein}g / ${targetProtein}g*`,
    `🍚 Carbs: ${totalCarbs}g / ${targetCarbs}g · 🥜 Fats: ${totalFat}g / ${targetFat}g`,
    `💧 Water: ${waterL}L / ${targetWaterL}L`,
    hasSteps
      ? `🚶 Steps: *${steps.toLocaleString('en-IN')} / ${targetSteps.toLocaleString('en-IN')}* (${km} km · ~${walkBurn} kcal${walkingMins ? ` · ${walkingMins} min walk` : ''})`
      : null,
    '',
    `Great tracking — consistency wins! 🔥`,
  ]
    .filter((x): x is string => x !== null)
    .join('\n')

  const hi = [
    `🥗 *${gym}* दैनिक कैलोरी और वॉक रिपोर्ट (${day})`,
    `सदस्य: *${first}* जी`,
    `🔥 कैलोरी: *${totalKcal} / ${targetKcal} kcal*`,
    `💪 प्रोटीन: *${totalProtein}g / ${targetProtein}g*`,
    `🍚 कार्ब्स: ${totalCarbs}g / ${targetCarbs}g · 🥜 फैट: ${totalFat}g / ${targetFat}g`,
    `💧 पानी: ${waterL}L / ${targetWaterL}L`,
    hasSteps
      ? `🚶 कदम: *${steps.toLocaleString('en-IN')} / ${targetSteps.toLocaleString('en-IN')}* (${km} किमी · ~${walkBurn} kcal${walkingMins ? ` · ${walkingMins} मिनट वॉक` : ''})`
      : null,
    '',
    `बहुत बढ़िया! ऐसे ही नियमित रहें। टीम *${gym}* 💪`,
  ]
    .filter((x): x is string => x !== null)
    .join('\n')

  return bilingual(lang, en, hi)
}

export function recipeShareText({
  recipe,
  memberName,
  gymName,
  lang = 'en',
}: {
  recipe: IndianRecipe
  memberName?: string
  gymName?: string
  lang?: MessageLang
}) {
  const gym = gymName?.trim() || DEFAULT_GYM
  const greetingEn = memberName ? `Hi *${firstName(memberName)}*! ` : ''
  const greetingHi = memberName ? `नमस्ते *${firstName(memberName)}* जी! ` : ''
  const ingredientsEn = recipe.ingredients.map((i) => `• ${i}`).join('\n')
  const stepsEn = recipe.steps.map((s, i) => `${i + 1}. ${s}`).join('\n')
  const ingredientsHi = (recipe.hindiIngredients && recipe.hindiIngredients.length > 0 ? recipe.hindiIngredients : recipe.ingredients)
    .map((i) => `• ${i}`)
    .join('\n')
  const stepsHi = (recipe.hindiSteps && recipe.hindiSteps.length > 0 ? recipe.hindiSteps : recipe.steps)
    .map((s, i) => `${i + 1}. ${s}`)
    .join('\n')
  const servingsHi = recipe.hindiServings || recipe.servings
  const oilHi = recipe.hindiOilLimit || recipe.oilLimit
  const tipHi = recipe.hindiCoachTip || recipe.coachTip

  const en = [
    `🍲 ${greetingEn}Healthy Indian Fitness Recipe from *${gym}*:`,
    `*${recipe.title}* (${DIET_TYPE_LABELS[recipe.dietType]} · ${recipe.prepMins} min)`,
    `🔥 *${recipe.kcal} kcal* · 💪 *${recipe.protein_g}g Protein* · 🍚 ${recipe.carbs_g}g Carbs · 🥜 ${recipe.fat_g}g Fat · Est. ₹${recipe.approxInr}`,
    `🫒 Oil/Fat Guide: ${recipe.oilLimit}`,
    '',
    `*Ingredients (${recipe.servings}):*`,
    ingredientsEn,
    '',
    `*Cooking Steps:*`,
    stepsEn,
    '',
    `💡 *Coach Tip:* ${recipe.coachTip}`,
  ].join('\n')

  const hi = [
    `🍲 ${greetingHi}*${gym}* की हेल्दी इंडियन फिटनेस रेसिपी:`,
    `*${recipe.hindiTitle}* (${recipe.prepMins} मिनट)`,
    `🔥 *${recipe.kcal} kcal* · 💪 *${recipe.protein_g}g प्रोटीन* · 🍚 ${recipe.carbs_g}g कार्ब्स · 🥜 ${recipe.fat_g}g फैट · लगभग ₹${recipe.approxInr}`,
    `🫒 तेल/घी: ${oilHi}`,
    '',
    `*सामग्री (${servingsHi}):*`,
    ingredientsHi,
    '',
    `*बनाने की विधि:*`,
    stepsHi,
    '',
    `💡 *कोच टिप:* ${tipHi}`,
  ].join('\n')

  return bilingual(lang, en, hi)
}

export function walkingPlanShareText({
  plan,
  weightKg = 70,
  memberName,
  gymName,
  lang = 'en',
}: {
  plan: WalkingPlan
  weightKg?: number
  memberName?: string
  gymName?: string
  lang?: MessageLang
}) {
  const gym = gymName?.trim() || DEFAULT_GYM
  const km = stepsToKm(plan.dailySteps)
  const burn = estimateWalkingBurnKcal(plan.dailySteps, weightKg, plan.inclinePct)
  const greetingEn = memberName ? `Hi *${firstName(memberName)}*! ` : ''
  const greetingHi = memberName ? `नमस्ते *${firstName(memberName)}* जी! ` : ''
  const schedEn = plan.schedule.map((s) => `• ${s}`).join('\n')
  const tipsEn = plan.coachTips.map((t) => `✓ ${t}`).join('\n')
  const schedHi = (plan.hindiSchedule && plan.hindiSchedule.length > 0 ? plan.hindiSchedule : plan.schedule)
    .map((s) => `• ${s}`)
    .join('\n')
  const tipsHi = (plan.hindiCoachTips && plan.hindiCoachTips.length > 0 ? plan.hindiCoachTips : plan.coachTips)
    .map((t) => `✓ ${t}`)
    .join('\n')
  const bestTimeHi = plan.hindiBestTime || plan.bestTime

  const en = [
    `🚶 ${greetingEn}Daily Walking & Steps Protocol from *${gym}*:`,
    `*${plan.title}*`,
    `🎯 Goal: *${plan.dailySteps.toLocaleString('en-IN')} steps/day* (~${km} km · ${plan.durationMins} min · ~${burn} kcal burn)`,
    `⚡ Pace: ${plan.paceKmh} km/h${plan.inclinePct > 0 ? ` · Incline ${plan.inclinePct}%` : ' · Flat / Park'}`,
    `⏰ Best Time: ${plan.bestTime}`,
    '',
    `*Daily Walking Split:*`,
    schedEn,
    '',
    `*Coach Guidelines:*`,
    tipsEn,
  ].join('\n')

  const hi = [
    `🚶 ${greetingHi}*${gym}* से आपका डेली वॉकिंग और स्टेप्स प्लान:`,
    `*${plan.hindiTitle}*`,
    `🎯 लक्ष्य: *${plan.dailySteps.toLocaleString('en-IN')} कदम/दिन* (~${km} किमी · ${plan.durationMins} मिनट · ~${burn} kcal बर्न)`,
    `⚡ गति: ${plan.paceKmh} km/h${plan.inclinePct > 0 ? ` · इन्क्लाइन ${plan.inclinePct}%` : ' · समतल/पार्क'}`,
    `⏰ सबसे अच्छा समय: ${bestTimeHi}`,
    '',
    `*दैनिक वॉक शेड्यूल:*`,
    schedHi,
    '',
    `*कोच निर्देश:*`,
    tipsHi,
  ].join('\n')

  return bilingual(lang, en, hi)
}

export function freezeNoticeText({
  memberName,
  days,
  newEndDate,
  reason,
  gymName,
  lang = 'en',
}: {
  memberName: string
  days: number
  newEndDate: string
  reason?: string
  gymName?: string
  lang?: MessageLang
}) {
  const first = firstName(memberName)
  const gym = gymName?.trim() || DEFAULT_GYM
  const until = fmtDate(newEndDate, 'd MMM yyyy')

  const en = [
    `❄️ Hi *${first}*, your membership at *${gym}* has been extended by *${days} days*${reason ? ` (${reason})` : ''}.`,
    `📅 New valid-till date: *${until}*`,
    `See you back on the floor soon! 💪`,
  ].join('\n')

  const hi = [
    `❄️ नमस्ते *${first}* जी, *${gym}* में आपकी सदस्यता *${days} दिन* बढ़ा दी गई है${reason ? ` (${reason})` : ''}।`,
    `📅 नई वैधता तिथि: *${until}*`,
    `जल्द ही जिम में मिलते हैं! टीम *${gym}* 💪`,
  ].join('\n')

  return bilingual(lang, en, hi)
}

export function trainerCardShareText({
  trainer,
  gymName,
  lang = 'en',
}: {
  trainer: Trainer
  gymName?: string
  lang?: MessageLang
}) {
  const gym = gymName?.trim() || DEFAULT_GYM
  const shiftEn =
    trainer.shift === 'morning'
      ? 'Morning Shift'
      : trainer.shift === 'evening'
        ? 'Evening Shift'
        : 'Full Day (AM + PM)'
  const shiftHi =
    trainer.shift === 'morning'
      ? 'मॉर्निंग शिफ्ट'
      : trainer.shift === 'evening'
        ? 'इवनिंग शिफ्ट'
        : 'सुबह व शाम (फुल डे)'
  const exp = trainer.experience_years ?? 2
  const ptFee = trainer.pt_monthly_fee ?? 0
  const feeLineEn = ptFee > 0 ? `💰 1-on-1 Personal Training: *${inr(ptFee)}/month*` : null
  const feeLineHi = ptFee > 0 ? `💰 1-ऑन-1 पर्सनल ट्रेनिंग: *${inr(ptFee)}/माह*` : null

  const en = [
    `🏋️ Meet *${trainer.full_name}* — Certified Coach at *${gym}*`,
    `⭐ Experience: *${exp}+ years* · 🕒 ${shiftEn}`,
    trainer.certifications ? `📜 Certifications: ${trainer.certifications}` : null,
    `🎯 Specialties: ${trainer.specialty}`,
    feeLineEn,
    trainer.bio ? `\n💬 ${trainer.bio}` : null,
    trainer.phone ? `\n📞 Book PT / Consultation: *+91 ${trainer.phone}*` : `\n📍 Book your PT trial at *${gym}* reception!`,
  ]
    .filter((l): l is string => Boolean(l))
    .join('\n')

  const hi = [
    `🏋️ *${gym}* के सर्टिफाइड कोच *${trainer.full_name}* से मिलें:`,
    `⭐ अनुभव: *${exp}+ वर्ष* · 🕒 ${shiftHi}`,
    trainer.certifications ? `📜 सर्टिफिकेशन: ${trainer.certifications}` : null,
    `🎯 विशेषज्ञता: ${trainer.specialty}`,
    feeLineHi,
    trainer.bio ? `\n💬 ${trainer.bio}` : null,
    trainer.phone ? `\n📞 PT / सलाह के लिए कॉल करें: *+91 ${trainer.phone}*` : `\n📍 *${gym}* रिसेप्शन पर अपना PT ट्रायल बुक करें!`,
  ]
    .filter((l): l is string => Boolean(l))
    .join('\n')

  return bilingual(lang, en, hi)
}

export function supplementGuideShareText({
  guide,
  memberName,
  gymName,
  lang = 'en',
}: {
  guide: SupplementGuide
  memberName?: string
  gymName?: string
  lang?: MessageLang
}) {
  const gym = gymName?.trim() || DEFAULT_GYM
  const greetingEn = memberName ? `Hi *${firstName(memberName)}*! ` : ''
  const greetingHi = memberName ? `नमस्ते *${firstName(memberName)}* जी! ` : ''
  const tier = SUPPLEMENT_TIER_LABELS[guide.tier]

  const en = [
    `💊 ${greetingEn}Supplement Guide from *${gym}*:`,
    `*${guide.title}* (${tier.en})`,
    `📏 Dosage: *${guide.dosage}*`,
    `⏰ Timing: ${guide.timing}`,
    `💰 Est. Budget: ${guide.monthlyInr}`,
    '',
    guide.summary,
    '',
    `*Key Benefits:*`,
    ...guide.benefits.map((b) => `✓ ${b}`),
    '',
    `*Safety & Coach Cautions:*`,
    ...guide.cautions.map((c) => `⚠️ ${c}`),
    '',
    `🍲 *Desi Whole-Food Swap:* ${guide.desiFoodSwap}`,
    `_Educational guide only — always verify FSSAI batch code & consult your physician for medical conditions._`,
  ].join('\n')

  const hi = [
    `💊 ${greetingHi}*${gym}* से सप्लीमेंट गाइड:`,
    `*${guide.hindiTitle}* (${tier.hi})`,
    `📏 मात्रा (Dosage): *${guide.hindiDosage}*`,
    `⏰ कब लें: ${guide.hindiTiming}`,
    `💰 मासिक खर्च: ${guide.monthlyInr}`,
    '',
    guide.hindiSummary,
    '',
    `*मुख्य फायदे:*`,
    ...guide.hindiBenefits.map((b) => `✓ ${b}`),
    '',
    `*सावधानियाँ:*`,
    ...guide.hindiCautions.map((c) => `⚠️ ${c}`),
    '',
    `🍲 *देसी भोजन विकल्प:* ${guide.hindiDesiFoodSwap}`,
    `_नोट: यह सामान्य फिटनेस गाइड है — हमेशा FSSAI बैच कोड जाँचें और मेडिकल स्थिति में डॉक्टर से सलाह लें।_`,
  ].join('\n')

  return bilingual(lang, en, hi)
}

export function supplementStackShareText({
  stack,
  memberName,
  gymName,
  lang = 'en',
}: {
  stack: SupplementStack
  memberName?: string
  gymName?: string
  lang?: MessageLang
}) {
  const gym = gymName?.trim() || DEFAULT_GYM
  const greetingEn = memberName ? `Hi *${firstName(memberName)}*! ` : ''
  const greetingHi = memberName ? `नमस्ते *${firstName(memberName)}* जी! ` : ''

  const en = [
    `🧬 ${greetingEn}Recommended Supplement Stack from *${gym}*:`,
    `*${stack.title}* (${stack.goal} · ${stack.monthlyInr})`,
    `🍽️ Diet Rule: ${stack.dietNote}`,
    '',
    `*Daily Stack Schedule:*`,
    ...stack.items.map((it, idx) => `${idx + 1}. *${it.name}* — ${it.dose} (${it.timing})`),
    '',
    `*Coach Guidelines:*`,
    ...stack.coachTips.map((t) => `✓ ${t}`),
    '',
    `_Always prioritize whole Indian food, 3.5L+ water & authentic FSSAI-sealed tubs._`,
  ].join('\n')

  const hi = [
    `🧬 ${greetingHi}*${gym}* से आपका सप्लीमेंट स्टैक प्लान:`,
    `*${stack.hindiTitle}* (${stack.hindiGoal} · ${stack.monthlyInr})`,
    `🍽️ डाइट नियम: ${stack.hindiDietNote}`,
    '',
    `*दैनिक सप्लीमेंट शेड्यूल:*`,
    ...stack.items.map((it, idx) => `${idx + 1}. *${it.hindiName}* — ${it.dose} (${it.hindiTiming})`),
    '',
    `*कोच निर्देश:*`,
    ...stack.hindiCoachTips.map((t) => `✓ ${t}`),
    '',
    `_हमेशा पहले घर का पौष्टिक भोजन, 3.5L+ पानी और असली FSSAI सील प्रोडक्ट चुनें।_`,
  ].join('\n')

  return bilingual(lang, en, hi)
}
