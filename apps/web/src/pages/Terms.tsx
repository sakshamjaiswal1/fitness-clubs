import { useCatalog } from '@clubs/api/src/catalog'
import {
  LegalLayout,
  type ClubLegalHighlight,
  type ClubLegalSection,
} from './LegalLayout'

const EFFECTIVE_DATE = 'December 15, 2026'

export default function Terms() {
  const { site } = useCatalog()

  const highlights: ClubLegalHighlight[] = [
    {
      icon: 'shield',
      title: 'Transparent Plans',
      detail:
        'Clear membership pricing and duration terms with zero hidden auto-debits or surprise charges.',
    },
    {
      icon: 'ban',
      title: 'No Sensitive KYC Required',
      detail:
        'Joining or browsing never requires handing over sensitive government documents, biometrics, or bank credentials.',
    },
    {
      icon: 'lock',
      title: 'Respectful Club Space',
      detail:
        'Simple gym floor etiquette and equipment safety standards so every member trains comfortably.',
    },
    {
      icon: 'control',
      title: 'Direct Human Support',
      detail:
        'Any question about plans, renewals, or receipts is handled directly by the club team.',
    },
  ]

  const sections: ClubLegalSection[] = [
    {
      id: 'acceptance',
      number: '01',
      title: 'Scope & Acceptance of Terms',
      summary: `By browsing the ${site.name} website, enrolling in a membership at the club, or signing into the staff portal, you agree to these Terms & Conditions and our Data Protection Policy.`,
      bullets: [
        'These terms cover both public website use and in-club membership administration.',
        'Published plans, timings, and services are maintained by club management and may be updated seasonally.',
      ],
    },
    {
      id: 'memberships',
      number: '02',
      title: 'Memberships, Fees & Receipts',
      summary:
        'Membership plans are straightforward, fixed-duration passes with clear pricing shown upfront.',
      bullets: [
        'Membership fees apply to the selected duration (such as 1, 3, or 6 months) and do not automatically charge a stored bank card.',
        'A digital or printable receipt is issued for every recorded membership payment.',
        'Personal training, supplements, or add-on coaching sessions (where offered) are arranged transparently at the club desk.',
      ],
    },
    {
      id: 'facility-safety',
      number: '03',
      title: 'Facility Etiquette & Training Safety',
      summary:
        'Every member helps keep the training floor safe, welcoming, and well-maintained.',
      bullets: [
        'Use strength and cardio equipment responsibly, re-rack weights after use, and ask a trainer if you need guidance on form.',
        'Exercise within your personal fitness comfort level and consult a qualified physician before starting intense physical training if you have any pre-existing health concern.',
        'Respect fellow members, trainers, and club staff at all times.',
      ],
      callout:
        'Safety Note: While we encourage safe, mindful training, we never ask you to store confidential clinical or medical files inside our website or membership database.',
    },
    {
      id: 'staff-portal',
      number: '04',
      title: 'Staff Admin Access & Data Hygiene',
      summary: `The ${site.name} admin console is strictly for authorized club owners and staff.`,
      bullets: [
        'Staff accounts must not be shared and must be revoked promptly when a team member leaves.',
        'Staff must record only basic operational membership fields (name, phone, plan, check-ins, and fee receipts) — never sensitive ID numbers, card secrets, or medical notes.',
        'Unauthorized attempts to access, scrape, or disrupt the website or staff console are prohibited.',
      ],
    },
    {
      id: 'liability-updates',
      number: '05',
      title: 'Availability, Liability & Updates',
      summary:
        'We aim to keep website details accurate and club services reliable while maintaining reasonable legal boundaries.',
      bullets: [
        'The website is provided on an "as-available" basis; published hours or plans may be adjusted for holidays or facility maintenance.',
        'Personal belongings brought into the club remain the responsibility of the member.',
        'When these terms are updated, the effective date at the top of this page is refreshed immediately.',
      ],
    },
  ]

  return (
    <LegalLayout
      activeDoc="terms"
      eyebrow="Terms & Conditions"
      title={`${site.name} Terms & Club Guidelines`}
      subtitle={`Clear, fair terms for visiting our website, training at ${site.name}, and managing memberships — built around transparency and strict respect for your personal privacy.`}
      effectiveDate={EFFECTIVE_DATE}
      highlights={highlights}
      sections={sections}
    />
  )
}
