import { createClient } from '@supabase/supabase-js'
import { sanitizePayload } from './sanitize'

const url = (import.meta.env.VITE_SUPABASE_URL as string) || ''
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string) || ''
const clubSlug = (import.meta.env.VITE_CLUB_SLUG as string) || 'all-fitness'

const host = (() => {
  try {
    return url ? new URL(url).hostname : 'local'
  } catch {
    return 'local'
  }
})()

const rawClient = createClient(url || 'https://placeholder.invalid', key || 'placeholder', {
  db: { schema: 'gym' },
  auth: { storageKey: 'clubs-' + host + '-' + clubSlug },
})

const WRITE_METHODS = new Set(['insert', 'update', 'upsert'])

function wrapTableBuilder<T extends object>(builder: T): T {
  return new Proxy(builder, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver)
      if (typeof value !== 'function') return value
      if (typeof prop === 'string' && WRITE_METHODS.has(prop)) {
        return (payload: unknown, ...rest: unknown[]) => value.call(target, sanitizePayload(payload), ...rest)
      }
      return value.bind(target)
    },
  })
}

export const supabase = new Proxy(rawClient, {
  get(target, prop, receiver) {
    const value = Reflect.get(target, prop, receiver)
    if (prop === 'from' && typeof value === 'function') {
      return (relation: string) => wrapTableBuilder(value.call(target, relation))
    }
    if (prop === 'rpc' && typeof value === 'function') {
      return (fn: string, params?: unknown, options?: unknown) =>
        value.call(target, fn, params === undefined ? undefined : sanitizePayload(params), options)
    }
    return typeof value === 'function' ? value.bind(target) : value
  },
})

export const slug = clubSlug
