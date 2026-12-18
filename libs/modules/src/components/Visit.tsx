import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { ArrowUpRight, Check, Clock3, Copy, Mail, MapPin, Navigation, Phone } from 'lucide-react'
import InstagramIcon from './InstagramIcon'
import { clubTime, days, range, timeLabel } from '@config/hours'
import { instagramProfileUrl, normalizeInstagramHandle } from '@config/instagram'
import type { site as Site } from '@config/site'
import WhatsAppIcon from './WhatsAppIcon'

function pointer(e: PointerEvent<HTMLElement>) {
  if (e.pointerType !== 'mouse') return
  const el = e.currentTarget
  const rect = el.getBoundingClientRect()
  el.style.setProperty('--px', ((e.clientX - rect.left) / rect.width) * 100 + '%')
  el.style.setProperty('--py', ((e.clientY - rect.top) / rect.height) * 100 + '%')
}

function Address({ site, motion }: { site: typeof Site; motion: boolean }) {
  const [feedback, set] = useState('')
  const timer = useRef<number | undefined>(undefined)
  const address = site.address.join(', ')
  const query = site.mapsQuery || address
  const destination =
    'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(query)
  const mapEmbed =
    'https://maps.google.com/maps?q=' + encodeURIComponent(query) + '&t=&z=15&ie=UTF8&iwloc=&output=embed'
  useEffect(() => () => clearTimeout(timer.current), [])
  async function copy() {
    try {
      await navigator.clipboard.writeText(address)
      set('Copied')
    } catch {
      set('Select the address to copy')
    }
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => set(''), 2600)
  }
  return (
    <article className="visit-surface visit-address" onPointerMove={motion ? pointer : undefined}>
      <div className="visit-map">
        <iframe
          className="visit-map-frame"
          title={`${site.name} location map`}
          src={mapEmbed}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
        />
        <span className="visit-label visit-map-pill">
          <MapPin size={15} /> Location
        </span>
        <a
          href={destination}
          className="visit-out visit-map-pill"
          target="_blank"
          rel="noreferrer"
          aria-label="Open directions in Google Maps"
        >
          <ArrowUpRight size={18} />
        </a>
      </div>
      <div className="visit-address-info">
        <h3>{site.address[0].split(',')[0]}</h3>
        <p>{address}</p>
        <div className="visit-actions">
          <a className="club-button" href={destination} target="_blank" rel="noreferrer">
            <Navigation size={17} />
            Get directions
          </a>
          <button onClick={copy} aria-live="polite">
            {feedback === 'Copied' ? <Check size={16} /> : <Copy size={16} />}
            {feedback || 'Copy address'}
          </button>
        </div>
      </div>
    </article>
  )
}
function Hours({ week, motion }: { week: string[]; motion: boolean }) {
  const [now, setNow] = useState(() => new Date())
  const [selected, pick] = useState<number | null>(null)
  const { open, next, day, minute } = clubTime(week, now)
  const current = selected ?? day
  const interval = range(week[current])
  useEffect(() => {
    const update = () => setNow(new Date())
    const timer = setInterval(update, 15000)
    document.addEventListener('visibilitychange', update)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  return (
    <article className="visit-surface visit-hours" onPointerMove={motion ? pointer : undefined}>
      <div className="hour-head">
        <span className="visit-label">
          <Clock3 size={17} />
          Opening hours
        </span>
        <span className={'visit-status ' + (open ? 'is-open' : '')}>
          <i />
          {open ? 'Open now' : 'Closed now'}
        </span>
      </div>
      <div className="day-row" role="group" aria-label="Choose a day">
        {days.map((name, i) => (
          <button
            key={name}
            aria-label={name}
            aria-pressed={current === i}
            aria-current={day === i ? 'date' : undefined}
            onClick={() => pick(i === day ? null : i)}
          >
            {name.slice(0, 3)}
          </button>
        ))}
      </div>
      <div className="visit-time" aria-live="polite" key={current}>
        <span>{day === current ? 'Today' : days[current]}</span>
        <strong>
          {interval ? (
            <>
              {timeLabel(interval.start)} <em>–</em> {timeLabel(interval.end)}
            </>
          ) : (
            'Closed'
          )}
        </strong>
      </div>
      <div className="visit-meter" aria-hidden="true">
        {interval && (
          <i style={{ left: interval.start / 14.4 + '%', width: (interval.end - interval.start) / 14.4 + '%' }} />
        )}
        {current === day && <b style={{ left: minute / 14.4 + '%' }} />}
      </div>
      <div className="time-foot">
        {day === current ? (
          <span>{next || 'No opening times scheduled'}</span>
        ) : (
          <button onClick={() => pick(null)}>Back to today</button>
        )}
        <span>{timeLabel(minute)} IST</span>
      </div>
    </article>
  )
}
export default function Visit({
  site,
  week,
  chat,
  contact,
  motion,
}: {
  site: typeof Site
  week: string[]
  chat: boolean
  contact: string
  motion: boolean
}) {
  const igHandle = normalizeInstagramHandle(site.instagramHandle ?? '')
  const igUrl = instagramProfileUrl(igHandle)
  return (
    <div className="visit-grid">
      {!!site.address.length && <Address site={site} motion={motion} />}
      {(week.length > 0 || site.whatsapp || site.email || igUrl) && (
        <div className="visit-side">
          {week.length === 7 && <Hours week={week} motion={motion} />}
          {(site.whatsapp || site.email || igUrl) && (
            <article className="visit-surface visit-contact" onPointerMove={motion ? pointer : undefined}>
              {site.whatsapp && (
                <a href={'tel:+' + site.whatsapp}>
                  <i>
                    <Phone size={19} />
                  </i>
                  <span>Call</span>
                  <strong>{site.phoneDisplay}</strong>
                  <ArrowUpRight size={18} />
                </a>
              )}
              {site.email && (
                <a href={'mailto:' + site.email}>
                  <i>
                    <Mail size={19} />
                  </i>
                  <span>Email</span>
                  <strong>{site.email}</strong>
                  <ArrowUpRight size={18} />
                </a>
              )}
              {chat && (
                <a href={contact} target="_blank" rel="noreferrer">
                  <i>
                    <WhatsAppIcon className="size-5" />
                  </i>
                  <span>WhatsApp</span>
                  <strong>Message the club</strong>
                  <ArrowUpRight size={18} />
                </a>
              )}
              {igUrl && (
                <a href={igUrl} target="_blank" rel="noreferrer">
                  <i>
                    <InstagramIcon size={19} />
                  </i>
                  <span>Instagram</span>
                  <strong>@{igHandle}</strong>
                  <ArrowUpRight size={18} />
                </a>
              )}
            </article>
          )}
        </div>
      )}
    </div>
  )
}
