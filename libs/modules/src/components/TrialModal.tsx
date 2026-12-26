import { useEffect, useState } from 'react'
import { CheckCircle2, Loader2, Sparkles, X } from 'lucide-react'
import type { FitnessGoal } from '@config/fitnessMath'
import { localReview } from '@config/website'
import WhatsAppIcon from './WhatsAppIcon'

export interface TrialPreset {
  name?: string
  goal?: FitnessGoal
  plan?: string
}

const SLOT_OPTIONS = [
  { id: 'morning', label: 'Morning (6–10 AM)' },
  { id: 'midday', label: 'Midday (11 AM–4 PM)' },
  { id: 'evening', label: 'Evening (5–9 PM)' },
  { id: 'flexible', label: 'Flexible' },
] as const

const GOAL_OPTIONS: { id: FitnessGoal; label: string }[] = [
  { id: 'fat_loss', label: 'Fat Loss' },
  { id: 'muscle_gain', label: 'Muscle Gain' },
  { id: 'strength', label: 'Strength & Power' },
  { id: 'mobility', label: 'Mobility & Recovery' },
  { id: 'general', label: 'General Fitness' },
]

export default function TrialModal(props: {
  open: boolean
  onClose: () => void
  preset?: TrialPreset | null
  site: { name: string; shortName: string; whatsapp: string }
  chat: boolean
  preview?: boolean
}) {
  if (!props.open) return null
  const resetKey = `${props.preset?.name ?? ''}|${props.preset?.goal ?? ''}|${props.preset?.plan ?? ''}`
  return <TrialModalBody key={resetKey} {...props} />
}

function TrialModalBody({
  onClose,
  preset,
  site,
  chat,
  preview,
}: {
  open: boolean
  onClose: () => void
  preset?: TrialPreset | null
  site: { name: string; shortName: string; whatsapp: string }
  chat: boolean
  preview?: boolean
}) {
  const [name, setName] = useState(preset?.name ?? '')
  const [phone, setPhone] = useState('')
  const [goal, setGoal] = useState<FitnessGoal>(preset?.goal ?? 'general')
  const [slot, setSlot] = useState<(typeof SLOT_OPTIONS)[number]['id']>('evening')
  const [plan] = useState(preset?.plan ?? '')
  const [notes, setNotes] = useState('')
  const [hp, setHp] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const cleanPhone = phone.replace(/\D/g, '')
  const normalizedPhone =
    cleanPhone.length === 12 && cleanPhone.startsWith('91')
      ? cleanPhone.slice(2)
      : cleanPhone.length === 11 && cleanPhone.startsWith('0')
        ? cleanPhone.slice(1)
        : cleanPhone

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    const trimmedName = name.trim().replace(/\s+/g, ' ')
    if (trimmedName.length < 2 || trimmedName.length > 80) {
      setError('Please enter your full name (2–80 characters).')
      return
    }
    if (!/^[6-9]\d{9}$/.test(normalizedPhone) && !/^\d{10,15}$/.test(cleanPhone)) {
      setError('Please enter a valid 10-digit mobile number.')
      return
    }
    if (notes.length > 500) {
      setError('Notes must be 500 characters or fewer.')
      return
    }

    setBusy(true)
    try {
      const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
      const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined
      const clubSlug = import.meta.env.VITE_CLUB_SLUG as string

      if (url && key && !preview && !localReview) {
        const res = await fetch(`${url}/rest/v1/rpc/submit_enquiry`, {
          method: 'POST',
          headers: {
            apikey: key,
            'Content-Type': 'application/json',
            'Content-Profile': 'gym',
            'Accept-Profile': 'gym',
          },
          body: JSON.stringify({
            club: clubSlug,
            payload: {
              full_name: trimmedName,
              phone: normalizedPhone,
              goal,
              preferred_slot: slot,
              interested_plan: plan || null,
              notes: notes.trim() || null,
              website_hp: hp,
            },
          }),
        })
        if (!res.ok) {
          const body = (await res.json().catch(() => null)) as { message?: string } | null
          throw new Error(body?.message || 'Could not save your trial request. Please try again.')
        }
      } else {
        // Local preview mode without hitting production DB
        try {
          const k = `club-local-leads:${clubSlug}`
          const prev = JSON.parse(localStorage.getItem(k) || '[]') as unknown[]
          prev.unshift({ full_name: trimmedName, phone: normalizedPhone, goal, preferred_slot: slot, interested_plan: plan, created_at: new Date().toISOString() })
          localStorage.setItem(k, JSON.stringify(prev.slice(0, 20)))
        } catch {
          /* ignore storage failures */
        }
      }
      setDone(true)
    } catch (err) {
      setError((err as Error).message || 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const waMessage = `Hi ${site.name}! I just booked a free trial pass.\nName: ${name.trim()}\nGoal: ${goal.replace('_', ' ')}\nPreferred time: ${slot}${plan ? `\nPlan interest: ${plan}` : ''}`
  const waHref = site.whatsapp ? `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(waMessage)}` : ''

  return (
    <div className="trial-backdrop" role="dialog" aria-modal="true" aria-labelledby="trial-modal-title" onClick={onClose}>
      <div className="trial-modal" onClick={(e) => e.stopPropagation()}>
        <div className="trial-modal-head">
          <div>
            <small>
              <Sparkles size={13} /> {site.shortName} · Free Trial Pass
            </small>
            <h3 id="trial-modal-title">{done ? 'Trial pass reserved!' : 'Book your free gym trial'}</h3>
          </div>
          <button type="button" className="trial-close" onClick={onClose} aria-label="Close trial dialog">
            <X size={18} />
          </button>
        </div>

        {done ? (
          <div className="trial-done">
            <CheckCircle2 size={44} />
            <p>
              Thanks <strong>{name.trim()}</strong>! Our coaching desk at <strong>{site.name}</strong> has received your
              request and will reach out on <strong>{normalizedPhone}</strong>.
            </p>
            <div className="trial-done-actions">
              {chat && waHref && (
                <a className="club-button" href={waHref} target="_blank" rel="noopener noreferrer">
                  <WhatsAppIcon className="size-5" />
                  Confirm on WhatsApp
                </a>
              )}
              <button type="button" className="trial-secondary-btn" onClick={onClose}>
                Back to club
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="trial-form" noValidate>
            {/* Honeypot anti-spam trap */}
            <input
              type="text"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="trial-hp"
              value={hp}
              onChange={(e) => setHp(e.target.value)}
            />

            <label>
              <span>Full Name *</span>
              <input
                type="text"
                required
                maxLength={80}
                autoFocus
                placeholder="e.g. Aarav Verma"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>

            <label>
              <span>Mobile Number (WhatsApp / Call) *</span>
              <input
                type="tel"
                inputMode="numeric"
                required
                maxLength={15}
                placeholder="10-digit mobile number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </label>

            <div className="trial-row-2">
              <label>
                <span>Primary Goal</span>
                <select value={goal} onChange={(e) => setGoal(e.target.value as FitnessGoal)}>
                  {GOAL_OPTIONS.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span>Preferred Time</span>
                <select value={slot} onChange={(e) => setSlot(e.target.value as (typeof SLOT_OPTIONS)[number]['id'])}>
                  {SLOT_OPTIONS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {plan && (
              <div className="trial-plan-chip">
                Selected interest: <strong>{plan}</strong>
              </div>
            )}

            <label>
              <span>Anything we should know? (optional)</span>
              <textarea
                rows={2}
                maxLength={500}
                placeholder="Beginner, returning after a break, looking for personal training..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </label>

            {error && (
              <p role="alert" className="trial-error">
                {error}
              </p>
            )}

            <button type="submit" className="club-button trial-submit" disabled={busy}>
              {busy ? <Loader2 size={18} className="animate-spin" /> : null}
              {busy ? 'Reserving trial...' : 'Reserve Free Trial Pass'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
