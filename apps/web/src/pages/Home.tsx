import Visit from '@modules/components/Visit'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, ArrowUp, Check, ChevronDown, Pause, Play, Sparkles } from 'lucide-react'
import { MotionConfig, useReducedMotion } from 'framer-motion'
import { useCatalog } from '@clubs/api/src/catalog'
import Navbar from '@modules/components/Navbar'
import { Brand } from '@modules/components/Brand'
import Pulse from '@modules/components/Pulse'
import Plate from '@modules/components/Plate'
import BarbellLab3D from '@modules/components/BarbellLab3D'
import BodyZone3D from '@modules/components/BodyZone3D'
import GoalPassLab from '@modules/components/GoalPassLab'
import TrialModal, { type TrialPreset } from '@modules/components/TrialModal'
import Pricing from '@modules/components/Pricing'
import ReelShowcase from '@modules/components/ReelShowcase'
import WhatsAppIcon from '@modules/components/WhatsAppIcon'
import { formatINR } from '@config/site'
import { normalizeInstagramHandle } from '@config/instagram'
import { labels, imagePath, type Website, type Section } from '@config/website'
import './club.css'

const currentYear = new Date().getFullYear()
type Catalog = ReturnType<typeof useCatalog>
const gallery = ['equipment', 'deadlift', 'cardio', 'training', 'squat', 'dumbbells']
const captions = ['The gym floor', 'Deadlifts', 'Cardio', 'Training', 'Squats', 'Free weights']
function Gallery() {
  const [slide, set] = useState(0)
  return (
    <div className="club-gallery">
      <div className="club-gallery-main">
        <img loading="lazy" key={slide} src={'/images/' + gallery[slide] + '.jpg'} alt={captions[slide]} />
        <div className="gallery-tools">
          <span aria-live="polite">
            0{slide + 1} / 06　{captions[slide]}
          </span>
          <button aria-label="Previous photo" onClick={() => set((slide + 5) % 6)}>
            <ArrowLeft />
          </button>
          <button aria-label="Next photo" onClick={() => set((slide + 1) % 6)}>
            <ArrowRight />
          </button>
        </div>
      </div>
      <div className="gallery-thumbs">
        {gallery.map((id, i) => (
          <button key={id} aria-label={captions[i]} aria-pressed={slide === i} onClick={() => set(i)}>
            <img loading="lazy" alt="" src={'/images/' + id + '.jpg'} />
          </button>
        ))}
      </div>
    </div>
  )
}

function Training({ site, studio }: Pick<Catalog, 'site'> & { studio: boolean }) {
  const [active, set] = useState(0)
  if (studio)
    return (
      <div className="club-routine">
        <img key={active} loading="lazy" src={site.services[active].img} alt={site.services[active].title} />
        <div>
          {site.services.map((s, i) => (
            <button key={s.title} aria-expanded={active === i} onClick={() => set(i)}>
              <span>0{i + 1}</span>
              <strong>{s.title}</strong>
              <ChevronDown />
              {active === i && <p>{s.line}</p>}
            </button>
          ))}
        </div>
      </div>
    )
  return (
    <div className="club-cards">
      {site.services.map((s, i) => (
        <article key={s.title}>
          <img loading="lazy" src={s.img} alt="" />
          <small>0{i + 1}</small>
          <div>
            <h3>{s.title}</h3>
            <p>{s.line}</p>
          </div>
        </article>
      ))}
    </div>
  )
}

export function Landing({
  catalog,
  design,
  instagramHandleOverride,
  preview,
}: {
  catalog: Catalog
  design: Website
  instagramHandleOverride?: string
  preview?: () => void
}) {
  const { site, plans } = catalog
  const activeInstagramHandle = normalizeInstagramHandle(
    instagramHandleOverride !== undefined ? instagramHandleOverride : site.instagramHandle ?? '',
  )
  const effectiveSite =
    instagramHandleOverride !== undefined ? { ...site, instagramHandle: activeInstagramHandle } : site
  const [paused, pause] = useState(false)
  const [trialOpen, setTrialOpen] = useState(false)
  const [trialPreset, setTrialPreset] = useState<TrialPreset | null>(null)
  const reduce = useReducedMotion()
  const motion = design.motion && !reduce && !paused
  const studio = design.layout === 'studio'
  const showTrial = design.showTrial !== false
  const openTrial = (preset?: TrialPreset) => {
    setTrialPreset(preset ?? null)
    setTrialOpen(true)
  }
  const hasReelsContent = Boolean(activeInstagramHandle || design.reels.some((r) => !r.hidden))
  const order = design.order.filter(
    (id) =>
      !design.hidden.includes(id) &&
      (id !== 'reels' || hasReelsContent) &&
      (id !== 'visit' || !!(effectiveSite.address.length || effectiveSite.whatsapp || design.week.length || effectiveSite.email || activeInstagramHandle)),
  )
  const links = order.filter((id) => labels[id])
  const first = links.includes('plans') && plans.length ? 'plans' : links[0]
  const contact =
    'https://wa.me/' +
    site.whatsapp +
    '?text=' +
    encodeURIComponent('Hi ' + site.name + '! I would like to know more about membership.')
  const chat = !!site.whatsapp && design.showChat
  const title = (eyebrow: string, heading: string) => (
    <div className="club-heading">
      <small>{eyebrow}</small>
      <h2>{heading}</h2>
    </div>
  )
  const blocks: Record<Section, ReactNode> = {
    ticker: (
      <div className="club-tape" aria-hidden="true">
        <div>
          {[0, 1, 2, 3].map((n) => (
            <span key={n}>
              {(studio
                ? ['Move', 'Breathe', 'Recover', 'Repeat']
                : ['Strength', 'Cardio', 'Nutrition', 'Coaching']
              ).map((w) => (
                <b key={w}>
                  {w}
                  <i>✳</i>
                </b>
              ))}
            </span>
          ))}
        </div>
      </div>
    ),
    services: (
      <>
        {title(studio ? 'Your practice' : 'Training floor', studio ? 'Move your way.' : 'Pick your focus.')}
        <Training site={site} studio={studio} />
      </>
    ),
    zones: (
      <>
        {title('Interactive 3D guide', studio ? 'Explore every zone.' : 'Target every muscle.')}
        <BodyZone3D motion={motion} onBookTrial={showTrial ? (p) => openTrial(p) : undefined} />
      </>
    ),
    why: (
      <div className="club-why">
        <div>
          {title(site.shortName, studio ? 'Small steps. Real strength.' : 'Inside the club.')}
          <ul>
            {site.benefits.map((b) => (
              <li key={b}>
                <Check size={21} />
                {b}
              </li>
            ))}
          </ul>
        </div>
        {motion ? (
          <Plate />
        ) : (
          <img loading="lazy" className="stationary" src="/images/dumbbells.jpg" alt="Free weights" />
        )}
      </div>
    ),
    lab: (
      <div className="club-lab-stack">
        {title('3D Strength lab & calculator', studio ? 'Load the bar. Plan your goal.' : 'Test your lift. Build your pass.')}
        <BarbellLab3D motion={motion} />
        <GoalPassLab
          site={site}
          plans={plans}
          motion={motion}
          onClaimTrial={showTrial ? (p) => openTrial(p) : undefined}
        />
      </div>
    ),
    plans: (
      <>
        {title(
          'Membership',
          plans.length === 1 ? 'Train your way.' : plans.length ? 'Choose your plan.' : 'Memberships coming soon.',
        )}
        {plans.length ? (
          <Pricing
            site={{ ...site, whatsapp: chat ? site.whatsapp : '' }}
            plans={plans}
            onBookTrial={showTrial ? (p) => openTrial(p) : undefined}
          />
        ) : (
          <p>Plans and prices will appear here when the club opens registration.</p>
        )}
      </>
    ),
    reels: (
      <>
        {title(
          activeInstagramHandle ? `@${activeInstagramHandle}` : 'Instagram reels',
          studio ? 'In motion on Instagram.' : 'Watch us lift.',
        )}
        <ReelShowcase
          clubName={effectiveSite.shortName}
          instagramHandle={activeInstagramHandle}
          reels={design.reels}
          motion={motion}
          studio={studio}
          onBookTrial={showTrial ? () => openTrial() : undefined}
        />
      </>
    ),
    gallery: (
      <>
        {title('Gallery', studio ? 'In motion.' : 'On the floor.')}
        <Gallery />
      </>
    ),
    visit: (
      <>
        {title('Location & hours', 'Visit the club.')}
        <Visit site={effectiveSite} week={design.week} chat={chat} contact={contact} motion={motion} />
      </>
    ),
  }
  return (
    <MotionConfig reducedMotion={motion ? 'never' : 'always'}>
      <div className={'club ' + design.layout + (motion ? ' moving' : ' still')} id="top">
        <Navbar design={design} order={order} preview={preview} />
        <main>
          <section className="club-hero">
            <div className="hero-picture">
              <img fetchPriority="high" src={imagePath(design.photo)} alt="" />
              {studio && (
                <div className="studio-stamp" aria-hidden="true">
                  <svg viewBox="0 0 100 100">
                    <defs>
                      <path id="stamp-loop" d="M50 50m-38 0a38 38 0 1 1 76 0a38 38 0 1 1 -76 0" />
                    </defs>
                    <text>
                      <textPath href="#stamp-loop" textLength="238">
                        STRENGTH • MOVEMENT • RECOVERY •{' '}
                      </textPath>
                    </text>
                  </svg>
                  <span>✳</span>
                </div>
              )}
            </div>
            <div className="club-wrap hero-inner">
              <div className="hero-copy">
                <small>
                  {motion ? <Pulse /> : <span className="still-signal">✳</span>}
                  {studio ? 'Movement & wellbeing' : site.address[0]?.split(',')[0] || site.shortName}
                </small>
                <h1>
                  <span>{design.headline}</span>
                  <em>{design.accent}</em>
                </h1>
                <p>{design.intro}</p>
                <div className="hero-actions">
                  {first && (
                    <a className="club-button" href={'#' + first}>
                      {first === 'plans'
                        ? plans.length
                          ? plans.length === 1
                            ? 'View membership'
                            : 'View plans'
                          : 'Membership updates'
                        : first === 'why'
                          ? 'Explore the club'
                          : labels[first]}
                      <ArrowUpRight size={21} />
                    </a>
                  )}
                  {showTrial && (
                    <button type="button" className="club-secondary" onClick={() => openTrial()}>
                      <Sparkles size={17} />
                      Book free trial
                    </button>
                  )}
                  {chat ? (
                    <a className="club-secondary" href={contact}>
                      <WhatsAppIcon className="size-5" />
                      WhatsApp us
                    </a>
                  ) : (
                    !showTrial &&
                    links.includes('services') &&
                    first !== 'services' && (
                      <a className="club-secondary" href="#services">
                        Training <ArrowDown size={17} />
                      </a>
                    )
                  )}
                </div>
              </div>
            </div>
            <div className="hero-foot">
              {links.length > 0 && (
                <a href={'#' + links[0]}>
                  <ArrowDown size={16} /> Scroll to explore
                </a>
              )}
              {plans.length > 0 && links.includes('plans') && (
                <a href="#plans">From {formatINR(Math.min(...plans.map((p) => p.monthly)))}/month</a>
              )}
              {design.motion && !reduce && (
                <button aria-label={motion ? 'Pause animations' : 'Play animations'} onClick={() => pause(!paused)}>
                  {motion ? <Pause size={15} /> : <Play size={15} />}
                </button>
              )}
            </div>
          </section>
          {order.map((id) => (
            <section key={id} id={id} className={id === 'ticker' ? '' : 'club-section club-wrap'}>
              {blocks[id]}
            </section>
          ))}
        </main>
        <footer className="club-footer">
          <div className="club-wrap">
            <div>
              <a href="#top">
                <Brand design={design} />
              </a>
              <a className="club-up" href="#top" aria-label="Back to top">
                <ArrowUp />
              </a>
            </div>
            <nav aria-label="Footer">
              {links.map((id) => (
                <a key={id} href={'#' + id}>
                  {labels[id]}
                </a>
              ))}
              {!preview && <Link to="/data-protection">Data Protection</Link>}
              {!preview && <Link to="/terms">Terms &amp; Conditions</Link>}
            </nav>
            <div>
              <span>
                © {currentYear} {site.name}
              </span>
              {!preview && (
                <Link to="/admin">
                  Staff access <ArrowUpRight size={15} />
                </Link>
              )}
            </div>
          </div>
        </footer>
        <TrialModal
          open={trialOpen}
          onClose={() => setTrialOpen(false)}
          preset={trialPreset}
          site={site}
          chat={chat}
          preview={Boolean(preview)}
        />
      </div>
    </MotionConfig>
  )
}

export default function Home() {
  const catalog = useCatalog()
  return <Landing catalog={catalog} design={catalog.design} />
}
