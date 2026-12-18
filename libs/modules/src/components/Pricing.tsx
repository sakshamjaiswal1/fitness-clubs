import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Check, ArrowUpRight } from 'lucide-react'
import { durations, formatINR, type Plan } from '@config/site'
import WhatsAppIcon from './WhatsAppIcon'

export default function Pricing({
  plans,
  site,
  onBookTrial,
}: {
  plans: Plan[]
  site: { name: string; whatsapp: string; coaching?: { title: string; description: string; image: string } }
  onBookTrial?: (preset: { plan?: string }) => void
}) {
  const [months, setMonths] = useState<number>(1)

  if (plans.length === 1 && site.coaching) {
    const plan = plans[0]
    const coaching = site.coaching
    return (
      <div className="club-offers">
        <article className="club-pass">
          <h3>{plan.name}</h3>
          <div className="pass-length" role="group" aria-label="Membership duration">
            {durations.map((d) => (
              <button key={d.months} aria-pressed={months === d.months} onClick={() => setMonths(d.months)}>
                {d.label}
              </button>
            ))}
          </div>
          <div aria-live="polite" className="pass-total">
            <strong key={months}>{formatINR(plan.monthly * months)}</strong>
            <span>{months === 1 ? '/ month' : 'for ' + months + ' months'}</span>
          </div>
          <ul>
            {plan.features.map((f) => (
              <li key={f}>
                <Check size={18} />
                {f}
              </li>
            ))}
          </ul>
          <div className="pass-cta-row">
            {site.whatsapp ? (
              <a
                className="club-button"
                href={`https://wa.me/${site.whatsapp}?text=${encodeURIComponent('Hi ' + site.name + '! I would like to join for ' + months + ' month(s).')}`}
              >
                Join on WhatsApp <ArrowUpRight size={18} />
              </a>
            ) : !onBookTrial ? (
              <p>Ask at the front desk to join.</p>
            ) : null}
            {onBookTrial && (
              <button
                type="button"
                className={site.whatsapp ? 'pass-trial-link' : 'club-button'}
                onClick={() => onBookTrial({ plan: `${plan.name} (${months} mo)` })}
              >
                Book 1-day free trial <ArrowUpRight size={16} />
              </button>
            )}
          </div>
        </article>
        <article className="club-coaching">
          <img src={coaching.image} alt="" loading="lazy" />
          <small>Optional · One-on-one</small>
          <div>
            <h3>{coaching.title}</h3>
            <p>{coaching.description}</p>
            {site.whatsapp ? (
              <a
                href={`https://wa.me/${site.whatsapp}?text=${encodeURIComponent('Hi ' + site.name + '! Can you share your personal training fees?')}`}
              >
                Ask about fees <ArrowUpRight size={18} />
              </a>
            ) : (
              <strong>Ask at the club for session fees.</strong>
            )}
          </div>
        </article>
      </div>
    )
  }
  return (
    <div>
      <div className="mx-auto flex w-full max-w-md rounded-full border border-line bg-coal p-1.5" role="tablist">
        {durations.map((d) => {
          const active = d.months === months
          return (
            <button
              key={d.months}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setMonths(d.months)}
              className={`relative h-11 flex-1 rounded-full text-sm font-semibold uppercase tracking-wider transition-colors ${
                active ? 'text-white' : 'text-mute hover:text-silver'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="duration-pill"
                  className="absolute inset-0 rounded-full bg-primary"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                />
              )}
              <span className="relative">{d.label}</span>
            </button>
          )
        })}
      </div>

      <div className="mx-auto mt-12 grid max-w-4xl gap-6 md:grid-cols-2">
        {plans.map((p) => {
          const total = p.monthly * months
          const durationLabel = months === 1 ? '1 month' : `${months} months`
          const msg = `Hi ${site.name}! I want to join the ${p.name} plan (${p.tag}) for ${durationLabel} at ${formatINR(total)}. Please share the joining details.`
          return (
            <div
              key={p.id}
              className={`relative flex flex-col overflow-hidden rounded-3xl border p-7 sm:p-9 ${
                p.featured
                  ? 'border-primary/70 bg-gradient-to-b from-coal to-coal shadow-[0_30px_80px_-30px_color-mix(in_srgb,var(--color-primary)_55%,transparent)]'
                  : 'border-line bg-coal'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">{p.tag}</p>
                {p.featured && (
                  <span className="shrink-0 rounded-full bg-primary px-3 py-1 text-xs font-bold uppercase tracking-widest text-white">
                    Popular
                  </span>
                )}
              </div>
              <h3 className="mt-2 font-display text-3xl font-bold uppercase tracking-wide text-chrome">{p.name}</h3>

              <div className="mt-6 flex min-h-[4.5rem] items-end gap-2">
                <AnimatePresence mode="wait">
                  <motion.span
                    key={total}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    transition={{ duration: 0.25 }}
                    className="font-display text-5xl font-bold leading-none text-white sm:text-6xl"
                  >
                    {formatINR(total)}
                  </motion.span>
                </AnimatePresence>
                <span className="pb-1 text-mute">/ {durationLabel}</span>
              </div>
              <p className="mt-2 h-5 text-sm text-mute">{months > 1 ? `${formatINR(p.monthly)} per month` : ''}</p>

              <ul className="mt-7 flex flex-1 flex-col gap-3.5">
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-3 text-silver">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
                      <Check size={13} strokeWidth={3} />
                    </span>
                    {f}
                  </li>
                ))}
              </ul>

              <div className="mt-9 flex flex-col gap-2.5">
                {site.whatsapp && (
                  <a
                    href={`https://wa.me/${site.whatsapp}?text=${encodeURIComponent(msg)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`flex h-13 items-center justify-center gap-2.5 rounded-full font-semibold uppercase tracking-wider transition ${
                      p.featured
                        ? 'bg-primary text-white hover:bg-primary-deep'
                        : 'border border-silver/30 text-white hover:border-primary hover:bg-primary'
                    }`}
                  >
                    <WhatsAppIcon className="h-5 w-5" />
                    Join on WhatsApp
                  </a>
                )}
                {onBookTrial && (
                  <button
                    type="button"
                    onClick={() => onBookTrial({ plan: `${p.name} (${durationLabel})` })}
                    className="flex h-11 items-center justify-center gap-2 rounded-full border border-line bg-ink/50 text-xs font-semibold uppercase tracking-wider text-silver transition hover:border-primary hover:text-white"
                  >
                    Book 1-Day Free Trial <ArrowUpRight size={15} />
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
