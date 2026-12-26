import client from '#client'
import { addMonths, differenceInCalendarDays, format, isValid, parseISO } from 'date-fns'
export { parseRupeeInt, sanitizeRupeeInput } from '@config/money'

const TZ = 'Asia/Kolkata'

export const DUE_GRACE_DAYS = 3

export const openReceipt = (no: number) => window.open(`/admin/receipt/${no}`, '_blank', 'noopener')

export const inr = (n: number) => '₹' + Math.round(Number.isFinite(n) ? n : 0).toLocaleString('en-IN')

export const inrExact = (n: number) => {
  const safe = Number.isFinite(n) ? Math.round(n * 100) / 100 : 0
  if (Number.isInteger(safe)) return '₹' + safe.toLocaleString('en-IN')
  return '₹' + safe.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export const inrCompact = (n: number) =>
  n >= 100000 ? `₹${(n / 100000).toFixed(n >= 1000000 ? 0 : 1)}L` : n >= 1000 ? `₹${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : inr(n)

/** Today's date in IST as YYYY-MM-DD */
export const todayISO = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date())

/** Start of the IST day as an ISO timestamp */
export const istDayStart = (day = todayISO()) => `${day}T00:00:00+05:30`

export const istDateOf = (ts: string) => {
  const dt = new Date(ts)
  return Number.isNaN(dt.getTime()) ? '' : new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(dt)
}

export const isValidIsoDate = (d: string | null | undefined): d is string => {
  if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false
  const parsed = parseISO(d)
  return isValid(parsed) && format(parsed, 'yyyy-MM-dd') === d
}

export const fmtDate = (d: string | null | undefined, pattern = 'd MMM yyyy') => {
  if (!d) return '—'
  const parsed = parseISO(d)
  return isValid(parsed) ? format(parsed, pattern) : '—'
}

export const fmtTime = (ts: string | null | undefined) => {
  if (!ts) return '—'
  const dt = new Date(ts)
  if (Number.isNaN(dt.getTime())) return '—'
  return new Intl.DateTimeFormat('en-IN', { timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: true }).format(dt)
}

export const fmtDateTime = (ts: string) => {
  const dt = new Date(ts)
  if (Number.isNaN(dt.getTime())) return '—'
  return new Intl.DateTimeFormat('en-IN', { timeZone: TZ, day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }).format(dt)
}

export const addMonthsISO = (d: string, m: number) => format(addMonths(parseISO(d), m), 'yyyy-MM-dd')
export const addDaysISO = (d: string, n: number) => {
  const x = parseISO(d)
  x.setDate(x.getDate() + n)
  return format(x, 'yyyy-MM-dd')
}
export const daysBetween = (a: string, b: string) => differenceInCalendarDays(parseISO(b), parseISO(a))

export const memberCode = (n: number) => `${client.prefix}-${String(n).padStart(4, '0')}`

export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('')

export const durationLabel = (m: number) => (m === 1 ? '1 month' : `${m} months`)

export const relativeDays = (ts: string | null) => {
  if (!ts) return 'Never'
  const d = daysBetween(istDateOf(ts), todayISO())
  if (d <= 0) return 'Today'
  if (d === 1) return 'Yesterday'
  if (d < 30) return `${d}d ago`
  return fmtDate(istDateOf(ts), 'd MMM')
}

export const elapsed = (ts: string, now = Date.now()) => {
  const mins = Math.max(0, Math.floor((now - new Date(ts).getTime()) / 60000))
  const h = Math.floor(mins / 60)
  return h ? `${h}h ${String(mins % 60).padStart(2, '0')}m` : `${mins}m`
}
