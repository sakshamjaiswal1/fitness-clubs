import { localReview, readDesign } from '@config/website'
import { useEffect, useState } from 'react'
import { site as defaults, type Plan } from '@config/site'
type Catalog = {
  website?: unknown
  name: string
  phone: string
  address: string
  upi_id?: string
  plans: Omit<Plan, 'features'>[]
}
export function useCatalog() {
  const [data, setData] = useState<Catalog | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
    if (!key) return
    fetch(import.meta.env.VITE_SUPABASE_URL + '/rest/v1/rpc/catalog', {
      method: 'POST',
      headers: { apikey: key, 'Content-Type': 'application/json', 'Content-Profile': 'gym', 'Accept-Profile': 'gym' },
      body: JSON.stringify({ club: import.meta.env.VITE_CLUB_SLUG }),
      signal: controller.signal,
    })
      .then(async (r) => {
        if (r.ok) {
          const catalog = await r.json()
          if (Array.isArray(catalog?.plans)) setData(catalog)
        }
      })
      .catch(() => {})
    return () => controller.abort()
  }, [])
  if (!data) return { site: defaults, plans: defaults.plans, design: readDesign(null), upiId: '', loaded: false }
  const digits = data.phone.replace(/\D/g, '')
  const plans =
    localReview && !data.plans.length
      ? defaults.plans
      : data.plans.map((p) => ({ features: [], ...defaults.plans.find((d) => d.id === p.id), ...p }))
  const site = {
    ...defaults,
    name: data.name || defaults.name,
    phoneDisplay: data.phone,
    whatsapp: digits.length === 10 ? '91' + digits : digits,
    address: data.address ? [data.address] : defaults.address,
    mapsQuery: data.address || defaults.mapsQuery,
    plans,
  }
  return { site, plans, design: readDesign(data.website), upiId: (data.upi_id ?? '').trim(), loaded: true }
}
