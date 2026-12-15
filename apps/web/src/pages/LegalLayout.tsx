import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  CheckCircle2,
  FileText,
  Lock,
  Mail,
  MapPin,
  Phone,
  Printer,
  ShieldCheck,
  UserCheck,
} from 'lucide-react'
import { useCatalog } from '@clubs/api/src/catalog'
import { Brand } from '@modules/components/Brand'
import './club.css'

export interface ClubLegalHighlight {
  icon: 'ban' | 'shield' | 'lock' | 'control'
  title: string
  detail: string
}

export interface ClubLegalSection {
  id: string
  number: string
  title: string
  summary: string
  bullets: string[]
  callout?: string
}

interface LegalLayoutProps {
  activeDoc: 'data-protection' | 'terms'
  eyebrow: string
  title: string
  subtitle: string
  effectiveDate: string
  highlights: ClubLegalHighlight[]
  comparison?: {
    collectedTitle: string
    collectedItems: string[]
    neverTitle: string
    neverItems: string[]
  }
  sections: ClubLegalSection[]
}

const currentYear = new Date().getFullYear()

function HighlightIcon({ icon }: { icon: ClubLegalHighlight['icon'] }) {
  switch (icon) {
    case 'ban':
      return <Ban size={18} />
    case 'shield':
      return <ShieldCheck size={18} />
    case 'lock':
      return <Lock size={18} />
    case 'control':
      return <UserCheck size={18} />
  }
}

export function LegalLayout({
  activeDoc,
  eyebrow,
  title,
  subtitle,
  effectiveDate,
  highlights,
  comparison,
  sections,
}: LegalLayoutProps) {
  const { site, design } = useCatalog()
  const hasContactDetails = Boolean(site.email || site.phoneDisplay || site.address.length)

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [activeDoc])

  return (
    <div className={'club club-legal ' + design.layout}>
      <header className="club-header">
        <div className="club-wrap club-legal-bar">
          <Link to="/">
            <Brand design={design} />
          </Link>

          <nav aria-label="Legal documents" className="club-legal-tabs">
            <Link
              to="/data-protection"
              aria-current={activeDoc === 'data-protection' ? 'page' : undefined}
              className={activeDoc === 'data-protection' ? 'active' : undefined}
            >
              <ShieldCheck size={15} />
              <span>Data Protection</span>
            </Link>
            <Link
              to="/terms"
              aria-current={activeDoc === 'terms' ? 'page' : undefined}
              className={activeDoc === 'terms' ? 'active' : undefined}
            >
              <FileText size={15} />
              <span>Terms &amp; Conditions</span>
            </Link>
          </nav>

          <div className="club-legal-actions">
            <button type="button" className="staff-link club-legal-print" onClick={() => window.print()}>
              <Printer size={15} />
              <span>Print</span>
            </button>
            <Link className="staff-link" to="/">
              <ArrowLeft size={15} />
              <span>Back to club</span>
            </Link>
          </div>
        </div>
      </header>

      <section className="club-legal-hero">
        <div className="club-wrap">
          <div className="club-legal-badges">
            <span className="club-legal-pill accent">
              <ShieldCheck size={14} />
              {eyebrow}
            </span>
            <span className="club-legal-pill safe">
              <CheckCircle2 size={14} />
              Zero Sensitive Data Collected
            </span>
            <span className="club-legal-date">Last updated: {effectiveDate}</span>
          </div>

          <h1 className="club-legal-title">{title}</h1>
          <p className="club-legal-subtitle">{subtitle}</p>

          <div className="club-legal-highlights">
            {highlights.map((item) => (
              <div key={item.title} className="club-legal-highlight-card">
                <span className="club-legal-icon">
                  <HighlightIcon icon={item.icon} />
                </span>
                <h2>{item.title}</h2>
                <p>{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <main className="club-wrap club-legal-main">
        {comparison && (
          <div className="club-legal-compare">
            <div className="club-legal-compare-card safe">
              <div className="club-legal-compare-head">
                <CheckCircle2 size={18} />
                <h2>{comparison.collectedTitle}</h2>
              </div>
              <ul>
                {comparison.collectedItems.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="club-legal-compare-card never">
              <div className="club-legal-compare-head">
                <Ban size={18} />
                <h2>{comparison.neverTitle}</h2>
              </div>
              <ul>
                {comparison.neverItems.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        <div className="club-legal-grid">
          <aside className="club-legal-toc">
            <div className="club-legal-toc-card">
              <p>On this page</p>
              <nav aria-label="Section index">
                {sections.map((sec) => (
                  <a key={sec.id} href={'#' + sec.id}>
                    <span>{sec.number}</span>
                    <strong>{sec.title}</strong>
                  </a>
                ))}
              </nav>
            </div>
          </aside>

          <div className="club-legal-sections">
            {sections.map((sec) => (
              <article key={sec.id} id={sec.id} className="club-legal-card">
                <div className="club-legal-card-head">
                  <span className="club-legal-num">{sec.number}</span>
                  <h2>{sec.title}</h2>
                </div>
                <p className="club-legal-summary">{sec.summary}</p>
                <ul className="club-legal-list">
                  {sec.bullets.map((bullet) => (
                    <li key={bullet}>
                      <CheckCircle2 size={16} />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
                {sec.callout && <div className="club-legal-callout">{sec.callout}</div>}
              </article>
            ))}

            <section className="club-legal-contact">
              <div>
                <small>Privacy &amp; Member Desk</small>
                <h2>Questions, corrections, or data removal requests?</h2>
                <p>
                  {hasContactDetails
                    ? `Reach out to ${site.name} directly and our club team will help right away.`
                    : `Speak directly with the ${site.name} front desk team at the club for any privacy, membership, or record update request.`}
                </p>
                {hasContactDetails && (
                  <div className="club-legal-contact-meta">
                    {site.email && (
                      <a href={'mailto:' + site.email}>
                        <Mail size={15} />
                        <span>{site.email}</span>
                      </a>
                    )}
                    {site.phoneDisplay && (
                      <span>
                        <Phone size={15} />
                        <span>{site.phoneDisplay}</span>
                      </span>
                    )}
                    {site.address.length > 0 && (
                      <span>
                        <MapPin size={15} />
                        <span>{site.address.join(', ')}</span>
                      </span>
                    )}
                  </div>
                )}
              </div>

              <Link
                className="club-button"
                to={activeDoc === 'data-protection' ? '/terms' : '/data-protection'}
              >
                {activeDoc === 'data-protection'
                  ? 'Read Terms & Conditions'
                  : 'Read Data Protection Policy'}
                <ArrowRight size={18} />
              </Link>
            </section>
          </div>
        </div>
      </main>

      <footer className="club-footer">
        <div className="club-wrap">
          <div>
            <Link to="/">
              <Brand design={design} />
            </Link>
          </div>
          <nav aria-label="Footer">
            <Link to="/">Home</Link>
            <Link to="/data-protection">Data Protection Policy</Link>
            <Link to="/terms">Terms &amp; Conditions</Link>
            <Link to="/admin">Staff access</Link>
          </nav>
          <div>
            <span>
              © {currentYear} {site.name}
            </span>
            <span>No sensitive personal data collected</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
