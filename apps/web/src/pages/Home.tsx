import { useCatalog } from '@clubs/api/src/catalog'
import { Link } from 'react-router-dom'
import { ArrowRight, Clock, Dumbbell, MapPin, Phone, Salad, ShieldCheck, Zap, Users, Trophy } from 'lucide-react'
import Navbar from '@modules/components/Navbar'
import Pricing from '@modules/components/Pricing'
import Reveal from '@modules/components/Reveal'
import WhatsAppIcon from '@modules/components/WhatsAppIcon'
import { formatINR } from '@config/site'

const icons = [Dumbbell, Zap, Salad, Trophy]
const reasons = [ShieldCheck, Dumbbell, Users, Clock]

const marquee = ['Strength', 'Cardio', 'Nutrition', 'Coaching', 'Discipline', 'Results']

function SectionHead({ kicker, title }: { kicker: string; title: string }) {
  return (
    <Reveal className="mx-auto max-w-3xl text-center">
      <p className="text-sm font-semibold uppercase tracking-[0.3em] text-ember">{kicker}</p>
      <h2 className="mt-3 font-display text-4xl font-bold uppercase leading-[1.05] tracking-wide text-chrome sm:text-5xl lg:text-6xl">
        {title}
      </h2>
    </Reveal>
  )
}

export default function Home() {
  const { site, plans } = useCatalog()
  const waLink = (msg: string) => `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(msg)}`
  const from = Math.min(...plans.map((p) => p.monthly))

  return (
    <>
      <Navbar site={site} />

      <main id="top">
        {/* HERO */}
        <section className="relative mx-auto grid min-h-[88svh] max-w-[94rem] items-center gap-8 px-5 pt-24 pb-10 sm:px-10 lg:grid-cols-2 lg:py-28">
          <div className="relative order-last h-[48svh] overflow-hidden rounded-[var(--club-radius)] lg:absolute lg:inset-y-24 lg:right-10 lg:h-auto lg:w-[48%]">
            <img
              src={`/images/${site.hero}.jpg`}
              alt=""
              fetchPriority="high"
              className="absolute inset-0 h-full w-full object-cover object-[65%_center]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-transparent to-transparent" />
            <a
              href="#services"
              className="absolute inset-x-6 bottom-6 flex items-center justify-between border-t border-white/30 pt-4 text-xs font-bold tracking-[0.2em] text-white uppercase"
            >
              Explore training <ArrowRight className="rotate-45 text-ember" />
            </a>
          </div>
          <div className="relative lg:py-12 lg:pl-8">
            <Reveal>
              <p className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.25em] text-accent-soft">
                <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                {site.shortName}
              </p>
            </Reveal>
            <Reveal delay={0.08}>
              <h1 className="mt-6 max-w-4xl font-display text-[clamp(2.5rem,9vw,6rem)] lg:text-[clamp(3rem,5vw,5rem)] font-bold uppercase leading-[1.05] tracking-tight">
                <span className="text-chrome">{site.headline[0]}</span>
                <br />
                <span className="text-ember">{site.headline[1]}</span>
              </h1>
            </Reveal>
            <Reveal delay={0.16}>
              <p className="mt-6 max-w-md text-lg text-silver/80 sm:text-xl">{site.intro}</p>
            </Reveal>
            <Reveal delay={0.24}>
              <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:gap-4">
                <a
                  href="#plans"
                  className="group inline-flex h-14 items-center justify-center gap-2 rounded-full bg-primary px-8 font-semibold uppercase tracking-wider text-white shadow-[0_10px_40px_-10px_color-mix(in_srgb,var(--color-primary)_80%,transparent)] transition hover:bg-primary-deep"
                >
                  {plans.length ? 'View Plans' : 'Membership updates'}
                  <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
                </a>
                {site.whatsapp && (
                  <a
                    href={waLink(`Hi ${site.name}! I'd like to know more about memberships.`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-14 items-center justify-center gap-2 rounded-full border border-silver/30 px-8 font-semibold uppercase tracking-wider text-white backdrop-blur transition hover:border-white"
                  >
                    <WhatsAppIcon className="h-5 w-5" />
                    WhatsApp Us
                  </a>
                )}
              </div>
            </Reveal>

            {plans.length > 0 && (
              <Reveal delay={0.32}>
                <dl className="mt-12 grid max-w-lg grid-cols-3 gap-4 border-t border-line pt-8 sm:gap-8">
                  {[
                    { k: 'From', v: `${formatINR(from)}/mo` },
                    ...(site.hours.length ? [{ k: 'Open', v: '7 Days' }] : []),
                    { k: 'Plans', v: String(plans.length) },
                  ].map((s) => (
                    <div key={s.k} className="min-w-0">
                      <dt className="text-xs uppercase tracking-[0.2em] text-mute">{s.k}</dt>
                      <dd className="mt-1 whitespace-nowrap font-display text-[clamp(1.15rem,6.2vw,2.25rem)] font-bold text-white">
                        {s.v}
                      </dd>
                    </div>
                  ))}
                </dl>
              </Reveal>
            )}
          </div>
        </section>

        {/* MARQUEE */}
        <div className="overflow-hidden border-y border-line bg-primary py-4" aria-hidden="true">
          <div className="animate-marquee flex w-max">
            {[...marquee, ...marquee, ...marquee, ...marquee].map((w, i) => (
              <span
                key={i}
                className="flex items-center font-display text-2xl font-bold uppercase tracking-wider text-white sm:text-3xl"
              >
                <span className="px-6">{w}</span>
                <span className="text-ink/60">✦</span>
              </span>
            ))}
          </div>
        </div>

        {/* SERVICES */}
        <section id="services" className="mx-auto max-w-7xl px-5 py-24 sm:px-8 sm:py-32">
          <SectionHead kicker="Training" title="Explore the floor" />
          <div className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-2">
            {site.services
              .map((service, i) => ({ ...service, icon: icons[i] }))
              .map((s, i) => (
                <Reveal key={s.title} delay={i * 0.08}>
                  <article className="group relative h-[22rem] overflow-hidden rounded-[var(--club-radius)] border border-line bg-coal">
                    <img
                      src={s.img}
                      alt={s.title}
                      loading="lazy"
                      className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/55 to-ink/5" />
                    <div className="absolute inset-x-0 bottom-0 p-8">
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-white">
                        <s.icon size={22} />
                      </span>
                      <h3 className="mt-4 font-display text-2xl font-bold uppercase tracking-wide text-white">
                        {s.title}
                      </h3>
                      <p className="mt-2 text-silver/75">{s.line}</p>
                    </div>
                  </article>
                </Reveal>
              ))}
          </div>
        </section>

        {/* PLANS */}
        <section id="plans" className="relative overflow-hidden border-y border-line bg-coal/50 py-24 sm:py-32">
          <div className="pointer-events-none absolute left-1/2 top-0 h-[32rem] w-[32rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/20 blur-[140px]" />
          <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
            <SectionHead kicker="Membership" title={plans.length ? 'Choose Your Plan' : 'Memberships Coming Soon'} />
            <Reveal delay={0.1} className="mt-12">
              {plans.length ? (
                <Pricing plans={plans} site={site} />
              ) : (
                <p className="text-center text-silver">
                  Plans, opening hours and contact details will be announced here.
                </p>
              )}
            </Reveal>
          </div>
        </section>

        {/* WHY US */}
        <section id="why" className="mx-auto max-w-7xl px-5 py-24 sm:px-8 sm:py-32">
          <div className="grid items-center gap-14 lg:grid-cols-2">
            <div className="grid grid-cols-2 gap-4">
              <Reveal className="relative col-span-2 h-64 overflow-hidden rounded-[var(--club-radius)] sm:h-80">
                <img
                  src="/images/deadlift.jpg"
                  alt="Deadlift training"
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover"
                />
              </Reveal>
              <Reveal delay={0.08} className="relative h-48 overflow-hidden rounded-[var(--club-radius)] sm:h-60">
                <img
                  src="/images/dumbbells.jpg"
                  alt="Dumbbell training"
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover"
                />
              </Reveal>
              <Reveal delay={0.16} className="relative h-48 overflow-hidden rounded-[var(--club-radius)] sm:h-60">
                <img
                  src="/images/cardio.jpg"
                  alt="Cardio zone"
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover"
                />
              </Reveal>
            </div>

            <div>
              <Reveal>
                <p className="text-sm font-semibold uppercase tracking-[0.3em] text-ember">{site.shortName}</p>
                <h2 className="mt-3 font-display text-4xl font-bold uppercase leading-[1.05] tracking-wide text-chrome sm:text-5xl lg:text-6xl">
                  Train with purpose
                </h2>
              </Reveal>
              <div className="mt-10 grid gap-4 sm:grid-cols-2">
                {reasons.map((Icon, i) => (
                  <Reveal key={site.benefits[i]} delay={i * 0.06}>
                    <div className="flex h-full items-center gap-4 rounded-2xl border border-line bg-coal p-5 transition hover:border-primary/60">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-ember">
                        <Icon size={22} />
                      </span>
                      <span className="font-display text-xl font-semibold uppercase tracking-wide text-white">
                        {site.benefits[i]}
                      </span>
                    </div>
                  </Reveal>
                ))}
              </div>
            </div>
          </div>
        </section>

        {site.whatsapp && (
          <>
            <section className="px-5 sm:px-8">
              <Reveal className="relative mx-auto max-w-7xl overflow-hidden rounded-[2rem] border border-line">
                <img
                  src="/images/squat.jpg"
                  alt=""
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover object-[center_30%] grayscale"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-primary/95 via-primary-deep/85 to-ink/70" />
                <div className="relative flex flex-col items-start gap-8 px-7 py-14 sm:px-14 sm:py-20 lg:flex-row lg:items-center lg:justify-between">
                  <h2 className="max-w-2xl font-display text-4xl font-bold uppercase leading-[1.02] tracking-wide text-white sm:text-5xl lg:text-6xl">
                    Your First Rep Starts Today
                  </h2>
                  <a
                    href={waLink(`Hi ${site.name}! I'd like to join. Please share the details.`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-14 shrink-0 items-center justify-center gap-2.5 rounded-full bg-white px-8 font-semibold uppercase tracking-wider text-ink transition hover:bg-silver"
                  >
                    <WhatsAppIcon className="h-5 w-5 text-whatsapp" />
                    Message Us
                  </a>
                </div>
              </Reveal>
            </section>

            {/* VISIT */}
            <section id="visit" className="mx-auto max-w-7xl px-5 py-24 sm:px-8 sm:py-32">
              <SectionHead kicker="Find Us" title="Visit The Club" />
              <div className="mt-16 grid gap-5 md:grid-cols-3">
                <Reveal>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(site.mapsQuery)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-full flex-col rounded-[var(--club-radius)] border border-line bg-coal p-7 transition hover:border-primary/60"
                  >
                    <MapPin className="text-ember" size={28} />
                    <h3 className="mt-5 font-display text-xl font-semibold uppercase tracking-wide text-white">
                      Address
                    </h3>
                    <p className="mt-2 text-silver/75">
                      {site.address.map((l) => (
                        <span key={l} className="block">
                          {l}
                        </span>
                      ))}
                    </p>
                  </a>
                </Reveal>
                <Reveal delay={0.08}>
                  <div className="flex h-full flex-col rounded-[var(--club-radius)] border border-line bg-coal p-7">
                    <Clock className="text-ember" size={28} />
                    <h3 className="mt-5 font-display text-xl font-semibold uppercase tracking-wide text-white">
                      Timings
                    </h3>
                    <dl className="mt-2 space-y-1.5 text-silver/75">
                      {site.hours.map((h) => (
                        <div key={h.days} className="flex flex-wrap justify-between gap-x-4">
                          <dt>{h.days}</dt>
                          <dd className="text-white">{h.time}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                </Reveal>
                <Reveal delay={0.16}>
                  <div className="flex h-full flex-col rounded-[var(--club-radius)] border border-line bg-coal p-7">
                    <Phone className="text-ember" size={28} />
                    <h3 className="mt-5 font-display text-xl font-semibold uppercase tracking-wide text-white">
                      Contact
                    </h3>
                    <a
                      href={`tel:+${site.whatsapp}`}
                      className="mt-1 flex min-h-10 items-center text-white hover:text-ember"
                    >
                      {site.phoneDisplay}
                    </a>
                    {site.email && (
                      <a
                        href={`mailto:${site.email}`}
                        className="flex min-h-10 items-center break-all text-silver/75 hover:text-white"
                      >
                        {site.email}
                      </a>
                    )}
                  </div>
                </Reveal>
              </div>
            </section>
          </>
        )}
      </main>

      <footer className="border-t border-line bg-coal/60">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-6 px-5 pb-28 pt-14 text-center sm:px-8 sm:pb-14">
          <img src={'/' + site.logo} alt="" width={922} height={559} className="h-16 w-auto" />
          <strong className="font-display text-3xl uppercase">{site.shortName}</strong>
          <p className="text-sm text-mute">© {site.name}</p>
          <Link className="text-sm text-mute hover:text-white" to="/admin">
            Staff access
          </Link>
        </div>
      </footer>

      {site.whatsapp && (
        <a
          href={waLink(`Hi ${site.name}! I'd like to know more about memberships.`)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat on WhatsApp"
          className="fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-whatsapp text-white shadow-[0_10px_30px_-5px_color-mix(in_srgb,var(--color-whatsapp)_60%,transparent)] transition hover:scale-105"
          style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
        >
          <WhatsAppIcon className="h-7 w-7" />
        </a>
      )}
    </>
  )
}
