/**
 * Sanitizes a user-entered or pasted INR amount string (e.g. "₹ 1,500.00")
 * without stripping decimal points into 100x integer inflation.
 * Keeps digits and at most one decimal point with up to 2 decimal places.
 */
export function sanitizeRupeeInput(raw: string): string {
  const cleaned = raw.replace(/[,\s₹]/g, '')
  let out = ''
  let dotSeen = false
  let decimals = 0
  for (const ch of cleaned) {
    if (ch >= '0' && ch <= '9') {
      if (dotSeen) {
        if (decimals >= 2) continue
        decimals++
      }
      out += ch
    } else if (ch === '.' && !dotSeen) {
      dotSeen = true
      out += out === '' ? '0.' : '.'
    }
  }
  return out
}

/**
 * Parses an INR text input into a non-negative rounded integer rupee value.
 * "1,500.00" -> 1500, "₹ 2,499.60" -> 2500, "-50" / "" / "abc" -> 0.
 */
export function parseRupeeInt(raw: string | number | null | undefined): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? Math.round(raw) : 0
  }
  const trimmed = (raw ?? '').replace(/[,\s₹]/g, '')
  if (!trimmed || trimmed.startsWith('-')) return 0
  const cleaned = sanitizeRupeeInput(trimmed)
  if (!cleaned || cleaned === '.') return 0
  const n = Number(cleaned)
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0
}
