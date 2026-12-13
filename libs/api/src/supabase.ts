import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string

export const supabase = createClient(url, key, {
  db: { schema: 'gym' },
  auth: { storageKey: 'clubs-' + new URL(url).hostname + '-' + import.meta.env.VITE_CLUB_SLUG },
})
export const slug = import.meta.env.VITE_CLUB_SLUG as string
