import client from '#client'

export const site: Omit<typeof client, 'hours' | 'plans' | 'address'> & {
  coaching?: { title: string; description: string; image: string }
  hours: string[]
  address: string[]
  plans: Plan[]
} = client
export const plans = site.plans

export const durations = [
  { months: 1, label: '1 Month' },
  { months: 3, label: '3 Months' },
  { months: 6, label: '6 Months' },
] as const

export type Plan = {
  id: string
  name: string
  tag: string
  monthly: number
  featured?: boolean
  features: string[]
}

export const formatINR = (n: number) => '₹' + n.toLocaleString('en-IN')

export const waLink = (text: string) => `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(text)}`
