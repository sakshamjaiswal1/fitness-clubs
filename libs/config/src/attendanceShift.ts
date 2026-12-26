const IST_TZ = 'Asia/Kolkata'
const CLOCK_RE = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/

export interface ShiftPolicy {
  morning_cutoff: string
  morning_checkout: string
  close_time: string
}

export const DEFAULT_SHIFT_POLICY: ShiftPolicy = {
  morning_cutoff: '11:00',
  morning_checkout: '12:00',
  close_time: '22:30',
}

export function normalizeClock(raw: string | null | undefined, fallback: string): string {
  const value = (raw ?? '').trim()
  const match = CLOCK_RE.exec(value)
  if (!match) return fallback
  return `${match[1]}:${match[2]}`
}

export function resolveShiftPolicy(policy?: Partial<ShiftPolicy> | null): ShiftPolicy {
  return {
    morning_cutoff: normalizeClock(policy?.morning_cutoff, DEFAULT_SHIFT_POLICY.morning_cutoff),
    morning_checkout: normalizeClock(policy?.morning_checkout, DEFAULT_SHIFT_POLICY.morning_checkout),
    close_time: normalizeClock(policy?.close_time, DEFAULT_SHIFT_POLICY.close_time),
  }
}

export function clockToSeconds(raw: string): number {
  const match = CLOCK_RE.exec(raw.trim())
  if (!match) return -1
  return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3] ?? '0')
}

export function formatClock12(raw: string): string {
  const match = CLOCK_RE.exec(raw.trim())
  if (!match) return raw
  const h24 = Number(match[1])
  const mins = match[2]
  const period = h24 >= 12 ? 'PM' : 'AM'
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12
  return `${h12}:${mins} ${period}`
}

export function validateShiftPolicy(policy: ShiftPolicy): string | null {
  const cut = clockToSeconds(policy.morning_cutoff)
  const morningOut = clockToSeconds(policy.morning_checkout)
  const close = clockToSeconds(policy.close_time)
  if (cut < 0) return 'Enter a valid morning shift cutoff time'
  if (morningOut < 0) return 'Enter a valid morning auto check-out time'
  if (close < 0) return 'Enter a valid evening auto check-out time'
  if (cut >= morningOut) return 'Morning auto check-out must be later than the morning cutoff'
  if (morningOut >= close) return 'Evening auto check-out must be later than morning auto check-out'
  return null
}

function extractIstParts(iso: string): { date: string; time: string } | null {
  const dt = new Date(iso)
  if (Number.isNaN(dt.getTime())) return null
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: IST_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(dt)
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00'
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    time: `${get('hour')}:${get('minute')}:${get('second')}`,
  }
}

export type AttendanceShiftKind = 'morning' | 'evening' | 'late'

export interface SessionShiftInfo {
  shift: AttendanceShiftKind
  label: string
  istDate: string
  autoCheckoutAt: string
  autoCheckoutLabel: string
}

/**
 * Mirrors club_private.shift_checkout_at in Asia/Kolkata:
 * - Check-in strictly before morning_cutoff (default 11:00 AM) -> morning_checkout (default 12:00 PM)
 * - Check-in at/after morning_cutoff and before close_time (default 10:30 PM) -> close_time (default 10:30 PM)
 * - Late check-in at/after close_time -> same-day 23:59:59 IST (never earlier than check-in)
 */
export function getSessionShiftInfo(checkInIso: string, policy?: Partial<ShiftPolicy> | null): SessionShiftInfo {
  const resolved = resolveShiftPolicy(policy)
  const parts = extractIstParts(checkInIso)
  if (!parts) {
    return {
      shift: 'evening',
      label: 'Evening',
      istDate: '',
      autoCheckoutAt: '',
      autoCheckoutLabel: formatClock12(resolved.close_time),
    }
  }
  const { date, time } = parts
  const inSec = clockToSeconds(time)
  const cutSec = clockToSeconds(resolved.morning_cutoff)
  const closeSec = clockToSeconds(resolved.close_time)

  let shift: AttendanceShiftKind
  let label: string
  let targetIso: string
  let autoCheckoutLabel: string

  if (inSec < cutSec) {
    shift = 'morning'
    label = 'Morning'
    targetIso = `${date}T${resolved.morning_checkout}:00+05:30`
    autoCheckoutLabel = formatClock12(resolved.morning_checkout)
  } else if (inSec < closeSec) {
    shift = 'evening'
    label = 'Evening'
    targetIso = `${date}T${resolved.close_time}:00+05:30`
    autoCheckoutLabel = formatClock12(resolved.close_time)
  } else {
    shift = 'late'
    label = 'Late'
    targetIso = `${date}T23:59:59+05:30`
    autoCheckoutLabel = '11:59 PM'
  }

  const checkInMs = new Date(checkInIso).getTime()
  const targetMs = new Date(targetIso).getTime()
  const finalIso = Number.isFinite(checkInMs) && checkInMs > targetMs ? new Date(checkInMs).toISOString() : targetIso

  return {
    shift,
    label,
    istDate: date,
    autoCheckoutAt: finalIso,
    autoCheckoutLabel,
  }
}

export function isSessionPastAutoCheckout(
  checkInIso: string,
  policy?: Partial<ShiftPolicy> | null,
  nowMs = Date.now(),
): boolean {
  const info = getSessionShiftInfo(checkInIso, policy)
  if (!info.autoCheckoutAt) return false
  const targetMs = new Date(info.autoCheckoutAt).getTime()
  return Number.isFinite(targetMs) && Number.isFinite(nowMs) && nowMs >= targetMs
}
