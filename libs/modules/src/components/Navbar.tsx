
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { site as defaults } from "@config/site";

const links = [
  { href: "#services", label: "Services" },
  { href: "#plans", label: "Plans" },
  { href: "#why", label: "Why Us" },
  { href: "#visit", label: "Visit" },
];

export default function Navbar({site=defaults}) {
  const waLink=(msg:string)=>`https://wa.me/${site.whatsapp}?text=${encodeURIComponent(msg)}`
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${
        scrolled || open ? "border-b border-line/70 bg-ink/90 backdrop-blur-md" : "bg-transparent"
      }`}
    >
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:h-20 sm:px-8">
        <a href="#top" className="flex min-h-11 min-w-0 items-center gap-3" aria-label={site.name}>
          <img src={"/" + site.logo} alt="" width={922} height={559} fetchPriority="high" className="h-8 w-auto sm:h-10" />
          <span className="truncate font-display text-lg font-bold uppercase tracking-wide text-chrome sm:text-xl">
            {site.shortName}
          </span>
        </a>

        <ul className="hidden items-center gap-8 md:flex">
          {links.filter(l => site.whatsapp || l.href !== "#visit").map((l) => (
            <li key={l.href}>
              <a
                href={l.href}
                className="inline-flex h-11 items-center text-sm font-medium uppercase tracking-widest text-silver/80 transition-colors hover:text-white"
              >
                {l.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="flex shrink-0 items-center gap-2">
          <a
            href="#plans"
            className="hidden h-11 items-center rounded-full bg-primary px-6 text-sm font-semibold uppercase tracking-wider text-white transition hover:bg-primary-deep sm:inline-flex"
          >
            {site.whatsapp ? "Join Now" : "Membership"}
          </a>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-line text-silver md:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </nav>

      {open && (
        <div className="border-t border-line/70 px-5 pb-6 md:hidden">
          <ul className="flex flex-col">
            {links.filter(l => site.whatsapp || l.href !== "#visit").map((l) => (
              <li key={l.href}>
                <a
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className="flex h-12 items-center font-display text-lg uppercase tracking-wider text-silver"
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
          {site.whatsapp && <a
            href={waLink(`Hi ${site.name}! I'd like to know more about memberships.`)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 flex h-12 items-center justify-center rounded-full bg-primary font-semibold uppercase tracking-wider text-white"
          >
            Chat on WhatsApp
          </a>}
        </div>
      )}
    </header>
  );
}
