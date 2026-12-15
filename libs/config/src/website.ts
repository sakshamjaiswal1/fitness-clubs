import { site } from './site'

export const sections = {
  ticker: 'Moving banner',
  services: 'Training',
  zones: '3D Muscle explorer',
  why: 'Club & 3D plate',
  lab: '3D Strength lab & pass',
  plans: 'Membership',
  gallery: 'Photo gallery',
  visit: 'Visit & contact',
}
export type Section = keyof typeof sections

const legacySections: Section[] = ['ticker', 'services', 'why', 'plans', 'gallery', 'visit']
const allSections = Object.keys(sections) as Section[]

export const labels: Record<Section, string> = {
  services: 'Training',
  zones: 'Zones',
  lab: 'Strength lab',
  plans: 'Membership',
  why: 'Our club',
  visit: 'Visit us',
  gallery: 'Gallery',
  ticker: '',
}

export const photos = {
  campaign: 'Club portrait',
  hero: 'Weights',
  training: 'Coaching',
  cardio: 'Cardio',
  dumbbells: 'Dumbbells',
  deadlift: 'Deadlift',
  squat: 'Squat',
  equipment: 'Gym floor',
}
type Photo = keyof typeof photos
export const imagePath = (photo: Photo) => (photo === 'campaign' ? '/campaign.jpg' : '/images/' + photo + '.jpg')

export type Website = {
  week: string[]
  layout: 'arena' | 'studio'
  headline: string
  accent: string
  intro: string
  photo: Photo
  loginPhoto: Photo
  motion: boolean
  showLogo: boolean
  showChat: boolean
  showTrial: boolean
  order: Section[]
  hidden: Section[]
}

export const base: Website = {
  week: site.hours,
  layout: site.design.layout as Website['layout'],
  headline: site.headline[0],
  accent: site.headline[1],
  intro: site.intro,
  photo: 'campaign',
  loginPhoto: 'campaign',
  motion: true,
  showLogo: true,
  showChat: true,
  showTrial: true,
  order: site.design.order as Section[],
  hidden: [],
}

function normalizeOrder(rawOrder: unknown): Section[] | null {
  if (!Array.isArray(rawOrder)) return null
  const unique = new Set(rawOrder)
  if (unique.size !== rawOrder.length) return null
  if (rawOrder.length === allSections.length && rawOrder.every((k) => Object.hasOwn(sections, k))) {
    return rawOrder as Section[]
  }
  // Backward-compatible hydration for existing 6-section saved payloads
  if (rawOrder.length === legacySections.length && rawOrder.every((k) => legacySections.includes(k as Section))) {
    const upgraded = [...(rawOrder as Section[])]
    const svcIdx = upgraded.indexOf('services')
    upgraded.splice(svcIdx >= 0 ? svcIdx + 1 : 1, 0, 'zones')
    const plansIdx = upgraded.indexOf('plans')
    upgraded.splice(plansIdx >= 0 ? plansIdx : upgraded.length, 0, 'lab')
    return upgraded
  }
  return null
}

export function website(value: unknown): Website {
  const v = value as Partial<Website> | null
  const order = normalizeOrder(v?.order)
  if (
    !v ||
    !order ||
    typeof v.headline !== 'string' ||
    typeof v.intro !== 'string' ||
    typeof v.accent !== 'string' ||
    (['motion', 'showLogo', 'showChat'] as const).some((key) => typeof v[key] !== 'boolean') ||
    !Array.isArray(v.hidden) ||
    !v.hidden.every((k) => Object.hasOwn(sections, k)) ||
    !v.photo ||
    !Object.hasOwn(photos, v.photo) ||
    !v.loginPhoto ||
    !Object.hasOwn(photos, v.loginPhoto) ||
    !v.layout ||
    !['arena', 'studio'].includes(v.layout)
  ) {
    return base
  }
  return {
    ...base,
    ...v,
    showTrial: typeof v.showTrial === 'boolean' ? v.showTrial : true,
    order,
    week:
      Array.isArray(v.week) && [0, 7].includes(v.week.length) && v.week.every((t) => typeof t === 'string')
        ? v.week
        : base.week,
  }
}

// Review builds never publish website changes to the production database.
export const localReview =
  typeof location !== 'undefined' &&
  (import.meta.env.DEV || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname))
export const reviewKey = 'club-website-v2:' + import.meta.env.VITE_CLUB_SLUG

export function readDesign(remote: unknown) {
  if (localReview) {
    try {
      const local = localStorage.getItem(reviewKey)
      if (local) return website(JSON.parse(local))
    } catch {
      /* Storage may be disabled. Fall back to the configured brand. */
    }
  }
  return website(remote)
}
