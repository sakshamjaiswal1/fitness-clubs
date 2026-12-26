import client from '#client'
import { useMemo, useState } from 'react'
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Link2,
  MessageCircle,
  MessageSquareText,
  PhoneCall,
  QrCode,
  Save,
  Share2,
  Smartphone,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@clubs/auth/src/context'
import { buildPublicUpiPayUrl, buildUpiDeepLink, isValidUpiId } from '@config/upi'
import { Button, Dialog, Field, Input } from '@/components/ui'
import { LangPicker } from '@/components/MessageButtons'
import { QrCodeSvg } from '@/components/QrCodeSvg'
import { useSaveSettings, useSettings } from '@/lib/queries'
import { fmtDate, inr, memberCode as fmtMemberCode, parseRupeeInt, sanitizeRupeeInput } from '@/lib/format'
import {
  feeReminderText,
  getSavedMessageLang,
  normalizePhone,
  smsHref,
  whatsappHref,
} from '@/lib/messaging'
import {
  downloadBlob,
  generateFeeChallanPdf,
  generateUpiQrPosterPng,
  openPdfInNewTab,
  reservePdfPreviewTab,
  shareOrDownloadFile,
} from '@/lib/pdfService'
import type { FeeStatus, MessageLang } from '@/lib/types'

export interface FeeUpiTarget {
  mode: 'due' | 'quick'
  memberName: string
  memberNo?: number
  memberPhone?: string
  planName: string
  months?: number
  startDate?: string
  endDate?: string
  dueDate?: string
  monthlyPrice?: number
  baseAmount?: number
  discount?: number
  admissionFee?: number
  total: number
  paid: number
  balance: number
  feeStatus?: FeeStatus
  refCode: string
  note?: string | null
}

function FeeUpiModalContent({
  target,
  onClose,
}: {
  target: FeeUpiTarget
  onClose: () => void
}) {
  const { owner } = useAuth()
  const { data: settings } = useSettings()
  const saveSettings = useSaveSettings()

  const defaultUpi = (settings?.upi_id ?? '').trim()
  const [upiDraft, setUpiDraft] = useState<string | null>(null)
  const [phoneInput, setPhoneInput] = useState(target.memberPhone ?? '')
  const [customName, setCustomName] = useState(target.memberName)
  const [customPlan, setCustomPlan] = useState(target.planName)
  const [customAmount, setCustomAmount] = useState(target.balance > 0 ? String(target.balance) : '')
  const [lang, setLang] = useState<MessageLang>(() => getSavedMessageLang())
  const [copiedKey, setCopiedKey] = useState<'upi' | 'link' | 'msg' | null>(null)
  const [busyAction, setBusyAction] = useState<'view' | 'pdf' | 'share' | 'qr' | null>(null)

  const clubName = settings?.gym_name?.trim() || client.name
  const upiInput = owner ? (upiDraft ?? defaultUpi) : defaultUpi
  const effectiveUpi = owner ? upiInput.trim() : defaultUpi
  const upiValid = isValidUpiId(effectiveUpi)
  const defaultUpiValid = isValidUpiId(defaultUpi)
  const isQuick = target.mode === 'quick'

  const effectiveName = isQuick ? customName.trim() || 'Member' : target.memberName
  const effectivePlan = isQuick ? customPlan.trim() || 'Membership Fee' : target.planName
  const effectiveBalance = isQuick
    ? parseRupeeInt(customAmount)
    : target.balance
  const effectiveTotal = isQuick ? effectiveBalance : target.total
  const effectivePaid = isQuick ? 0 : target.paid
  const code = target.memberNo ? fmtMemberCode(target.memberNo) : undefined

  const upiDeepLink = useMemo(() => {
    if (!upiValid) return ''
    return buildUpiDeepLink({
      upiId: effectiveUpi,
      payeeName: clubName,
      amount: effectiveBalance > 0 ? effectiveBalance : undefined,
      note: `${target.refCode} ${effectiveName}`.trim(),
      transactionRef: target.refCode,
      currency: 'INR',
    })
  }, [clubName, effectiveBalance, effectiveName, effectiveUpi, target.refCode, upiValid])

  const payPageUrl = useMemo(() => {
    if (!defaultUpiValid) return ''
    return buildPublicUpiPayUrl({
      amount: effectiveBalance > 0 ? effectiveBalance : undefined,
      refCode: target.refCode,
      memberName: effectiveName,
      memberCode: code,
      planName: effectivePlan,
      dueDate: target.dueDate,
    })
  }, [code, defaultUpiValid, effectiveBalance, effectiveName, effectivePlan, target.dueDate, target.refCode])

  const messageText = useMemo(
    () =>
      feeReminderText({
        memberName: effectiveName,
        memberCode: code,
        refCode: target.refCode,
        planName: effectivePlan,
        months: target.months,
        balance: effectiveBalance,
        dueDate: target.dueDate,
        feeStatus: target.feeStatus,
        gymName: clubName,
        upiId: upiValid ? effectiveUpi : undefined,
        lang,
      }),
    [clubName, code, effectiveBalance, effectiveName, effectivePlan, effectiveUpi, lang, target.dueDate, target.feeStatus, target.months, target.refCode, upiValid],
  )

  const normalizedDigits = normalizePhone(phoneInput)
  const waHref = whatsappHref(phoneInput, messageText)
  const smsLink = smsHref(phoneInput, messageText)

  const copyText = async (key: 'upi' | 'link' | 'msg', text: string, successLabel: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      toast.success(successLabel)
      setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1800)
    } catch {
      toast.error('Clipboard permission unavailable')
    }
  }

  const handleSaveDefaultUpi = async () => {
    if (!upiValid) {
      toast.error('Enter a valid UPI ID (e.g. clubname@upi)')
      return
    }
    if (!settings?.organization_id) return
    try {
      await saveSettings.mutateAsync({ organization_id: settings.organization_id, upi_id: effectiveUpi })
      toast.success(`Saved default club UPI ID: ${effectiveUpi}`)
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  const buildPdfPayload = () => ({
    gymName: clubName,
    gymAddress: settings?.address || client.address.join(', '),
    gymPhone: settings?.phone || client.phoneDisplay,
    upiId: upiValid ? effectiveUpi : undefined,
    memberName: effectiveName,
    memberNo: target.memberNo,
    memberPhone: phoneInput.trim() || target.memberPhone,
    planName: effectivePlan,
    months: target.months,
    startDate: target.startDate,
    endDate: target.endDate,
    dueDate: target.dueDate,
    monthlyPrice: target.monthlyPrice,
    baseAmount: target.baseAmount,
    discount: target.discount,
    admissionFee: target.admissionFee,
    total: effectiveTotal,
    paid: effectivePaid,
    balance: effectiveBalance,
    feeStatus: target.feeStatus,
    refCode: target.refCode,
    note: target.note,
  })

  const handleViewPdf = async () => {
    const tab = reservePdfPreviewTab()
    setBusyAction('view')
    try {
      const { blob, filename } = await generateFeeChallanPdf(buildPdfPayload())
      setBusyAction(null)
      const opened = openPdfInNewTab(blob, filename, tab)
      if (!opened) toast.info('Popup blocked — Fee PDF downloaded instead')
    } catch (e) {
      if (tab && !tab.closed) tab.close()
      setBusyAction(null)
      toast.error((e as Error).message)
    }
  }

  const handleDownloadPdf = async () => {
    setBusyAction('pdf')
    try {
      const { blob, filename } = await generateFeeChallanPdf(buildPdfPayload())
      setBusyAction(null)
      downloadBlob(blob, filename)
      toast.success('Fee PDF with UPI QR ready to save')
    } catch (e) {
      setBusyAction(null)
      toast.error((e as Error).message)
    }
  }

  const handleSharePdf = async () => {
    setBusyAction('share')
    try {
      const { blob, filename } = await generateFeeChallanPdf(buildPdfPayload())
      setBusyAction(null)
      const mode = await shareOrDownloadFile(blob, filename, {
        title: `${clubName} Fee Bill — ${effectiveName}`,
        text: messageText,
      })
      if (mode === 'shared') {
        toast.success('Opened share sheet with Fee PDF')
      } else {
        try {
          await navigator.clipboard.writeText(messageText)
        } catch {
          /* ignore clipboard restrictions */
        }
        toast.success('Fee PDF saved & message copied — attach it in WhatsApp', {
          action: waHref
            ? {
                label: 'Open WhatsApp',
                onClick: () => window.open(waHref, '_blank', 'noopener,noreferrer'),
              }
            : undefined,
        })
      }
    } catch (e) {
      setBusyAction(null)
      toast.error((e as Error).message)
    }
  }

  const handleDownloadQrPng = async () => {
    if (!upiValid) {
      toast.error('Enter a valid UPI ID first')
      return
    }
    setBusyAction('qr')
    try {
      const { blob, filename } = await generateUpiQrPosterPng({
        gymName: clubName,
        gymPhone: settings?.phone || client.phoneDisplay,
        upiId: effectiveUpi,
        amount: effectiveBalance > 0 ? effectiveBalance : undefined,
        memberName: effectiveName,
        planName: effectivePlan,
        refCode: target.refCode,
      })
      setBusyAction(null)
      downloadBlob(blob, filename)
      toast.success('UPI QR Card PNG ready to save')
    } catch (e) {
      setBusyAction(null)
      toast.error((e as Error).message)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Top Hero + Scannable UPI QR */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-line-soft bg-ink/70 p-4 md:grid-cols-[minmax(0,1fr)_206px]">
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="label-caps">{isQuick ? 'Payment request amount' : 'Pending balance'}</div>
              <div className="num mt-0.5 font-display text-[32px] leading-none font-bold text-ember">
                {effectiveBalance > 0 ? inr(effectiveBalance) : 'Custom ₹'}
              </div>
              {!isQuick && (
                <div className="mt-1 text-xs text-mute">
                  {effectiveName}
                  {code ? ` · ${code}` : ''}
                  {target.dueDate ? ` · Due ${fmtDate(target.dueDate, 'd MMM yyyy')}` : ''}
                  {effectivePaid > 0 ? ` · Paid ${inr(effectivePaid)}` : ''}
                </div>
              )}
            </div>
            <LangPicker value={lang} onChange={setLang} />
          </div>

          {isQuick && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <Field label="Member name">
                <Input value={customName} onChange={(e) => setCustomName(e.target.value)} placeholder="Member name" />
              </Field>
              <Field label="Plan / reason">
                <Input value={customPlan} onChange={(e) => setCustomPlan(e.target.value)} placeholder="Complete 3 mo" />
              </Field>
              <Field label="Amount ₹">
                <Input
                  inputMode="decimal"
                  value={customAmount}
                  onChange={(e) => setCustomAmount(sanitizeRupeeInput(e.target.value))}
                  placeholder="1500"
                  className="num font-mono"
                />
              </Field>
            </div>
          )}

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="min-w-0">
              <Field label="Club UPI ID">
                <Input
                  value={upiInput}
                  readOnly={!owner}
                  disabled={!owner}
                  onChange={(e) => {
                    if (owner) setUpiDraft(e.target.value)
                  }}
                  placeholder={owner ? 'club@upi' : 'Ask owner to configure UPI ID in Settings'}
                  className="font-mono"
                />
              </Field>
              {!owner && (
                <p className="mt-1 text-[11px] text-dim">
                  Locked to the club&apos;s verified UPI ID. Only the owner can update it in Settings.
                </p>
              )}
              {owner && upiValid && effectiveUpi !== defaultUpi && (
                <p className="mt-1 text-[11px] text-amber">
                  Unsaved UPI ID applies to QR/PDF only. Click &ldquo;Save default&rdquo; to update public /pay-upi links.
                </p>
              )}
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={!upiValid}
                  onClick={() => void copyText('upi', effectiveUpi, `Copied UPI ID: ${effectiveUpi}`)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line bg-coal px-2 py-0.5 text-[11px] font-medium text-silver hover:border-hover-line hover:text-white disabled:opacity-40"
                >
                  {copiedKey === 'upi' ? <Check className="size-3 text-lime" /> : <Copy className="size-3" />}
                  Copy UPI
                </button>
                {owner && upiValid && effectiveUpi !== defaultUpi && (
                  <button
                    type="button"
                    disabled={saveSettings.isPending}
                    onClick={() => void handleSaveDefaultUpi()}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-primary/45 bg-primary/15 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-primary/25"
                  >
                    <Save className="size-3" />
                    Save default
                  </button>
                )}
              </div>
            </div>

            <Field label="Member phone (WhatsApp / SMS)">
              <Input
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="98XXXXXXXX"
                className="font-mono"
              />
            </Field>
          </div>
        </div>

        {/* Scannable QR Card */}
        <div className="flex flex-col items-center justify-center rounded-2xl border border-line-soft bg-coal p-3 text-center">
          {upiDeepLink ? (
            <>
              <div className="rounded-xl bg-white p-1.5 shadow">
                <QrCodeSvg payload={upiDeepLink} label={`UPI QR for ${effectiveUpi}`} className="size-38" />
              </div>
              <div className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-white">
                <QrCode className="size-3.5 text-ember" />
                GPay / PhonePe / Paytm
              </div>
              <div className="max-w-[180px] truncate font-mono text-[10px] text-dim">{effectiveUpi}</div>
              <button
                type="button"
                disabled={busyAction === 'qr'}
                onClick={() => void handleDownloadQrPng()}
                className="mt-2 inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line bg-steel/70 px-2.5 py-1 text-[11px] font-medium text-silver hover:border-hover-line hover:text-white disabled:opacity-50"
              >
                <Download className="size-3" />
                Save QR PNG
              </button>
            </>
          ) : (
            <div className="flex flex-col items-center gap-1.5 py-6 text-xs text-mute">
              <Smartphone className="size-7 text-primary/70" />
              <span className="font-medium text-silver">Enter valid UPI ID</span>
              <span className="font-mono text-[10.5px] text-dim">e.g. clubname@upi</span>
            </div>
          )}
        </div>
      </div>

      {/* Clickable Pay Link Bar */}
      {payPageUrl && (
        <div className="flex flex-col gap-2 rounded-xl border border-line-soft bg-ink/60 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-2">
            <Link2 className="size-4 shrink-0 text-primary" />
            <span className="truncate font-mono text-[11.5px] text-silver">{payPageUrl}</span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Button
              size="sm"
              variant="outline"
              onClick={() => void copyText('link', payPageUrl, 'Copied clickable /pay-upi link')}
            >
              {copiedKey === 'link' ? <Check className="size-3.5 text-lime" /> : <Copy className="size-3.5" />}
              {copiedKey === 'link' ? 'Copied' : 'Copy link'}
            </Button>
            <a
              href={payPageUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-line bg-steel/60 px-3 text-[13px] font-medium text-silver transition-colors hover:border-hover-line hover:bg-iron hover:text-white"
            >
              <ExternalLink className="size-3.5" />
              Preview
            </a>
          </div>
        </div>
      )}

      {/* WhatsApp / SMS Message Preview */}
      <div className="rounded-xl border border-line-soft bg-ink/50 p-3.5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="label-caps">
            WhatsApp / SMS Preview ({lang === 'hi' ? 'हिंदी' : lang === 'both' ? 'EN + हिंदी' : 'English'})
          </span>
          <button
            type="button"
            onClick={() => void copyText('msg', messageText, 'Copied reminder message')}
            className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-ember hover:underline"
          >
            {copiedKey === 'msg' ? <Check className="size-3.5 text-lime" /> : <Copy className="size-3.5" />}
            {copiedKey === 'msg' ? 'Copied' : 'Copy text'}
          </button>
        </div>
        <pre className="max-h-44 overflow-x-hidden overflow-y-auto rounded-lg border border-line-soft bg-coal/80 p-3 font-sans text-xs leading-relaxed break-words whitespace-pre-wrap text-silver">
          {messageText}
        </pre>
      </div>

      {/* Send + PDF Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-3">
        <div className="flex flex-wrap items-center gap-2">
          {waHref ? (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-lime/35 bg-lime/12 px-3 text-[13px] font-semibold text-lime transition-colors hover:bg-lime/20"
            >
              <MessageCircle className="size-4" />
              Send WhatsApp
            </a>
          ) : (
            <Button
              size="sm"
              variant="outline"
              onClick={() => toast.error('Enter a 10-digit phone number to send on WhatsApp')}
            >
              <MessageCircle className="size-4" />
              Send WhatsApp
            </Button>
          )}
          {smsLink && (
            <a
              href={smsLink}
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-line bg-steel/60 px-3 text-[13px] font-medium text-silver transition-colors hover:border-hover-line hover:bg-iron hover:text-white"
            >
              <MessageSquareText className="size-3.5" />
              SMS
            </a>
          )}
          {normalizedDigits && (
            <a
              href={`tel:+${normalizedDigits}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-line bg-steel/60 px-3 text-[13px] font-medium text-silver transition-colors hover:border-hover-line hover:bg-iron hover:text-white"
            >
              <PhoneCall className="size-3.5" />
              Call
            </a>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            loading={busyAction === 'view'}
            onClick={() => void handleViewPdf()}
          >
            <ExternalLink className="size-3.5" />
            View PDF
          </Button>
          <Button
            size="sm"
            variant="outline"
            loading={busyAction === 'share'}
            onClick={() => void handleSharePdf()}
          >
            <Share2 className="size-3.5" />
            Share PDF
          </Button>
          <Button size="sm" loading={busyAction === 'pdf'} onClick={() => void handleDownloadPdf()}>
            <FileText className="size-3.5" />
            Download PDF
          </Button>
          <Button size="sm" variant="ghost" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  )
}

export function FeeUpiModal({
  target,
  onClose,
}: {
  target: FeeUpiTarget | null
  onClose: () => void
}) {
  return (
    <Dialog
      open={Boolean(target)}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      kicker="UPI Payment Link, QR & PDF Studio"
      title={target ? (target.mode === 'quick' ? 'Quick UPI QR, Link & PDF' : `${target.memberName} · ${target.refCode}`) : ''}
      width="max-w-2xl"
    >
      {target && (
        <FeeUpiModalContent
          key={`${target.mode}-${target.refCode}-${target.balance}`}
          target={target}
          onClose={onClose}
        />
      )}
    </Dialog>
  )
}
