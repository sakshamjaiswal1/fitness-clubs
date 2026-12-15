import client from '#client'
import { durationLabel, fmtDate, inr } from './format'
import type { FeeStatus, MessageLang, ProgramBlock } from './types'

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
  planName,
  months,
  balance,
  dueDate,
  feeStatus,
  gymName,
  upiId,
  lang = 'en',
}: {
  memberName: string
  planName: string
  months: number
  balance: number
  dueDate: string
  feeStatus?: FeeStatus
  gymName?: string
  upiId?: string
  lang?: MessageLang
}) {
  const first = firstName(memberName)
  const gym = gymName?.trim() || DEFAULT_GYM
  const upi = upiId?.trim()
  const due = fmtDate(dueDate, 'd MMM yyyy')

  const enDue = feeStatus === 'overdue' ? `📅 Due date: ${due} (⚠️ Overdue)` : `📅 Due date: ${due}`
  const enPay = upi
    ? `📲 Pay easily via UPI: *${upi}*\n✅ Reply with a screenshot once paid, or clear it at the desk on your next visit.`
    : `✅ You can clear it at the desk on your next visit — or reply here if you need our UPI details!`

  const en = [
    `👋 Hi *${first}*!`,
    '',
    `🏋️ Friendly fee reminder from *${gym}*:`,
    `📋 Plan: ${planName} (${durationLabel(months)})`,
    `💰 Balance due: *${inr(balance)}*`,
    enDue,
    '',
    enPay,
    '',
    `Let's keep the gains going! 💪🔥`,
  ].join('\n')

  const hiDue = feeStatus === 'overdue' ? `📅 अंतिम तिथि: ${due} (⚠️ बकाया)` : `📅 देय तिथि: ${due}`
  const hiPay = upi
    ? `📲 UPI से भुगतान करें: *${upi}*\n✅ भुगतान के बाद स्क्रीनशॉट भेजें, या अगली बार जिम डेस्क पर जमा कर दें।`
    : `✅ कृपया अगली बार जिम डेस्क पर शुल्क जमा कर दें या UPI विवरण के लिए उत्तर दें।`

  const hi = [
    `🙏 नमस्ते *${first}* जी!`,
    '',
    `🏋️ *${gym}* की ओर से फीस रिमाइंडर:`,
    `📋 प्लान: ${planName} (${durationLabel(months)})`,
    `💰 बकाया राशि: *${inr(balance)}*`,
    hiDue,
    '',
    hiPay,
    '',
    `धन्यवाद, टीम *${gym}* 💪`,
  ].join('\n')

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
  gymName,
  lang = 'en',
}: {
  memberName: string
  kind: 'workout' | 'diet'
  title: string
  trainerName?: string | null
  schedule: ProgramBlock[]
  gymName?: string
  lang?: MessageLang
}) {
  const first = firstName(memberName)
  const gym = gymName?.trim() || DEFAULT_GYM
  const blocks = schedule
    .map((b) => `*${b.label}*\n${b.items.map((item) => `• ${item}`).join('\n')}`)
    .join('\n\n')

  const en = [
    `💪 Hi *${first}*! Here is your ${kind === 'workout' ? 'Workout Plan' : 'Diet Chart'} from *${gym}*:`,
    `📋 *${title}*${trainerName ? ` · Coach: ${trainerName}` : ''}`,
    '',
    blocks,
    '',
    `Stay consistent & hydrated! 🔥`,
  ].join('\n')

  const hi = [
    `🙏 नमस्ते *${first}* जी! *${gym}* से आपका ${kind === 'workout' ? 'वर्कआउट प्लान' : 'डाइट चार्ट'}:`,
    `📋 *${title}*${trainerName ? ` · कोच: ${trainerName}` : ''}`,
    '',
    blocks,
    '',
    `नियमित रहें और खूब पानी पिएँ! टीम *${gym}* 🔥`,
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
