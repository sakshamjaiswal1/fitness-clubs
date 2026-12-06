import Image from "next/image";
import { ArrowRight, Clock, Dumbbell, MapPin, Phone, Salad, ShieldCheck, Zap, Users, Trophy } from "lucide-react";
import Navbar from "@/components/Navbar";
import Pricing from "@/components/Pricing";
import Reveal from "@/components/Reveal";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import { formatINR, plans, site, waLink } from "@/config/site";

const services = [
  { title: "Gym Equipment", line: "Free weights, racks and machines for every muscle group.", img: "/images/equipment.jpg", icon: Dumbbell },
  { title: "Protein & Supplements", line: "Genuine protein and supplements, available at the club.", img: "/images/supplements.jpg", icon: Zap },
  { title: "Custom Diets", line: "Veg, non-veg or vegan — meal plans built around you.", img: "/images/diet.jpg", icon: Salad },
  { title: "Special Training", line: "One-on-one coaching for fat loss, muscle and strength.", img: "/images/training.jpg", icon: Trophy },
];

const reasons = [
  { icon: ShieldCheck, title: "Certified Trainers" },
  { icon: Dumbbell, title: "Modern Equipment" },
  { icon: Users, title: "Friendly Community" },
  { icon: Clock, title: "Open 7 Days" },
];

const marquee = ["Strength", "Cardio", "Nutrition", "Coaching", "Discipline", "Results"];

function SectionHead({ kicker, title }: { kicker: string; title: string }) {
  return (
    <Reveal className="mx-auto max-w-3xl text-center">
      <p className="text-sm font-semibold uppercase tracking-[0.3em] text-blood">{kicker}</p>
      <h2 className="mt-3 font-display text-4xl font-bold uppercase leading-[1.05] tracking-wide text-chrome sm:text-5xl lg:text-6xl">
        {title}
      </h2>
    </Reveal>
  );
}

export default function Home() {
  const from = Math.min(...plans.map((p) => p.monthly));

  return (
    <>
      <Navbar />

      <main id="top">
        {/* HERO */}
        <section className="grain relative flex min-h-[100svh] items-center overflow-hidden">
          <Image src="/images/hero.jpg" alt="" fill priority sizes="100vw" className="object-cover object-[70%_center]" />
          <div className="absolute inset-0 bg-gradient-to-r from-ink/95 via-ink/65 to-ink/10" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink via-transparent to-ink/40" />

          <div className="relative mx-auto w-full max-w-7xl px-5 pb-16 pt-28 sm:px-8 sm:pt-32">
            <Reveal>
              <p className="inline-flex items-center gap-2 rounded-full border border-blood/40 bg-blood/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.25em] text-[#ff8ba0]">
                <span className="h-1.5 w-1.5 rounded-full bg-blood" />
                Health Club
              </p>
            </Reveal>
            <Reveal delay={0.08}>
              <h1 className="mt-6 max-w-4xl font-display text-[clamp(3rem,10vw,7.5rem)] font-bold uppercase leading-[0.92] tracking-tight">
                <span className="text-chrome">Forge Your</span>
                <br />
                <span className="text-blood">Strongest</span> <span className="text-chrome">Self</span>
              </h1>
            </Reveal>
            <Reveal delay={0.16}>
              <p className="mt-6 max-w-xl text-lg text-silver/80 sm:text-xl">
                Strength floor, cardio zone, nutrition and coaching — all under one roof.
              </p>
            </Reveal>
            <Reveal delay={0.24}>
              <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:gap-4">
                <a
                  href="#plans"
                  className="group inline-flex h-14 items-center justify-center gap-2 rounded-full bg-blood px-8 font-semibold uppercase tracking-wider text-white shadow-[0_10px_40px_-10px_rgba(200,34,63,0.8)] transition hover:bg-blood-deep"
                >
                  View Plans
                  <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
                </a>
                <a
                  href={waLink(`Hi ${site.name}! I'd like to know more about memberships.`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-14 items-center justify-center gap-2 rounded-full border border-silver/30 px-8 font-semibold uppercase tracking-wider text-white backdrop-blur transition hover:border-white"
                >
                  <WhatsAppIcon className="h-5 w-5" />
                  WhatsApp Us
                </a>
              </div>
            </Reveal>

            <Reveal delay={0.32}>
              <dl className="mt-14 grid max-w-2xl grid-cols-3 gap-4 border-t border-line pt-8 sm:gap-8">
                {[
                  { k: "From", v: `${formatINR(from)}/mo` },
                  { k: "Open", v: "7 Days" },
                  { k: "Training", v: "1-on-1" },
                ].map((s) => (
                  <div key={s.k} className="min-w-0">
                    <dt className="text-xs uppercase tracking-[0.2em] text-mute">{s.k}</dt>
                    <dd className="mt-1 whitespace-nowrap font-display text-[clamp(1.15rem,6.2vw,2.25rem)] font-bold text-white">{s.v}</dd>
                  </div>
                ))}
              </dl>
            </Reveal>
          </div>
        </section>

        {/* MARQUEE */}
        <div className="overflow-hidden border-y border-line bg-blood py-4" aria-hidden="true">
          <div className="animate-marquee flex w-max">
            {[...marquee, ...marquee, ...marquee, ...marquee].map((w, i) => (
              <span key={i} className="flex items-center font-display text-2xl font-bold uppercase tracking-wider text-white sm:text-3xl">
                <span className="px-6">{w}</span>
                <span className="text-ink/60">✦</span>
              </span>
            ))}
          </div>
        </div>

        {/* SERVICES */}
        <section id="services" className="mx-auto max-w-7xl px-5 py-24 sm:px-8 sm:py-32">
          <SectionHead kicker="What We Offer" title="Everything You Need" />
          <div className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {services.map((s, i) => (
              <Reveal key={s.title} delay={i * 0.08}>
                <article className="group relative h-[26rem] overflow-hidden rounded-3xl border border-line bg-coal">
                  <Image
                    src={s.img}
                    alt={s.title}
                    fill
                    sizes="(min-width:1024px) 25vw, (min-width:640px) 50vw, 100vw"
                    className="object-cover transition duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/70 to-ink/5" />
                  <div className="absolute inset-x-0 bottom-0 p-6">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blood text-white">
                      <s.icon size={22} />
                    </span>
                    <h3 className="mt-4 font-display text-2xl font-bold uppercase tracking-wide text-white">{s.title}</h3>
                    <p className="mt-2 text-silver/75">{s.line}</p>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </section>

        {/* PLANS */}
        <section id="plans" className="relative overflow-hidden border-y border-line bg-coal/50 py-24 sm:py-32">
          <div className="pointer-events-none absolute left-1/2 top-0 h-[32rem] w-[32rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-blood/20 blur-[140px]" />
          <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
            <SectionHead kicker="Membership" title="Choose Your Plan" />
            <Reveal delay={0.1} className="mt-12">
              <Pricing />
            </Reveal>
          </div>
        </section>

        {/* WHY US */}
        <section id="why" className="mx-auto max-w-7xl px-5 py-24 sm:px-8 sm:py-32">
          <div className="grid items-center gap-14 lg:grid-cols-2">
            <div className="grid grid-cols-2 gap-4">
              <Reveal className="relative col-span-2 h-64 overflow-hidden rounded-3xl sm:h-80">
                <Image src="/images/deadlift.jpg" alt="Deadlift training" fill sizes="(min-width:1024px) 50vw, 100vw" className="object-cover" />
              </Reveal>
              <Reveal delay={0.08} className="relative h-48 overflow-hidden rounded-3xl sm:h-60">
                <Image src="/images/dumbbells.jpg" alt="Dumbbell training" fill sizes="(min-width:1024px) 25vw, 50vw" className="object-cover" />
              </Reveal>
              <Reveal delay={0.16} className="relative h-48 overflow-hidden rounded-3xl sm:h-60">
                <Image src="/images/cardio.jpg" alt="Cardio zone" fill sizes="(min-width:1024px) 25vw, 50vw" className="object-cover" />
              </Reveal>
            </div>

            <div>
              <Reveal>
                <p className="text-sm font-semibold uppercase tracking-[0.3em] text-blood">Why All Fitness</p>
                <h2 className="mt-3 font-display text-4xl font-bold uppercase leading-[1.05] tracking-wide text-chrome sm:text-5xl lg:text-6xl">
                  Built For Results
                </h2>
              </Reveal>
              <div className="mt-10 grid gap-4 sm:grid-cols-2">
                {reasons.map((r, i) => (
                  <Reveal key={r.title} delay={i * 0.06}>
                    <div className="flex h-full items-center gap-4 rounded-2xl border border-line bg-coal p-5 transition hover:border-blood/60">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blood/15 text-blood">
                        <r.icon size={22} />
                      </span>
                      <span className="font-display text-xl font-semibold uppercase tracking-wide text-white">{r.title}</span>
                    </div>
                  </Reveal>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* CTA BANNER */}
        <section className="px-5 sm:px-8">
          <Reveal className="relative mx-auto max-w-7xl overflow-hidden rounded-[2rem] border border-line">
            <Image src="/images/squat.jpg" alt="" fill sizes="100vw" className="object-cover object-[center_30%] grayscale" />
            <div className="absolute inset-0 bg-gradient-to-r from-blood/95 via-blood-deep/85 to-ink/70" />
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
                <WhatsAppIcon className="h-5 w-5 text-[#25D366]" />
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
                className="flex h-full flex-col rounded-3xl border border-line bg-coal p-7 transition hover:border-blood/60"
              >
                <MapPin className="text-blood" size={28} />
                <h3 className="mt-5 font-display text-xl font-semibold uppercase tracking-wide text-white">Address</h3>
                <p className="mt-2 text-silver/75">
                  {site.address.map((l) => (
                    <span key={l} className="block">{l}</span>
                  ))}
                </p>
              </a>
            </Reveal>
            <Reveal delay={0.08}>
              <div className="flex h-full flex-col rounded-3xl border border-line bg-coal p-7">
                <Clock className="text-blood" size={28} />
                <h3 className="mt-5 font-display text-xl font-semibold uppercase tracking-wide text-white">Timings</h3>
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
              <div className="flex h-full flex-col rounded-3xl border border-line bg-coal p-7">
                <Phone className="text-blood" size={28} />
                <h3 className="mt-5 font-display text-xl font-semibold uppercase tracking-wide text-white">Contact</h3>
                <a href={`tel:+${site.whatsapp}`} className="mt-1 flex min-h-10 items-center text-white hover:text-blood">{site.phoneDisplay}</a>
                <a href={`mailto:${site.email}`} className="flex min-h-10 items-center break-all text-silver/75 hover:text-white">{site.email}</a>
              </div>
            </Reveal>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-coal/60">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-6 px-5 pb-28 pt-14 text-center sm:px-8 sm:pb-14">
          <Image src="/emblem.png" alt="" width={922} height={559} className="h-16 w-auto" />
          <Image src="/logo-wordmark.png" alt={site.name} width={1019} height={247} className="h-14 w-auto max-w-full sm:h-16" />
          <p className="text-sm text-mute">© {site.name}</p>
        </div>
      </footer>

      <a
        href={waLink(`Hi ${site.name}! I'd like to know more about memberships.`)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat on WhatsApp"
        className="fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_10px_30px_-5px_rgba(37,211,102,0.6)] transition hover:scale-105"
        style={{ marginBottom: "env(safe-area-inset-bottom)" }}
      >
        <WhatsAppIcon className="h-7 w-7" />
      </a>
    </>
  );
}
