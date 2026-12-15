import { useCatalog } from '@clubs/api/src/catalog'
import {
  LegalLayout,
  type ClubLegalHighlight,
  type ClubLegalSection,
} from './LegalLayout'

const EFFECTIVE_DATE = 'December 15, 2026'

export default function DataProtection() {
  const { site } = useCatalog()

  const highlights: ClubLegalHighlight[] = [
    {
      icon: 'ban',
      title: 'Zero Sensitive Data',
      detail:
        'We never collect Aadhaar, PAN, biometrics, clinical medical files, or saved card/bank credentials.',
    },
    {
      icon: 'shield',
      title: 'Zero Visitor Tracking',
      detail:
        'Browse plans, training floor photos, and club hours freely — no third-party ad cookies or trackers.',
    },
    {
      icon: 'lock',
      title: 'Protected Club Records',
      detail:
        'Member check-ins and receipts are encrypted in transit and isolated strictly to authorized club staff.',
    },
    {
      icon: 'control',
      title: 'Member-First Control',
      detail:
        'Members can inspect, update, or request removal of their contact details at the front desk anytime.',
    },
  ]

  const comparison = {
    collectedTitle: 'Minimal Club Details We Use',
    collectedItems: [
      'Public website visitors: zero personal data collected and zero advertising cookies.',
      'Enrolled members (entered at the club desk): basic name, phone number for membership renewal or receipt sharing, selected plan, start/expiry dates, check-in attendance, and fee receipt history.',
      'Voluntary WhatsApp messages you choose to initiate when inquiring about plans or personal training.',
      'Authorized club staff sign-in credentials (email and securely hashed password) for admin management.',
    ],
    neverTitle: 'Sensitive Data We Never Collect',
    neverItems: [
      'No government identity numbers or scans (Aadhaar, PAN, passport, or voter ID).',
      'No biometric data (fingerprints, palm scans, or facial recognition templates).',
      'No saved credit/debit card numbers, CVV codes, UPI PINs, or banking passwords.',
      'No sensitive medical, clinical, diagnostic, or genetic health files.',
      'No third-party ad pixels, cross-site tracking cookies, or selling of member phone numbers.',
    ],
  }

  const sections: ClubLegalSection[] = [
    {
      id: 'privacy-first',
      number: '01',
      title: 'Simple, Safe & Privacy-First',
      summary: `${site.name} respects your privacy both online and on the gym floor. We strictly follow data minimization so members and visitors feel completely safe using our website and club services.`,
      bullets: [
        'Exploring our public website requires zero sign-up, zero forms, and zero personal tracking.',
        'For active club members, we record only the basic administrative details needed to manage your membership pass, attendance check-in, and payment receipts.',
        'We never sell, rent, or trade member phone numbers or inquiry details to marketers or third parties.',
      ],
      callout:
        'Plain-English Promise: We do not collect sensitive personal documents, biometric scans, medical records, or payment card secrets — just the basic details needed for your gym membership.',
    },
    {
      id: 'how-used',
      number: '02',
      title: 'How Member Information Is Used',
      summary: `Any basic contact or membership record held by ${site.name} is used solely to run the club smoothly for you.`,
      bullets: [
        'Verifying active membership status and recording routine gym check-ins at reception.',
        'Issuing transparent membership receipts and reminding you ahead of plan renewals.',
        'Responding to membership or personal training inquiries you initiate via phone, email, or WhatsApp.',
        'Allowing authorized club owners and trainers to manage branch operations securely.',
      ],
    },
    {
      id: 'security',
      number: '03',
      title: 'Security, Isolation & Encryption',
      summary: `Club administrative records on ${site.name} are protected by modern encryption and strict tenant access controls.`,
      bullets: [
        'All connections between browsers and servers are encrypted in transit over HTTPS/TLS.',
        'Database Row-Level Security (RLS) isolates each club organization and branch so only authorized staff can view member rosters.',
        'Staff passwords are securely hashed and never stored in readable plain text.',
      ],
    },
    {
      id: 'cookies',
      number: '04',
      title: 'Cookies & Browser Storage',
      summary:
        'Our public club site runs cleanly without ad trackers or behavioral profiling cookies.',
      bullets: [
        'Public visitors are not tracked across websites and no advertising cookies are placed on your device.',
        'Authorized staff signing into the admin console use strictly functional session storage solely to stay logged in.',
      ],
    },
    {
      id: 'rights',
      number: '05',
      title: 'Retention & Your Privacy Rights',
      summary:
        'In line with India’s Digital Personal Data Protection (DPDP) Act and modern privacy principles, you remain in control of your information.',
      bullets: [
        'Access & Transparency: Ask at reception or via our contact details below to see the basic membership records kept for your account.',
        'Correction: Request immediate updates if your phone number or name changes.',
        'Deletion: Once a membership concludes and statutory accounting records are no longer required, you may request removal of your contact details.',
      ],
    },
  ]

  return (
    <LegalLayout
      activeDoc="data-protection"
      eyebrow="Data Protection & Privacy Policy"
      title={`How ${site.name} Protects Your Privacy`}
      subtitle={`Your trust matters as much as your training. ${site.name} collects zero sensitive personal data — no government IDs, no biometrics, no clinical files, no saved card details, and zero ad tracking.`}
      effectiveDate={EFFECTIVE_DATE}
      highlights={highlights}
      comparison={comparison}
      sections={sections}
    />
  )
}
