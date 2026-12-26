export const PATTERNS = {
  /** Latin + Devanagari (Hindi) person names with spaces, dots, hyphens, apostrophes */
  personName: /^[\p{L}\u0900-\u097F][\p{L}\u0900-\u097F0-9 .'-]{1,79}$/u,
  /** 10-digit Indian mobile number starting with 6-9, or 10-15 digits international */
  indianPhone10: /^[6-9]\d{9}$/,
  anyPhoneDigits: /^\d{10,15}$/,
  /** UPI VPA e.g. club@icici or 9917221000@ybl */
  upiId: /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9]{2,64}$/,
  email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
  isoDate: /^\d{4}-\d{2}-\d{2}$/,
  safeText: /^[\p{L}\p{N}\u0900-\u097F\s.,:;!?()&/'"+\-%₹@#\n]{0,1200}$/u,
  memberCode: /^[A-Z]{2,5}-\d{4,6}$/,
} as const

export function normalizeIndianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '')
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2)
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1)
  return digits
}

export function validatePersonName(raw: string): string | null {
  const v = raw.trim().replace(/\s+/g, ' ')
  if (v.length < 2) return 'Name must be at least 2 characters'
  if (v.length > 80) return 'Name must be 80 characters or fewer'
  if (!PATTERNS.personName.test(v)) return 'Use letters, spaces, dots or hyphens only'
  return null
}

export function validatePhone(raw: string): string | null {
  const norm = normalizeIndianPhone(raw)
  if (!PATTERNS.indianPhone10.test(norm) && !PATTERNS.anyPhoneDigits.test(raw.replace(/\D/g, ''))) {
    return 'Enter a valid 10-digit mobile number'
  }
  return null
}

export function validateUpiId(raw: string): string | null {
  const v = raw.trim()
  if (!v) return null
  if (!PATTERNS.upiId.test(v)) return 'Enter a valid UPI ID (e.g. club@upi)'
  return null
}

export function validatePositiveInt(value: number, label: string, max = 10_000_000): string | null {
  if (!Number.isInteger(value) || value <= 0) return `${label} must be greater than 0`
  if (value > max) return `${label} exceeds maximum limit`
  return null
}

export function validateNonNegativeInt(value: number, label: string, max = 10_000_000): string | null {
  if (!Number.isInteger(value) || value < 0) return `${label} cannot be negative`
  if (value > max) return `${label} exceeds maximum limit`
  return null
}

export function validateOptionalRange(
  value: number | null | undefined,
  min: number,
  max: number,
  label: string,
): string | null {
  if (value === null || value === undefined) return null
  if (!Number.isFinite(value) || value < min || value > max) {
    return `${label} must be between ${min} and ${max}`
  }
  return null
}

export function validateLeadPayload(input: {
  full_name: string
  phone: string
  goal?: string
  preferred_slot?: string
  notes?: string
}): string | null {
  return (
    validatePersonName(input.full_name) ??
    validatePhone(input.phone) ??
    (input.notes && input.notes.length > 500 ? 'Notes must be 500 characters or fewer' : null)
  )
}

export function validateFreezeDays(days: number): string | null {
  if (!Number.isInteger(days) || days < 1 || days > 90) {
    return 'Freeze duration must be between 1 and 90 days'
  }
  return null
}

const DISALLOWED_MARKUP_RE =
  /<\s*(?:script|img|svg|iframe|object|embed|style|link|meta|base|form)\b|\bon[a-z]{2,20}\s*=|(?:javascript|vbscript):|data:\s*text\/html/i

export function validateSafeText(raw: string | null | undefined, max = 500, label = 'Text'): string | null {
  if (!raw) return null
  if (raw.length > max) return `${label} must be ${max} characters or fewer`
  if (DISALLOWED_MARKUP_RE.test(raw)) return `${label} contains disallowed markup`
  return null
}
