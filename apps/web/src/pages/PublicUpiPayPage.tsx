import client from '#client'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  MessageCircle,
  PhoneCall,
  QrCode,
  ShieldCheck,
  Smartphone,
} from 'lucide-react'
import { useCatalog } from '@clubs/api/src/catalog'
import {
  buildGpayDeepLink,
  buildPaytmDeepLink,
  buildPhonePeDeepLink,
  buildUpiDeepLink,
  isValidUpiId,
} from '@config/upi'
import { QrCodeSvg } from '@/components/QrCodeSvg'
import { fmtDate, inrExact, isValidIsoDate } from '@/lib/format'
import { normalizePhone, whatsappHref } from '@/lib/messaging'
import { downloadBlob, generateUpiQrPosterPng } from '@/lib/pdfService'

export default function PublicUpiPayPage() {
  const [searchParams] = useSearchParams()
  const catalog = useCatalog()
  const [copied, setCopied] = useState(false)
  const [downloading, setDownloading] = useState(false)

  // Security (fail-closed): NEVER accept payee UPI (`pa`/`vpa`) or payee name (`pn`) from URL params.
  // Only render UPI payment actions once gym.catalog confirms this club's official saved UPI ID.
  const officialUpi = catalog.loaded && isValidUpiId(catalog.upiId) ? catalog.upiId.trim() : ''
  const upiId = officialUpi
  const verifiedClubUpi = Boolean(officialUpi)

  const clubName = catalog.site.name || client.name
  const payeeName = clubName
  const rawAmount = Number(searchParams.get('am') || searchParams.get('amount') || '0')
  const roundedAmount = Number.isFinite(rawAmount) ? Math.round(rawAmount * 100) / 100 : 0
  const amount = roundedAmount >= 0.01 && roundedAmount <= 1_000_000 ? roundedAmount : 0
  const refCode = (searchParams.get('ref') || searchParams.get('inv') || '').trim().slice(0, 35)
  const memberName = (searchParams.get('member') || searchParams.get('st') || '').trim().slice(0, 60)
  const memberIdCode = (searchParams.get('code') || '').trim().slice(0, 20)
  const planName = (searchParams.get('plan') || searchParams.get('head') || 'Gym Membership Fee').trim().slice(0, 60)
  const rawDueDate = (searchParams.get('due') || '').trim().slice(0, 20)
  const dueDate = isValidIsoDate(rawDueDate) ? rawDueDate : ''

  const upiInput = useMemo(
    () => ({
      upiId,
      payeeName,
      amount: amount > 0 ? amount : undefined,
      note: [refCode, memberName, planName].filter(Boolean).join(' ').slice(0, 80),
      transactionRef: refCode || memberIdCode || undefined,
      currency: 'INR',
    }),
    [amount, memberIdCode, memberName, payeeName, planName, refCode, upiId],
  )

  const universalUpiLink = useMemo(() => (upiId ? buildUpiDeepLink(upiInput) : ''), [upiId, upiInput])
  const gpayLink = useMemo(() => (upiId ? buildGpayDeepLink(upiInput) : ''), [upiId, upiInput])
  const phonePeLink = useMemo(() => (upiId ? buildPhonePeDeepLink(upiInput) : ''), [upiId, upiInput])
  const paytmLink = useMemo(() => (upiId ? buildPaytmDeepLink(upiInput) : ''), [upiId, upiInput])

  const clubPhoneDigits = normalizePhone(catalog.site.whatsapp || catalog.site.phoneDisplay)
  const clubPhoneDisplay = catalog.site.phoneDisplay || (clubPhoneDigits ? `+${clubPhoneDigits}` : '')
  const clubAddress = catalog.site.address.join(', ')

  const confirmWaHref = whatsappHref(
    clubPhoneDigits,
    [
      `Hello *${clubName}*,`,
      `I have paid my gym fee via UPI (${upiId}):`,
      memberName ? `• Member: *${memberName}*${memberIdCode ? ` (${memberIdCode})` : ''}` : '',
      planName ? `• Plan: ${planName}` : '',
      refCode ? `• Ref: ${refCode}` : '',
      amount > 0 ? `• Amount: *${inrExact(amount)}*` : '',
      `Sharing my payment screenshot / UTR below.`,
    ]
      .filter(Boolean)
      .join('\n'),
  )

  const handleCopyUpi = async () => {
    if (!upiId) return
    try {
      await navigator.clipboard.writeText(upiId)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      /* ignore clipboard restrictions */
    }
  }

  const handleDownloadQr = async () => {
    if (!upiId) return
    setDownloading(true)
    try {
      const { blob, filename } = await generateUpiQrPosterPng({
        gymName: clubName,
        gymPhone: clubPhoneDisplay,
        upiId,
        amount: amount > 0 ? amount : undefined,
        memberName: memberName || undefined,
        planName,
        refCode: refCode || undefined,
      })
      downloadBlob(blob, filename)
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="min-h-screen bg-ink px-4 py-6 text-white sm:py-10">
      <div className="mx-auto flex w-full max-w-md flex-col gap-4">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-mute transition-colors hover:text-white"
          >
            <ArrowLeft className="size-3.5" />
            {client.shortName}
          </Link>
          {verifiedClubUpi && (
            <span className="inline-flex items-center gap-1 rounded-full border border-lime/30 bg-lime/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-lime uppercase">
              <ShieldCheck className="size-3" />
              Verified Official UPI
            </span>
          )}
        </div>

        <article className="panel overflow-hidden border-line shadow-[0_28px_80px_-24px_color-mix(in_srgb,var(--color-black)_85%,transparent)]">
          {/* Branded Club Header */}
          <header className="relative overflow-hidden bg-gradient-to-br from-primary-deep via-primary to-accent-start px-5 py-5 text-white">
            <div className="knurl pointer-events-none absolute inset-0 opacity-35" />
            <div className="relative flex items-center gap-3.5">
              <div className="grid size-13 shrink-0 place-items-center rounded-2xl bg-white p-1.5 shadow-md">
                <img src={`/${client.logo}`} alt={clubName} className="size-10 object-contain" />
              </div>
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider uppercase">
                  <ShieldCheck className="size-3" />
                  Official Fee Desk
                </div>
                <h1 className="mt-1 truncate font-display text-xl leading-tight font-bold tracking-wide uppercase">
                  {clubName}
                </h1>
                {clubAddress && <p className="truncate text-xs text-white/85">{clubAddress}</p>}
              </div>
            </div>
          </header>

          {catalog.loading ? (
            <div className="flex flex-col items-center justify-center gap-3 p-8 text-center" role="status">
              <Loader2 className="size-7 animate-spin text-primary" />
              <div className="space-y-1">
                <h2 className="font-display text-lg font-semibold uppercase">Verifying Official Club UPI…</h2>
                <p className="text-xs text-mute">Loading verified payment details for {clubName}.</p>
              </div>
            </div>
          ) : !upiId ? (
            <div className="space-y-4 p-6 text-center">
              <div className="mx-auto grid size-14 place-items-center rounded-2xl border border-line bg-steel text-amber">
                <QrCode className="size-7" />
              </div>
              <div className="space-y-1">
                <h2 className="font-display text-xl font-semibold uppercase">
                  {catalog.error ? 'Could Not Verify Official UPI' : 'UPI Desk Not Configured Yet'}
                </h2>
                <p className="text-xs leading-relaxed text-mute">
                  {catalog.error
                    ? 'We could not load the verified club UPI ID right now. Refresh to retry or pay directly at reception.'
                    : 'Ask the club front desk to save their official UPI ID in Settings, or pay directly at reception.'}
                </p>
              </div>
              {clubPhoneDigits && (
                <a
                  href={`tel:+${clubPhoneDigits}`}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-line bg-steel text-sm font-medium text-white hover:bg-iron"
                >
                  <PhoneCall className="size-4" />
                  Call {clubPhoneDisplay}
                </a>
              )}
            </div>
          ) : (
            <div className="space-y-5 p-5 sm:p-6">
              {/* Amount & Member Summary */}
              <div className="rounded-2xl border border-line-soft bg-ink/75 p-4 text-center">
                <p className="label-caps text-accent-soft">{planName}</p>
                {amount > 0 ? (
                  <p className="num mt-1 font-display text-[42px] leading-none font-bold tracking-tight text-white">
                    {inrExact(amount)}
                  </p>
                ) : (
                  <p className="mt-1 font-display text-2xl font-bold text-white uppercase">Enter Amount in UPI App</p>
                )}
                <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-mute">
                  {memberName && (
                    <span>
                      Member: <strong className="text-silver">{memberName}</strong>
                    </span>
                  )}
                  {memberIdCode && (
                    <span>
                      ID: <strong className="font-mono text-silver">{memberIdCode}</strong>
                    </span>
                  )}
                  {refCode && (
                    <span>
                      Ref: <strong className="font-mono text-silver">{refCode}</strong>
                    </span>
                  )}
                  {dueDate && (
                    <span>
                      Due: <strong className="text-amber">{fmtDate(dueDate, 'd MMM yyyy')}</strong>
                    </span>
                  )}
                </div>
              </div>

              {/* 1-Tap Mobile UPI Launch Buttons */}
              <div className="space-y-2.5">
                <a
                  href={universalUpiLink}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-accent-start to-primary-deep px-4 text-sm font-bold text-white shadow-[0_10px_28px_-8px_color-mix(in_srgb,var(--color-primary)_75%,transparent)] transition-[filter] hover:brightness-110"
                >
                  <Smartphone className="size-4" />
                  Pay {amount > 0 ? inrExact(amount) : 'Now'} via Any UPI App
                  <ExternalLink className="size-4 opacity-80" />
                </a>

                <div className="grid grid-cols-3 gap-2">
                  {[
                    { name: 'Google Pay', sub: 'GPay', href: gpayLink },
                    { name: 'PhonePe', sub: 'UPI', href: phonePeLink },
                    { name: 'Paytm', sub: 'UPI', href: paytmLink },
                  ].map((app) => (
                    <a
                      key={app.name}
                      href={app.href}
                      className="flex flex-col items-center justify-center rounded-xl border border-line bg-steel/60 px-2 py-2.5 text-center transition-colors hover:border-primary/60 hover:bg-iron"
                    >
                      <span className="text-xs font-semibold text-white">{app.name}</span>
                      <span className="font-mono text-[10px] text-mute">{app.sub}</span>
                    </a>
                  ))}
                </div>
              </div>

              {/* High-Contrast Scannable UPI QR + Copy UPI + Download Poster */}
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-primary/45 bg-ink/60 p-4 text-center">
                <div className="rounded-2xl bg-white p-2.5 shadow-lg">
                  <QrCodeSvg
                    payload={universalUpiLink}
                    label={`UPI QR code for ${upiId}`}
                    className="size-48 sm:size-52"
                  />
                </div>
                <div className="space-y-2">
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                    <QrCode className="size-3.5 text-ember" />
                    Scan from GPay, PhonePe, Paytm or BHIM
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <span className="rounded-lg border border-line bg-coal px-2.5 py-1 font-mono text-xs font-semibold text-ember">
                      {upiId}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyUpi()}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line bg-steel/70 px-2.5 py-1 text-xs font-medium text-silver transition-colors hover:border-hover-line hover:text-white"
                    >
                      {copied ? <Check className="size-3.5 text-lime" /> : <Copy className="size-3.5" />}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      disabled={downloading}
                      onClick={() => void handleDownloadQr()}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line bg-steel/70 px-2.5 py-1 text-xs font-medium text-silver transition-colors hover:border-hover-line hover:text-white disabled:opacity-50"
                    >
                      <Download className="size-3.5" />
                      Save QR
                    </button>
                  </div>
                </div>
              </div>

              {/* Share Screenshot / Call Back to Club */}
              <div className="space-y-2 border-t border-line-soft pt-4">
                {confirmWaHref && (
                  <a
                    href={confirmWaHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-lime/35 bg-lime/12 px-4 text-xs font-bold text-lime transition-colors hover:bg-lime/20"
                  >
                    <MessageCircle className="size-4" />
                    I&apos;ve Paid — Share Screenshot on WhatsApp
                  </a>
                )}

                {clubPhoneDigits && (
                  <a
                    href={`tel:+${clubPhoneDigits}`}
                    className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-line bg-steel/50 px-4 text-xs font-medium text-silver transition-colors hover:bg-iron hover:text-white"
                  >
                    <PhoneCall className="size-3.5" />
                    Need help? Call {clubPhoneDisplay}
                  </a>
                )}

                <p className="flex items-center justify-center gap-1.5 pt-1 text-[11px] text-dim">
                  <CheckCircle2 className="size-3.5 text-lime" />
                  Zero gateway fee · Direct bank-to-bank UPI transfer
                </p>
              </div>
            </div>
          )}
        </article>
      </div>
    </div>
  )
}
