import { site } from './site'
export const sections = {
  ticker: 'Moving banner',
  services: 'Training',
  why: 'Club & 3D feature',
  plans: 'Membership',
  gallery: 'Photo gallery',
  visit: 'Visit & contact',
}
export type Section = keyof typeof sections
export const labels: Record<Section, string> = {
  services: 'Training',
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
  order: site.design.order as Section[],
  hidden: [],
}
export function website(value: unknown): Website {
  const v = value as Website
  if (
    !v ||
    typeof v.headline !== 'string' ||
    typeof v.intro !== 'string' ||
    typeof v.accent !== 'string' ||
    ['motion', 'showLogo', 'showChat'].some((key) => typeof v[key as keyof Website] !== 'boolean') ||
    !Array.isArray(v.order) ||
    !Array.isArray(v.hidden) ||
    v.order.length !== Object.keys(sections).length ||
    new Set(v.order).size !== v.order.length ||
    !v.order.every((k) => Object.hasOwn(sections, k)) ||
    !Object.hasOwn(photos, v.photo) ||
    !Object.hasOwn(photos, v.loginPhoto) ||
    !['arena', 'studio'].includes(v.layout)
  )
    return base
  return {
    ...base,
    ...v,
    week:
      Array.isArray(v.week) && [0, 7].includes(v.week.length) && v.week.every((t) => typeof t === 'string')
        ? v.week
        : base.week,
  }
}

// Review builds never publish website changes to the production database.
export const localReview = import.meta.env.DEV || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
export const reviewKey = 'club-website-v1:' + import.meta.env.VITE_CLUB_SLUG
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
