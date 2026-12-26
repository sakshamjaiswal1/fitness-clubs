// oxlint-disable-next-line no-control-regex
const CONTROL_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g
const BIDI_ZERO_WIDTH_RE = /[\u200B-\u200D\uFEFF\u202A-\u202E\u2066-\u2069]/g
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype'])
const DEFAULT_MAX_STRING = 4000
const MAX_DEPTH = 12

export function sanitizeString(value: string, maxLength = DEFAULT_MAX_STRING): string {
  const cleaned = value.replace(CONTROL_RE, '').replace(BIDI_ZERO_WIDTH_RE, '').trim()
  return cleaned.length > maxLength ? cleaned.slice(0, maxLength) : cleaned
}

export function sanitizePayload<T>(input: T, depth = 0): T {
  if (depth > MAX_DEPTH || input === null || input === undefined) return input
  if (typeof input === 'string') return sanitizeString(input) as T
  if (typeof input !== 'object') return input
  if (input instanceof Date) return input
  if (Array.isArray(input)) {
    return input.map((item) => sanitizePayload(item, depth + 1)) as T
  }
  const out: Record<string, unknown> = {}
  for (const [key, val] of Object.entries(input as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(key)) continue
    out[key] = sanitizePayload(val, depth + 1)
  }
  return out as T
}

// Neutralize leading spreadsheet formula triggers (=, +, -, @) even after whitespace,
// plus leading control whitespace (\t, \r, \n) that Excel/LibreOffice/Sheets can interpret.
const FORMULA_PREFIX_RE = /^(?:[\t\r\n]|[\s]*[=+\-@])/

export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return ''
  let str = String(value).replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  if (FORMULA_PREFIX_RE.test(str)) {
    str = `'${str}`
  }
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function buildCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(escapeCsvCell).join(',')]
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','))
  }
  return '\uFEFF' + lines.join('\n')
}
