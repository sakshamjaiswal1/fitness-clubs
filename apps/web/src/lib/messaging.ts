import client from '#client'
import { durationLabel, fmtDate, inr } from './format'
import type { FeeStatus } from './types'

const DEFAULT_GYM = client.name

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

export function feeReminderText({
  memberName,
  planName,
  months,
  balance,
  dueDate,
  feeStatus,
  gymName,
  upiId,
}: {
  memberName: string
  planName: string
  months: number
  balance: number
  dueDate: string
  feeStatus?: FeeStatus
  gymName?: string
  upiId?: string
}) {
  const first = firstName(memberName)
  const gym = gymName?.trim() || DEFAULT_GYM
  const upi = upiId?.trim()
  const due = fmtDate(dueDate, 'd MMM yyyy')
  const dueLine = feeStatus === 'overdue' ? `📅 Due date: ${due} (⚠️ Overdue)` : `📅 Due date: ${due}`
  const paySection = upi
    ? `📲 Pay easily via UPI: *${upi}*\n✅ Reply with a screenshot once paid, or clear it at the desk on your next visit.`
    : `✅ You can clear it at the desk on your next visit — or reply here if you need our UPI details!`

  return [
    `👋 Hi *${first}*!`,
    '',
    `🏋️ Friendly fee reminder from *${gym}*:`,
    `📋 Plan: ${planName} (${durationLabel(months)})`,
    `💰 Balance due: *${inr(balance)}*`,
    dueLine,
    '',
    paySection,
    '',
    `Let's keep the gains going! 💪🔥`,
  ].join('\n')
}

export function missedGymText({
  memberName,
  daysMissed,
  gymName,
}: {
  memberName: string
  daysMissed: number | null
  gymName?: string
}) {
  const first = firstName(memberName)
  const gym = gymName?.trim() || DEFAULT_GYM
  if (daysMissed === null) {
    return [
      `👋 Hey *${first}*!`,
      '',
      `🏋️ We haven't seen you at *${gym}* yet since joining!`,
      `💪 Ready to kick off your first session?`,
      '',
      `Everything alright? Reply and let us know when you're coming in — see you on the floor! 🔥🙌`,
    ].join('\n')
  }
  if (daysMissed <= 1) {
    return [
      `👋 Hey *${first}*!`,
      '',
      `👀 Missed you at *${gym}* today!`,
      `💪 Don't break the streak — even a quick workout counts!`,
      '',
      `Everything good? Reply and let us know when you're hitting the gym next! 🔥🙌`,
    ].join('\n')
  }
  return [
    `👋 Hey *${first}*!`,
    '',
    `🏋️ We've been missing you at *${gym}* — it's been *${daysMissed} days* since your last workout! 👀`,
    `💪 Consistency is where the magic happens!`,
    '',
    `Everything alright? Reply and let us know when you're coming back — see you on the floor soon! 🔥🙌`,
  ].join('\n')
}
