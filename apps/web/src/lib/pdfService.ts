import client from '#client'
import { buildPublicUpiPayUrl, buildUpiDeepLink, generateQrMatrix, isValidUpiId } from '@config/upi'
import { jpegBytesToPdf, jpegPagesToPdf, type PdfJpegPage } from '@config/pdfWriter'
import {
  DIET_TYPE_LABELS,
  DIET_TYPE_LABELS_HI,
  LEVEL_LABELS_HI,
  macroPct,
  sumScheduleMacros,
  type LoggedFoodEntry,
  type ProgramMeta,
  type RichProgramBlock,
} from '@config/nutritionEngine'
import {
  estimateWalkingBurnKcal,
  MEAL_TAG_LABELS_HI,
  stepsToKm,
  type IndianRecipe,
  type WalkingPlan,
} from '@config/exerciseAndRecipeLibrary'
import {
  SUPPLEMENT_TIER_LABELS,
  type SupplementGuide,
  type SupplementStack,
} from '@config/supplementLibrary'
import { durationLabel, fmtDate, fmtDateTime, inr, inrExact, memberCode } from './format'
import type { MessageLang, Trainer } from './types'

const SANS_FONT = '"Noto Sans Devanagari", "Kohinoor Devanagari", Inter, system-ui, sans-serif'

interface ThemePalette {
  ink: string
  coal: string
  primary: string
  primaryDeep: string
  ember: string
  white: string
  black: string
  silver: string
  mute: string
  lime: string
  amber: string
  receiptInk: string
  receiptMuted: string
  receiptBorder: string
  receiptLine: string
  receiptPaper: string
  receiptPaid: string
  receiptDue: string
  receiptLabel: string
  receiptNote: string
}

function readThemePalette(): ThemePalette {
  const css = getComputedStyle(document.documentElement)
  const tok = (name: string) => css.getPropertyValue(name).trim()
  return {
    ink: tok('--color-ink'),
    coal: tok('--color-coal'),
    primary: tok('--color-primary'),
    primaryDeep: tok('--color-primary-deep'),
    ember: tok('--color-ember'),
    white: tok('--color-white'),
    black: tok('--color-black'),
    silver: tok('--color-silver'),
    mute: tok('--color-mute'),
    lime: tok('--color-lime'),
    amber: tok('--color-amber'),
    receiptInk: tok('--color-receipt-ink'),
    receiptMuted: tok('--color-receipt-muted'),
    receiptBorder: tok('--color-receipt-border'),
    receiptLine: tok('--color-receipt-line'),
    receiptPaper: tok('--color-receipt-paper'),
    receiptPaid: tok('--color-receipt-paid'),
    receiptDue: tok('--color-receipt-due'),
    receiptLabel: tok('--color-receipt-label'),
    receiptNote: tok('--color-receipt-note'),
  }
}

const imageCache = new Map<string, HTMLImageElement | null>()

function loadImage(src: string): Promise<HTMLImageElement | null> {
  if (imageCache.has(src)) return Promise.resolve(imageCache.get(src) ?? null)
  return new Promise((resolve) => {
    let settled = false
    const finish = (img: HTMLImageElement | null) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      imageCache.set(src, img)
      resolve(img)
    }
    const timer = setTimeout(() => finish(null), 1500)
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => finish(img)
    img.onerror = () => finish(null)
    img.src = src
  })
}

const retainedObjectUrls: string[] = []
let unloadHookRegistered = false

function retainObjectUrl(blob: Blob): string {
  const url = URL.createObjectURL(blob)
  retainedObjectUrls.push(url)
  // Keep URLs alive long enough for macOS/Windows "Ask where to save" dialogs and PDF viewer tabs
  while (retainedObjectUrls.length > 8) {
    const oldest = retainedObjectUrls.shift()
    if (oldest) URL.revokeObjectURL(oldest)
  }
  if (!unloadHookRegistered && typeof window !== 'undefined') {
    unloadHookRegistered = true
    window.addEventListener('beforeunload', () => {
      while (retainedObjectUrls.length > 0) {
        const u = retainedObjectUrls.pop()
        if (u) URL.revokeObjectURL(u)
      }
    })
  }
  return url
}

function isMobileTouchDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false
  const uaMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
  const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
  return uaMobile || coarse
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

function fillRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string | CanvasGradient,
) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.fillStyle = fill
  ctx.fill()
}

function strokeRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  stroke: string,
  lineWidth = 2,
) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.strokeStyle = stroke
  ctx.lineWidth = lineWidth
  ctx.stroke()
}

function drawQrOnCanvas(
  ctx: CanvasRenderingContext2D,
  payload: string,
  x: number,
  y: number,
  boxSize: number,
  fg: string,
  bg: string,
) {
  const matrix = generateQrMatrix(payload)
  const quiet = 4
  const n = matrix.length
  const total = n + quiet * 2
  const cell = boxSize / total

  ctx.fillStyle = bg
  ctx.fillRect(x, y, boxSize, boxSize)

  ctx.fillStyle = fg
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (matrix[r]![c]) {
        const rx = x + (c + quiet) * cell
        const ry = y + (r + quiet) * cell
        ctx.fillRect(rx, ry, Math.ceil(cell), Math.ceil(cell))
      }
    }
  }
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text
  let trimmed = text
  while (trimmed.length > 3 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1)
  }
  return `${trimmed}…`
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 2,
): number {
  const words = text.split(/\s+/).filter(Boolean)
  let line = ''
  let linesDrawn = 0
  let cy = y
  for (const word of words) {
    const test = line ? `${line} ${word}` : word
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cy)
      cy += lineHeight
      linesDrawn += 1
      if (linesDrawn >= maxLines - 1) {
        line = fitText(ctx, word, maxWidth)
        break
      }
      line = word
    } else {
      line = test
    }
  }
  if (line) {
    ctx.fillText(fitText(ctx, line, maxWidth), x, cy)
    cy += lineHeight
  }
  return cy
}

function slugFilePart(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32)
}

export interface FeeChallanPdfInput {
  gymName?: string
  gymAddress?: string
  gymPhone?: string
  upiId?: string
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
  /** Optional live balance override for the embedded UPI QR/link (defaults to `balance`). */
  upiAmount?: number
  feeStatus?: 'paid' | 'due' | 'overdue'
  refCode: string
  note?: string | null
}

/**
 * Generates an A4 full-color branded Fee Challan / Payment Request PDF with embedded
 * scannable UPI QR code + clickable /pay-upi link.
 */
export async function generateFeeChallanPdf(input: FeeChallanPdfInput): Promise<{ blob: Blob; filename: string }> {
  const W = 1240
  const H = 1754
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context unavailable')

  const pal = readThemePalette()
  const logoImg = await loadImage(`/${client.logo}`)
  const clubName = (input.gymName ?? '').trim() || client.name
  const clubAddr = (input.gymAddress ?? '').trim() || client.address.join(', ')
  const clubPhone = (input.gymPhone ?? '').trim() || client.phoneDisplay
  const code = input.memberNo ? memberCode(input.memberNo) : input.refCode

  // White paper background
  ctx.fillStyle = pal.white
  ctx.fillRect(0, 0, W, H)

  // Header Banner
  const headerGrad = ctx.createLinearGradient(56, 56, W - 56, 264)
  headerGrad.addColorStop(0, pal.ink)
  headerGrad.addColorStop(0.65, pal.primaryDeep)
  headerGrad.addColorStop(1, pal.primary)
  fillRoundRect(ctx, 56, 56, W - 112, 212, 24, headerGrad)

  // Logo badge
  fillRoundRect(ctx, 90, 94, 128, 128, 22, pal.white)
  if (logoImg) {
    const pad = 16
    const ratio = Math.min((128 - pad * 2) / logoImg.width, (128 - pad * 2) / logoImg.height)
    const lw = logoImg.width * ratio
    const lh = logoImg.height * ratio
    ctx.drawImage(logoImg, 90 + (128 - lw) / 2, 94 + (128 - lh) / 2, lw, lh)
  }

  // Club title + contact
  ctx.fillStyle = pal.white
  ctx.font = '800 40px Inter, system-ui, sans-serif'
  ctx.fillText(fitText(ctx, clubName.toUpperCase(), 620), 246, 144)

  ctx.fillStyle = pal.silver
  ctx.font = '500 20px Inter, system-ui, sans-serif'
  if (clubAddr) ctx.fillText(fitText(ctx, clubAddr, 620), 246, 182)
  if (clubPhone) ctx.fillText(fitText(ctx, `Desk: ${clubPhone}`, 620), 246, 214)

  // Right document pill
  const pillLabel = input.balance <= 0 ? 'FEE RECEIPT · PAID' : input.feeStatus === 'overdue' ? 'FEE REMINDER · OVERDUE' : 'FEE CHALLAN / UPI BILL'
  fillRoundRect(ctx, W - 360, 92, 272, 42, 10, pal.white)
  ctx.fillStyle = pal.primaryDeep
  ctx.font = '800 17px Inter, system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(pillLabel, W - 224, 119)

  ctx.textAlign = 'right'
  ctx.fillStyle = pal.white
  ctx.font = '700 26px "JetBrains Mono", monospace'
  ctx.fillText(input.refCode, W - 88, 178)
  ctx.fillStyle = pal.silver
  ctx.font = '500 19px Inter, system-ui, sans-serif'
  ctx.fillText(input.dueDate ? `Due: ${fmtDate(input.dueDate)}` : `Issued: ${fmtDate(new Date().toISOString().slice(0, 10))}`, W - 88, 214)
  ctx.textAlign = 'left'

  // Member & Balance summary cards
  const cardY = 304
  fillRoundRect(ctx, 56, cardY, 636, 206, 20, pal.receiptPaper)
  strokeRoundRect(ctx, 56, cardY, 636, 206, 20, pal.receiptBorder, 2)

  ctx.fillStyle = pal.receiptLabel
  ctx.font = '700 17px Inter, system-ui, sans-serif'
  ctx.fillText('BILLED TO MEMBER', 88, cardY + 42)
  ctx.fillStyle = pal.receiptInk
  ctx.font = '800 34px Inter, system-ui, sans-serif'
  ctx.fillText(fitText(ctx, input.memberName, 570), 88, cardY + 92)
  ctx.fillStyle = pal.receiptMuted
  ctx.font = '600 21px "JetBrains Mono", monospace'
  ctx.fillText([code, input.memberPhone].filter(Boolean).join('  ·  '), 88, cardY + 134)
  ctx.font = '500 20px Inter, system-ui, sans-serif'
  const planMeta = [
    input.planName,
    input.months ? durationLabel(input.months) : null,
    input.startDate && input.endDate ? `${fmtDate(input.startDate, 'd MMM yyyy')} – ${fmtDate(input.endDate, 'd MMM yyyy')}` : null,
  ]
    .filter(Boolean)
    .join('  ·  ')
  ctx.fillText(fitText(ctx, planMeta, 570), 88, cardY + 174)

  // Right status summary card
  fillRoundRect(ctx, 716, cardY, W - 772, 206, 20, pal.receiptPaper)
  strokeRoundRect(ctx, 716, cardY, W - 772, 206, 20, input.balance > 0 ? pal.primary : pal.receiptPaid, 2.5)

  ctx.fillStyle = pal.receiptLabel
  ctx.font = '700 17px Inter, system-ui, sans-serif'
  ctx.fillText(input.balance > 0 ? 'BALANCE PAYABLE' : 'SETTLED IN FULL', 748, cardY + 42)

  ctx.fillStyle = input.balance > 0 ? pal.receiptDue : pal.receiptPaid
  ctx.font = '800 54px "JetBrains Mono", monospace'
  ctx.fillText(inr(input.balance > 0 ? input.balance : input.total), 748, cardY + 112)

  const pct = input.total > 0 ? Math.min(100, Math.round((input.paid / input.total) * 100)) : 100
  ctx.fillStyle = pal.receiptMuted
  ctx.font = '600 19px Inter, system-ui, sans-serif'
  ctx.fillText(`Paid ${inr(input.paid)} of ${inr(input.total)} (${pct}%)`, 748, cardY + 152)

  // Progress bar
  fillRoundRect(ctx, 748, cardY + 168, W - 836, 14, 7, pal.receiptBorder)
  if (pct > 0) {
    fillRoundRect(ctx, 748, cardY + 168, Math.max(14, ((W - 836) * pct) / 100), 14, 7, pal.receiptPaid)
  }

  // Itemized Breakdown Box
  const tableY = 548
  const rows: { label: string; value: string; bold?: boolean; tone?: string }[] = []
  if (input.monthlyPrice && input.months) {
    rows.push({
      label: `${input.planName} (${inr(input.monthlyPrice)} × ${input.months} mo)`,
      value: inr(input.baseAmount ?? input.monthlyPrice * input.months),
    })
  } else {
    rows.push({
      label: input.months ? `${input.planName} (${durationLabel(input.months)})` : input.planName,
      value: inr(input.baseAmount ?? input.total),
    })
  }
  if (input.discount && input.discount > 0) {
    rows.push({ label: 'Discount', value: `− ${inr(input.discount)}` })
  }
  if (input.admissionFee && input.admissionFee > 0) {
    rows.push({ label: 'Admission Fee', value: inr(input.admissionFee) })
  }
  rows.push({ label: 'Total Membership Fee', value: inr(input.total), bold: true })
  if (input.paid > 0) {
    rows.push({ label: 'Amount Already Paid', value: `− ${inr(input.paid)}`, tone: pal.receiptPaid })
  }
  rows.push({
    label: input.balance > 0 ? 'Net Balance Due' : 'Balance Due',
    value: inr(Math.max(input.balance, 0)),
    bold: true,
    tone: input.balance > 0 ? pal.receiptDue : pal.receiptPaid,
  })

  const rowH = 58
  const tableH = 74 + rows.length * rowH + 20
  fillRoundRect(ctx, 56, tableY, W - 112, tableH, 20, pal.white)
  strokeRoundRect(ctx, 56, tableY, W - 112, tableH, 20, pal.receiptBorder, 2)

  fillRoundRect(ctx, 56, tableY, W - 112, 62, 20, pal.receiptPaper)
  ctx.fillStyle = pal.receiptLabel
  ctx.font = '700 17px Inter, system-ui, sans-serif'
  ctx.fillText('PARTICULARS', 88, tableY + 38)
  ctx.textAlign = 'right'
  ctx.fillText('AMOUNT (INR)', W - 88, tableY + 38)
  ctx.textAlign = 'left'

  let ry = tableY + 108
  rows.forEach((row, idx) => {
    if (idx > 0) {
      ctx.strokeStyle = pal.receiptBorder
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(88, ry - 38)
      ctx.lineTo(W - 88, ry - 38)
      ctx.stroke()
    }
    ctx.fillStyle = row.tone ?? (row.bold ? pal.receiptInk : pal.receiptMuted)
    ctx.font = row.bold ? '800 24px Inter, system-ui, sans-serif' : '500 22px Inter, system-ui, sans-serif'
    ctx.fillText(row.label, 88, ry)
    ctx.textAlign = 'right'
    ctx.font = row.bold ? '800 26px "JetBrains Mono", monospace' : '600 23px "JetBrains Mono", monospace'
    ctx.fillText(row.value, W - 88, ry)
    ctx.textAlign = 'left'
    ry += rowH
  })

  // UPI Payment QR Box (gated on live upiAmount > 0 and valid UPI)
  const cleanUpi = (input.upiId ?? '').trim()
  const upiAmount = input.upiAmount !== undefined ? Math.max(input.upiAmount, 0) : Math.max(input.balance, 0)
  const showUpi = upiAmount > 0 && isValidUpiId(cleanUpi)
  const upiBoxY = tableY + tableH + 34

  if (showUpi) {
    const upiUri = buildUpiDeepLink({
      upiId: cleanUpi,
      payeeName: clubName,
      amount: upiAmount,
      note: `${input.refCode} ${input.memberName}`,
      transactionRef: input.refCode,
      currency: 'INR',
    })
    const payUrl = buildPublicUpiPayUrl({
      amount: upiAmount,
      refCode: input.refCode,
      memberName: input.memberName,
      memberCode: code,
      planName: input.planName,
      dueDate: input.dueDate,
    })

    const boxH = 380
    fillRoundRect(ctx, 56, upiBoxY, W - 112, boxH, 24, pal.receiptPaper)
    strokeRoundRect(ctx, 56, upiBoxY, W - 112, boxH, 24, pal.primary, 2.5)

    // White QR square on left
    const qrSize = 292
    fillRoundRect(ctx, 94, upiBoxY + 44, qrSize + 24, qrSize + 24, 18, pal.white)
    strokeRoundRect(ctx, 94, upiBoxY + 44, qrSize + 24, qrSize + 24, 18, pal.receiptBorder, 2)
    drawQrOnCanvas(ctx, upiUri, 106, upiBoxY + 56, qrSize, pal.receiptInk, pal.white)

    // UPI instructions on right
    const tx = 454
    ctx.fillStyle = pal.primaryDeep
    ctx.font = '800 20px Inter, system-ui, sans-serif'
    ctx.fillText('INSTANT UPI PAYMENT · ZERO EXTRA FEES', tx, upiBoxY + 76)

    ctx.fillStyle = pal.receiptInk
    ctx.font = '800 32px Inter, system-ui, sans-serif'
    ctx.fillText(`Scan & Pay ${inrExact(upiAmount)}`, tx, upiBoxY + 124)

    ctx.fillStyle = pal.receiptMuted
    ctx.font = '500 20px Inter, system-ui, sans-serif'
    ctx.fillText('Supported apps: Google Pay · PhonePe · Paytm · BHIM · Any UPI', tx, upiBoxY + 162)

    fillRoundRect(ctx, tx, upiBoxY + 186, W - tx - 92, 58, 12, pal.white)
    strokeRoundRect(ctx, tx, upiBoxY + 186, W - tx - 92, 58, 12, pal.receiptBorder, 2)
    ctx.fillStyle = pal.receiptLabel
    ctx.font = '700 15px Inter, system-ui, sans-serif'
    ctx.fillText('UPI ID', tx + 18, upiBoxY + 210)
    ctx.fillStyle = pal.receiptInk
    ctx.font = '700 23px "JetBrains Mono", monospace'
    ctx.fillText(cleanUpi, tx + 18, upiBoxY + 236)

    ctx.fillStyle = pal.receiptLabel
    ctx.font = '700 15px Inter, system-ui, sans-serif'
    ctx.fillText('ONLINE PAY LINK', tx, upiBoxY + 280)
    ctx.fillStyle = pal.primaryDeep
    ctx.font = '600 17px "JetBrains Mono", monospace'
    drawWrappedText(ctx, payUrl, tx, upiBoxY + 306, W - tx - 92, 24, 2)

    ctx.fillStyle = pal.receiptNote
    ctx.font = '500 17px Inter, system-ui, sans-serif'
    ctx.fillText('After paying, share your payment screenshot or UTR with the club desk.', tx, upiBoxY + 358)
  }

  // Note if provided
  if (input.note) {
    ctx.fillStyle = pal.receiptMuted
    ctx.font = '500 19px Inter, system-ui, sans-serif'
    ctx.fillText(fitText(ctx, `Note: ${input.note}`, W - 120), 60, H - 230)
  }

  // Stamp & Authorized Signatory
  const footerTop = H - 196
  ctx.save()
  ctx.translate(185, footerTop + 48)
  ctx.rotate(-0.08)
  const stampColor = input.balance <= 0 ? pal.receiptPaid : pal.receiptDue
  strokeRoundRect(ctx, -120, -32, 240, 64, 12, stampColor, 4)
  ctx.fillStyle = stampColor
  ctx.font = '800 24px Inter, system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(input.balance <= 0 ? 'PAID IN FULL' : input.paid > 0 ? 'PART PAID' : 'PAYMENT DUE', 0, 9)
  ctx.restore()
  ctx.textAlign = 'left'

  ctx.strokeStyle = pal.receiptLine
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(W - 350, footerTop + 56)
  ctx.lineTo(W - 64, footerTop + 56)
  ctx.stroke()
  ctx.fillStyle = pal.receiptNote
  ctx.font = '600 18px Inter, system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('Authorised Signatory', W - 207, footerTop + 86)
  ctx.textAlign = 'left'

  // Bottom bar
  ctx.strokeStyle = pal.receiptBorder
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(56, H - 72)
  ctx.lineTo(W - 56, H - 72)
  ctx.stroke()
  ctx.fillStyle = pal.receiptLabel
  ctx.font = '500 17px "JetBrains Mono", monospace'
  ctx.fillText(`Generated ${fmtDateTime(new Date().toISOString())}  ·  ${clubName}`, 56, H - 36)

  const jpegBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Failed to encode PDF page'))), 'image/jpeg', 0.9)
  })
  const jpegBytes = new Uint8Array(await jpegBlob.arrayBuffer())
  // Free large backing canvas buffer immediately
  canvas.width = 0
  canvas.height = 0

  const pdfBytes = jpegBytesToPdf(jpegBytes, W, H, {
    title: `${clubName} Fee Bill - ${input.memberName}`,
    author: clubName,
  })
  const blob = new Blob([pdfBytes as unknown as BlobPart], { type: 'application/pdf' })
  const filename = `${client.prefix.toLowerCase()}-fee-${slugFilePart(input.memberName)}-${slugFilePart(input.refCode)}.pdf`
  return { blob, filename }
}

export interface ReceiptPdfInput {
  gymName?: string
  gymAddress?: string
  gymPhone?: string
  upiId?: string
  receiptNo: number
  memberName: string
  memberNo: number
  memberPhone: string
  planName: string
  months: number
  startDate: string
  endDate: string
  paidOn: string
  method: string
  monthlyPrice: number
  baseAmount: number
  discount: number
  admissionFee: number
  total: number
  priorPaid: number
  amountPaid: number
  balanceAfter: number
  /** Current live unpaid balance on the membership; gates the embedded Balance UPI QR. */
  liveDue?: number
  note?: string | null
  issuedAt: string
}

/**
 * Generates a full-color A4 Official Payment Receipt PDF (with embedded UPI QR only when
 * liveDue > 0 on part-paid receipts).
 */
export async function generateReceiptPdf(input: ReceiptPdfInput): Promise<{ blob: Blob; filename: string }> {
  const receiptCode = `${client.prefix}-${input.receiptNo}`
  const liveUpiDue = input.liveDue !== undefined ? Math.max(input.liveDue, 0) : Math.max(input.balanceAfter, 0)
  const result = await generateFeeChallanPdf({
    gymName: input.gymName,
    gymAddress: input.gymAddress,
    gymPhone: input.gymPhone,
    upiId: input.upiId,
    memberName: input.memberName,
    memberNo: input.memberNo,
    memberPhone: input.memberPhone,
    planName: `${input.planName} · Paid via ${input.method.toUpperCase()}`,
    months: input.months,
    startDate: input.startDate,
    endDate: input.endDate,
    dueDate: input.paidOn,
    monthlyPrice: input.monthlyPrice,
    baseAmount: input.baseAmount,
    discount: input.discount,
    admissionFee: input.admissionFee,
    total: input.total,
    paid: input.priorPaid + input.amountPaid,
    balance: input.balanceAfter,
    upiAmount: liveUpiDue,
    feeStatus: input.balanceAfter <= 0 ? 'paid' : 'due',
    refCode: receiptCode,
    note: [
      `Received ${inr(input.amountPaid)} on ${fmtDate(input.paidOn)} (${input.method.toUpperCase()})`,
      input.note,
    ]
      .filter(Boolean)
      .join(' · '),
  })
  return {
    blob: result.blob,
    filename: `${client.prefix.toLowerCase()}-receipt-${input.receiptNo}-${slugFilePart(input.memberName)}.pdf`,
  }
}

export interface UpiQrPosterInput {
  gymName?: string
  gymPhone?: string
  upiId: string
  amount?: number
  memberName?: string
  planName?: string
  refCode?: string
}

/**
 * Generates a crisp 1080x1350 WhatsApp / Reception-ready UPI Payment QR Card PNG.
 */
export async function generateUpiQrPosterPng(input: UpiQrPosterInput): Promise<{ blob: Blob; filename: string }> {
  if (!isValidUpiId(input.upiId)) throw new Error('Enter a valid UPI ID first')

  const W = 1080
  const H = 1350
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context unavailable')

  const pal = readThemePalette()
  const logoImg = await loadImage(`/${client.logo}`)
  const clubName = (input.gymName ?? '').trim() || client.name
  const clubPhone = (input.gymPhone ?? '').trim() || client.phoneDisplay
  const roundedAmount =
    typeof input.amount === 'number' && Number.isFinite(input.amount) ? Math.round(input.amount * 100) / 100 : 0
  const validAmount = roundedAmount >= 0.01 && roundedAmount <= 1_000_000 ? roundedAmount : undefined
  const upiUri = buildUpiDeepLink({
    upiId: input.upiId.trim(),
    payeeName: clubName,
    amount: validAmount,
    note: [input.refCode, input.memberName, input.planName].filter(Boolean).join(' ') || clubName,
    transactionRef: input.refCode,
    currency: 'INR',
  })

  // Dark premium card background
  const bgGrad = ctx.createLinearGradient(0, 0, W, H)
  bgGrad.addColorStop(0, pal.coal)
  bgGrad.addColorStop(1, pal.ink)
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, W, H)

  // Brand top bar
  const topGrad = ctx.createLinearGradient(0, 0, W, 240)
  topGrad.addColorStop(0, pal.primaryDeep)
  topGrad.addColorStop(1, pal.primary)
  ctx.fillStyle = topGrad
  ctx.fillRect(0, 0, W, 232)

  // Club logo + title
  fillRoundRect(ctx, 64, 56, 120, 120, 24, pal.white)
  if (logoImg) {
    const pad = 16
    const ratio = Math.min((120 - pad * 2) / logoImg.width, (120 - pad * 2) / logoImg.height)
    const lw = logoImg.width * ratio
    const lh = logoImg.height * ratio
    ctx.drawImage(logoImg, 64 + (120 - lw) / 2, 56 + (120 - lh) / 2, lw, lh)
  }

  ctx.fillStyle = pal.white
  ctx.font = '800 42px Inter, system-ui, sans-serif'
  ctx.fillText(fitText(ctx, clubName.toUpperCase(), 760), 214, 114)
  ctx.fillStyle = pal.silver
  ctx.font = '600 24px Inter, system-ui, sans-serif'
  ctx.fillText('OFFICIAL UPI PAYMENT QR · ZERO GATEWAY FEES', 214, 158)

  // Center white QR container
  fillRoundRect(ctx, 110, 286, W - 220, 824, 36, pal.white)

  ctx.textAlign = 'center'
  ctx.fillStyle = pal.receiptLabel
  ctx.font = '700 22px Inter, system-ui, sans-serif'
  ctx.fillText(
    input.memberName ? fitText(ctx, `${input.memberName}${input.planName ? ` · ${input.planName}` : ''}`, 760) : 'SCAN & PAY WITH ANY UPI APP',
    W / 2,
    350,
  )

  if (validAmount !== undefined) {
    ctx.fillStyle = pal.receiptInk
    ctx.font = '800 64px "JetBrains Mono", monospace'
    ctx.fillText(inrExact(validAmount), W / 2, 428)
  } else {
    ctx.fillStyle = pal.receiptInk
    ctx.font = '800 40px Inter, system-ui, sans-serif'
    ctx.fillText('SCAN TO PAY FEES', W / 2, 418)
  }

  // Crisp scannable QR
  const qrBox = 520
  drawQrOnCanvas(ctx, upiUri, (W - qrBox) / 2, 462, qrBox, pal.receiptInk, pal.white)

  // UPI ID pill inside card
  fillRoundRect(ctx, 210, 1006, W - 420, 68, 16, pal.receiptPaper)
  strokeRoundRect(ctx, 210, 1006, W - 420, 68, 16, pal.receiptBorder, 2)
  ctx.fillStyle = pal.primaryDeep
  ctx.font = '800 28px "JetBrains Mono", monospace'
  ctx.fillText(input.upiId.trim(), W / 2, 1050)

  // Bottom apps + club contact
  ctx.fillStyle = pal.white
  ctx.font = '700 26px Inter, system-ui, sans-serif'
  ctx.fillText('Google Pay  ·  PhonePe  ·  Paytm  ·  BHIM UPI', W / 2, 1190)

  ctx.fillStyle = pal.silver
  ctx.font = '500 22px Inter, system-ui, sans-serif'
  ctx.fillText(
    clubPhone ? `Share payment screenshot on WhatsApp: ${clubPhone}` : 'Share payment screenshot at the reception desk',
    W / 2,
    1248,
  )
  ctx.textAlign = 'left'

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Failed to render QR PNG'))), 'image/png')
  })
  canvas.width = 0
  canvas.height = 0
  const suffix = input.memberName ? slugFilePart(input.memberName) : 'desk-qr'
  return { blob, filename: `${client.prefix.toLowerCase()}-upi-${suffix}.png` }
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const test = line ? `${line} ${word}` : word
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line)
      line = word
    } else {
      line = test
    }
  }
  if (line) lines.push(line)
  return lines.length > 0 ? lines : ['']
}

async function canvasToJpegPage(canvas: HTMLCanvasElement): Promise<PdfJpegPage> {
  const widthPx = canvas.width
  const heightPx = canvas.height
  const jpegBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Failed to encode PDF page'))), 'image/jpeg', 0.9)
  })
  const jpegBytes = new Uint8Array(await jpegBlob.arrayBuffer())
  canvas.width = 0
  canvas.height = 0
  return { jpegBytes, widthPx, heightPx }
}

export interface ProgramPdfInput {
  gymName?: string
  gymAddress?: string
  gymPhone?: string
  kind: 'workout' | 'diet'
  title: string
  goal?: string
  level?: string
  summary?: string
  memberName?: string
  memberNo?: number
  trainerName?: string | null
  assignedOn?: string
  notes?: string | null
  schedule: RichProgramBlock[]
  meta?: ProgramMeta | null
  lang?: MessageLang
}

/**
 * Generates a structured multi-page A4 branded Workout Plan or Indian Diet Chart PDF
 * with macro / split KPI dashboard, structured day/meal cards, Desi food swaps, and coach rules.
 */
export async function generateProgramPdf(input: ProgramPdfInput): Promise<{ blob: Blob; filename: string }> {
  const W = 1240
  const H = 1754
  const pal = readThemePalette()
  const logoImg = await loadImage(`/${client.logo}`)
  const clubName = (input.gymName ?? '').trim() || client.name
  const clubAddr = (input.gymAddress ?? '').trim() || client.address.join(', ')
  const clubPhone = (input.gymPhone ?? '').trim() || client.phoneDisplay
  const meta = input.meta ?? {}
  const schedTotals = sumScheduleMacros(input.schedule ?? [])
  const targetKcal = meta.target_kcal || schedTotals.kcal || 0
  const targetProtein = meta.protein_g || schedTotals.protein_g || 0
  const targetCarbs = meta.carbs_g || schedTotals.carbs_g || 0
  const targetFat = meta.fat_g || schedTotals.fat_g || 0
  const isDiet = input.kind === 'diet'
  const isHi = input.lang === 'hi'
  const isBoth = input.lang === 'both'

  const pages: HTMLCanvasElement[] = []
  let canvas!: HTMLCanvasElement
  let ctx!: CanvasRenderingContext2D
  let cursorY = 0

  const startNewPage = (pageIndex: number) => {
    canvas = document.createElement('canvas')
    canvas.width = W
    canvas.height = H
    const c = canvas.getContext('2d')
    if (!c) throw new Error('Canvas 2D context unavailable')
    ctx = c
    pages.push(canvas)

    ctx.fillStyle = pal.white
    ctx.fillRect(0, 0, W, H)

    if (pageIndex === 0) {
      // Executive Banner on Page 1
      const grad = ctx.createLinearGradient(52, 48, W - 52, 240)
      grad.addColorStop(0, pal.ink)
      grad.addColorStop(0.65, pal.primaryDeep)
      grad.addColorStop(1, pal.primary)
      fillRoundRect(ctx, 52, 48, W - 104, 196, 22, grad)

      fillRoundRect(ctx, 84, 82, 118, 118, 20, pal.white)
      if (logoImg) {
        const pad = 14
        const ratio = Math.min((118 - pad * 2) / logoImg.width, (118 - pad * 2) / logoImg.height)
        const lw = logoImg.width * ratio
        const lh = logoImg.height * ratio
        ctx.drawImage(logoImg, 84 + (118 - lw) / 2, 82 + (118 - lh) / 2, lw, lh)
      }

      ctx.fillStyle = pal.white
      ctx.font = '800 34px Inter, system-ui, sans-serif'
      ctx.fillText(fitText(ctx, clubName.toUpperCase(), 620), 228, 126)

      ctx.fillStyle = pal.silver
      ctx.font = '500 18px Inter, system-ui, sans-serif'
      const contactLine = [clubAddr, clubPhone ? `Desk: ${clubPhone}` : ''].filter(Boolean).join('  ·  ')
      if (contactLine) ctx.fillText(fitText(ctx, contactLine, 620), 228, 158)

      // Plan title inside banner
      ctx.fillStyle = pal.white
      ctx.font = '700 24px Inter, system-ui, sans-serif'
      ctx.fillText(fitText(ctx, input.title, 660), 228, 206)

      // Document badge right side
      fillRoundRect(ctx, W - 344, 82, 260, 40, 10, pal.white)
      ctx.fillStyle = pal.primaryDeep
      ctx.font = `800 15px ${SANS_FONT}`
      ctx.textAlign = 'center'
      ctx.fillText(
        isDiet
          ? isHi
            ? 'इंडियन डाइट चार्ट'
            : isBoth
              ? 'INDIAN DIET · डाइट चार्ट'
              : 'INDIAN DIET CHART'
          : isHi
            ? 'वर्कआउट प्रोग्राम'
            : isBoth
              ? 'WORKOUT · वर्कआउट प्लान'
              : 'WORKOUT PROGRAM',
        W - 214,
        108,
      )

      ctx.textAlign = 'right'
      ctx.fillStyle = pal.white
      ctx.font = '700 18px "JetBrains Mono", monospace'
      const badgeLine = [
        input.level ? input.level.toUpperCase() : '',
        input.goal ? input.goal.replace('_', ' ').toUpperCase() : '',
      ]
        .filter(Boolean)
        .join(' · ')
      if (badgeLine) ctx.fillText(badgeLine, W - 84, 158)
      if (isDiet && meta.diet_type) {
        ctx.fillStyle = pal.silver
        ctx.font = '600 17px Inter, system-ui, sans-serif'
        ctx.fillText(DIET_TYPE_LABELS[meta.diet_type], W - 84, 190)
      } else if (!isDiet && meta.split) {
        ctx.fillStyle = pal.silver
        ctx.font = '600 17px Inter, system-ui, sans-serif'
        ctx.fillText(meta.split, W - 84, 190)
      }
      ctx.textAlign = 'left'

      cursorY = 268

      // Member & Coach Bar (if assigned) or Summary Bar
      if (input.memberName || input.trainerName || input.summary) {
        const infoH = input.summary ? 96 : 68
        fillRoundRect(ctx, 52, cursorY, W - 104, infoH, 16, pal.receiptPaper)
        strokeRoundRect(ctx, 52, cursorY, W - 104, infoH, 16, pal.receiptBorder, 1.5)

        const metaParts = [
          input.memberName ? `Member: ${input.memberName}${input.memberNo ? ` (${memberCode(input.memberNo)})` : ''}` : '',
          input.trainerName ? `Coach: ${input.trainerName}` : '',
          input.assignedOn ? `Date: ${fmtDate(input.assignedOn)}` : '',
        ].filter(Boolean)

        if (metaParts.length > 0) {
          ctx.fillStyle = pal.receiptInk
          ctx.font = '700 20px Inter, system-ui, sans-serif'
          ctx.fillText(fitText(ctx, metaParts.join('   ·   '), W - 156), 78, cursorY + 38)
        }
        if (input.summary) {
          ctx.fillStyle = pal.receiptMuted
          ctx.font = '500 18px Inter, system-ui, sans-serif'
          ctx.fillText(fitText(ctx, input.summary, W - 156), 78, cursorY + (metaParts.length ? 72 : 48))
        }
        cursorY += infoH + 18
      }

      // KPI Strip
      const kpis: { label: string; value: string; accent?: string }[] = isDiet
        ? [
            { label: isHi ? 'दैनिक कैलोरी' : 'DAILY CALORIES', value: targetKcal ? `${targetKcal} kcal` : 'Custom', accent: pal.primaryDeep },
            { label: isHi ? 'प्रोटीन' : 'PROTEIN', value: targetProtein ? `${targetProtein} g` : '—', accent: pal.receiptPaid },
            { label: isHi ? 'कार्ब्स' : 'CARBS', value: targetCarbs ? `${targetCarbs} g` : '—' },
            { label: isHi ? 'हेल्दी फैट' : 'HEALTHY FATS', value: targetFat ? `${targetFat} g` : '—' },
            { label: isHi ? 'पानी का लक्ष्य' : 'WATER TARGET', value: meta.water_l ? `${meta.water_l} L/day` : '3.5 L/day' },
            { label: isHi ? 'दैनिक बजट' : 'EST. BUDGET', value: meta.budget_per_day_inr ? `₹${meta.budget_per_day_inr}/day` : 'Home Food' },
          ]
        : [
            { label: isHi ? 'ट्रेनिंग स्प्लिट' : 'TRAINING SPLIT', value: meta.split || 'Structured', accent: pal.primaryDeep },
            { label: isHi ? 'साप्ताहिक दिन' : 'FREQUENCY', value: meta.days_per_week ? `${meta.days_per_week} Days/wk` : `${input.schedule.length} Days` },
            { label: isHi ? 'सेशन समय' : 'SESSION TIME', value: meta.session_mins ? `${meta.session_mins} min` : '55 min' },
            {
              label: meta.daily_steps_target ? 'DAILY STEPS' : 'DURATION',
              value: meta.daily_steps_target
                ? `${meta.daily_steps_target.toLocaleString('en-IN')}`
                : meta.duration_weeks
                  ? `${meta.duration_weeks} Weeks`
                  : '8 Weeks',
            },
            { label: 'EST. BURN', value: meta.est_burn_kcal ? `~${meta.est_burn_kcal} kcal` : '~400 kcal', accent: pal.receiptPaid },
          ]

      const gap = 12
      const boxW = (W - 104 - gap * (kpis.length - 1)) / kpis.length
      kpis.forEach((k, idx) => {
        const bx = 52 + idx * (boxW + gap)
        fillRoundRect(ctx, bx, cursorY, boxW, 84, 14, pal.receiptPaper)
        strokeRoundRect(ctx, bx, cursorY, boxW, 84, 14, pal.receiptBorder, 1.5)
        ctx.fillStyle = pal.receiptLabel
        ctx.font = '700 13px Inter, system-ui, sans-serif'
        ctx.fillText(k.label, bx + 16, cursorY + 28)
        ctx.fillStyle = k.accent ?? pal.receiptInk
        ctx.font = '800 22px "JetBrains Mono", monospace'
        ctx.fillText(fitText(ctx, k.value, boxW - 28), bx + 16, cursorY + 64)
      })
      cursorY += 108
    } else {
      // Continuation page compact header
      fillRoundRect(ctx, 52, 44, W - 104, 72, 16, pal.ink)
      ctx.fillStyle = pal.white
      ctx.font = '800 24px Inter, system-ui, sans-serif'
      ctx.fillText(fitText(ctx, `${clubName.toUpperCase()}  ·  ${input.title}`, W - 260), 78, 88)
      ctx.textAlign = 'right'
      ctx.fillStyle = pal.silver
      ctx.font = '700 16px "JetBrains Mono", monospace'
      ctx.fillText(`PAGE ${pageIndex + 1}`, W - 78, 86)
      ctx.textAlign = 'left'
      cursorY = 140
    }
  }

  startNewPage(0)

  const maxY = H - 106
  const ensureSpace = (neededH: number) => {
    if (cursorY + neededH > maxY) {
      startNewPage(pages.length)
    }
  }

  // Draw Structured Meal / Day Blocks
  for (const block of input.schedule ?? []) {
    ctx.font = '500 19px Inter, system-ui, sans-serif'
    const wrappedItems = (block.items ?? []).map((item) => wrapLines(ctx, item, W - 180))
    const totalItemLines = wrappedItems.reduce((s, lines) => s + lines.length, 0)
    const hasSubMeta = Boolean(block.focus || block.warmup || block.cardio || block.tip)
    const subMetaLines =
      (block.warmup ? 1 : 0) + (block.cardio ? 1 : 0) + (block.tip ? 1 : 0)
    const cardH = 66 + (hasSubMeta ? subMetaLines * 26 + 8 : 0) + totalItemLines * 29 + 24

    ensureSpace(cardH + 16)

    fillRoundRect(ctx, 52, cursorY, W - 104, cardH, 18, pal.white)
    strokeRoundRect(ctx, 52, cursorY, W - 104, cardH, 18, pal.receiptBorder, 1.8)

    // Block Header strip
    fillRoundRect(ctx, 52, cursorY, W - 104, 54, 18, pal.receiptPaper)
    ctx.fillStyle = pal.primaryDeep
    ctx.font = '800 21px Inter, system-ui, sans-serif'
    ctx.fillText(fitText(ctx, block.label, 680), 78, cursorY + 35)

    // Right-side macro or focus pill
    const rightText = isDiet
      ? block.kcal
        ? `${block.kcal} kcal · P ${block.protein_g ?? 0}g · C ${block.carbs_g ?? 0}g · F ${block.fat_g ?? 0}g`
        : block.time ?? ''
      : [block.focus, block.est_mins ? `${block.est_mins} min` : ''].filter(Boolean).join(' · ')

    if (rightText) {
      ctx.textAlign = 'right'
      ctx.fillStyle = pal.receiptInk
      ctx.font = '700 16px "JetBrains Mono", monospace'
      ctx.fillText(fitText(ctx, rightText, 440), W - 78, cursorY + 34)
      ctx.textAlign = 'left'
    }

    let y = cursorY + 80
    if (block.warmup) {
      ctx.fillStyle = pal.receiptMuted
      ctx.font = '600 16.5px Inter, system-ui, sans-serif'
      ctx.fillText(fitText(ctx, `Warm-Up: ${block.warmup}`, W - 156), 78, y)
      y += 26
    }

    ctx.fillStyle = pal.receiptInk
    ctx.font = '500 19px Inter, system-ui, sans-serif'
    for (const lines of wrappedItems) {
      lines.forEach((line, lIdx) => {
        ctx.fillText(lIdx === 0 ? `•  ${line}` : `    ${line}`, 82, y)
        y += 29
      })
    }

    if (block.cardio) {
      ctx.fillStyle = pal.receiptPaid
      ctx.font = '700 16.5px Inter, system-ui, sans-serif'
      ctx.fillText(fitText(ctx, `Cardio / Finisher: ${block.cardio}`, W - 156), 78, y + 4)
      y += 26
    }
    if (block.tip) {
      ctx.fillStyle = pal.primaryDeep
      ctx.font = '600 16.5px Inter, system-ui, sans-serif'
      ctx.fillText(fitText(ctx, `Coach Tip: ${block.tip}`, W - 156), 78, y + 4)
      y += 26
    }

    cursorY += cardH + 16
  }

  // Desi Food Swaps / Progression Rule / Coach Guidelines section
  const swaps = meta.swaps ?? []
  const guidelines = meta.guidelines ?? []
  const extras: { heading: string; lines: string[]; borderColor: string }[] = []
  if (swaps.length > 0) {
    extras.push({ heading: 'DESI LOCAL FOOD SWAPS (EQUAL PROTEIN / CALORIES)', lines: swaps, borderColor: pal.primary })
  }
  if (meta.progression_rule) {
    extras.push({ heading: 'PROGRESSIVE OVERLOAD RULE', lines: [meta.progression_rule], borderColor: pal.primary })
  }
  if (guidelines.length > 0) {
    extras.push({ heading: 'COACH GUIDELINES & DAILY CHECKLIST', lines: guidelines, borderColor: pal.receiptPaid })
  }
  if (input.notes) {
    extras.push({ heading: 'PERSONALIZED COACH NOTE', lines: [input.notes], borderColor: pal.receiptBorder })
  }

  for (const box of extras) {
    ctx.font = '500 18px Inter, system-ui, sans-serif'
    const wrapped = box.lines.map((l) => wrapLines(ctx, l, W - 180))
    const lineCount = wrapped.reduce((s, arr) => s + arr.length, 0)
    const boxH = 56 + lineCount * 27 + 16
    ensureSpace(boxH + 14)

    fillRoundRect(ctx, 52, cursorY, W - 104, boxH, 16, pal.receiptPaper)
    strokeRoundRect(ctx, 52, cursorY, W - 104, boxH, 16, box.borderColor, 2)
    ctx.fillStyle = pal.primaryDeep
    ctx.font = '800 16px Inter, system-ui, sans-serif'
    ctx.fillText(box.heading, 78, cursorY + 34)

    let y = cursorY + 64
    ctx.fillStyle = pal.receiptInk
    ctx.font = '500 18px Inter, system-ui, sans-serif'
    for (const lines of wrapped) {
      lines.forEach((line, i) => {
        ctx.fillText(i === 0 ? `✓  ${line}` : `    ${line}`, 80, y)
        y += 27
      })
    }
    cursorY += boxH + 14
  }

  // Stamp footer on every page
  const totalPages = pages.length
  const stamp = fmtDateTime(new Date().toISOString())
  pages.forEach((pg, idx) => {
    const c = pg.getContext('2d')!
    c.strokeStyle = pal.receiptBorder
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(52, H - 72)
    c.lineTo(W - 52, H - 72)
    c.stroke()
    c.fillStyle = pal.receiptLabel
    c.font = '500 16px "JetBrains Mono", monospace'
    c.fillText(`${clubName}  ·  Generated ${stamp}`, 52, H - 38)
    c.textAlign = 'right'
    c.fillText(`Page ${idx + 1} of ${totalPages}`, W - 52, H - 38)
    c.textAlign = 'left'
  })

  const jpegPages: PdfJpegPage[] = []
  for (const pg of pages) {
    jpegPages.push(await canvasToJpegPage(pg))
  }

  const pdfBytes = jpegPagesToPdf(jpegPages, {
    title: `${clubName} - ${input.title}`,
    author: clubName,
  })
  const blob = new Blob([pdfBytes as unknown as BlobPart], { type: 'application/pdf' })
  const baseName = slugFilePart(input.memberName ? `${input.memberName}-${input.title}` : input.title)
  return { blob, filename: `${client.prefix.toLowerCase()}-${input.kind}-${baseName}.pdf` }
}

export interface NutritionLogPdfInput {
  gymName?: string
  gymPhone?: string
  memberName: string
  memberNo: number
  loggedOn: string
  targetKcal: number
  targetProtein: number
  targetCarbs: number
  targetFat: number
  targetWaterL: number
  waterL: number
  targetSteps?: number
  steps?: number
  walkingMins?: number
  totalKcal: number
  totalProtein: number
  totalCarbs: number
  totalFat: number
  meals: LoggedFoodEntry[]
  notes?: string | null
}

/**
 * Generates an A4 Daily Calorie & Macro Log Report PDF for a member.
 */
export async function generateNutritionLogPdf(input: NutritionLogPdfInput): Promise<{ blob: Blob; filename: string }> {
  const W = 1240
  const H = 1754
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context unavailable')

  const pal = readThemePalette()
  const logoImg = await loadImage(`/${client.logo}`)
  const clubName = (input.gymName ?? '').trim() || client.name

  ctx.fillStyle = pal.white
  ctx.fillRect(0, 0, W, H)

  const grad = ctx.createLinearGradient(52, 48, W - 52, 224)
  grad.addColorStop(0, pal.ink)
  grad.addColorStop(0.65, pal.primaryDeep)
  grad.addColorStop(1, pal.primary)
  fillRoundRect(ctx, 52, 48, W - 104, 176, 22, grad)

  fillRoundRect(ctx, 84, 78, 112, 112, 18, pal.white)
  if (logoImg) {
    const pad = 14
    const ratio = Math.min((112 - pad * 2) / logoImg.width, (112 - pad * 2) / logoImg.height)
    ctx.drawImage(logoImg, 84 + (112 - logoImg.width * ratio) / 2, 78 + (112 - logoImg.height * ratio) / 2, logoImg.width * ratio, logoImg.height * ratio)
  }

  ctx.fillStyle = pal.white
  ctx.font = '800 34px Inter, system-ui, sans-serif'
  ctx.fillText(fitText(ctx, clubName.toUpperCase(), 620), 224, 122)
  ctx.fillStyle = pal.silver
  ctx.font = '600 20px Inter, system-ui, sans-serif'
  ctx.fillText(`Daily Calorie & Macro Report  ·  ${fmtDate(input.loggedOn)}`, 224, 160)
  ctx.fillStyle = pal.white
  ctx.font = '700 20px "JetBrains Mono", monospace'
  ctx.fillText(`${input.memberName} (${memberCode(input.memberNo)})`, 224, 196)

  // Macro Progress Bars
  const bars = [
    { label: 'CALORIES', actual: `${input.totalKcal} kcal`, target: `${input.targetKcal} kcal`, pct: macroPct(input.totalKcal, input.targetKcal), color: pal.primary },
    { label: 'PROTEIN', actual: `${input.totalProtein}g`, target: `${input.targetProtein}g`, pct: macroPct(input.totalProtein, input.targetProtein), color: pal.receiptPaid },
    { label: 'CARBS', actual: `${input.totalCarbs}g`, target: `${input.targetCarbs}g`, pct: macroPct(input.totalCarbs, input.targetCarbs), color: pal.amber },
    { label: 'FATS', actual: `${input.totalFat}g`, target: `${input.targetFat}g`, pct: macroPct(input.totalFat, input.targetFat), color: pal.receiptMuted },
    { label: 'WATER', actual: `${input.waterL} L`, target: `${input.targetWaterL} L`, pct: macroPct(input.waterL, input.targetWaterL), color: pal.primaryDeep },
    ...(input.targetSteps && input.targetSteps > 0
      ? [
          {
            label: 'WALK STEPS',
            actual: `${(input.steps ?? 0).toLocaleString('en-IN')} (${stepsToKm(input.steps ?? 0)} km)`,
            target: `${input.targetSteps.toLocaleString('en-IN')}`,
            pct: macroPct(input.steps ?? 0, input.targetSteps),
            color: pal.receiptPaid,
          },
        ]
      : []),
  ]

  let y = 256
  const barsBoxH = 38 + bars.length * 42
  fillRoundRect(ctx, 52, y, W - 104, barsBoxH, 18, pal.receiptPaper)
  strokeRoundRect(ctx, 52, y, W - 104, barsBoxH, 18, pal.receiptBorder, 1.8)
  bars.forEach((b, idx) => {
    const by = y + 36 + idx * 42
    ctx.fillStyle = pal.receiptInk
    ctx.font = '700 17px Inter, system-ui, sans-serif'
    ctx.fillText(b.label, 80, by)
    fillRoundRect(ctx, 224, by - 14, 590, 16, 8, pal.receiptBorder)
    if (b.pct > 0) fillRoundRect(ctx, 224, by - 14, Math.max(14, (590 * b.pct) / 100), 16, 8, b.color)
    ctx.textAlign = 'right'
    ctx.font = '700 16px "JetBrains Mono", monospace'
    ctx.fillText(`${b.actual} / ${b.target} (${b.pct}%)`, W - 80, by)
    ctx.textAlign = 'left'
  })

  // Logged Meals Table
  y = 256 + barsBoxH + 34
  ctx.fillStyle = pal.primaryDeep
  ctx.font = '800 20px Inter, system-ui, sans-serif'
  ctx.fillText(`LOGGED INDIAN MEALS (${input.meals.length} ITEMS)`, 56, y)
  y += 22

  fillRoundRect(ctx, 52, y, W - 104, 52, 14, pal.receiptPaper)
  ctx.fillStyle = pal.receiptLabel
  ctx.font = '700 15px Inter, system-ui, sans-serif'
  ctx.fillText('SLOT', 74, y + 32)
  ctx.fillText('FOOD ITEM & PORTION', 260, y + 32)
  ctx.textAlign = 'right'
  ctx.fillText('KCAL', W - 270, y + 32)
  ctx.fillText('P / C / F (g)', W - 74, y + 32)
  ctx.textAlign = 'left'
  y += 74

  for (const m of input.meals.slice(0, 22)) {
    ctx.fillStyle = pal.receiptMuted
    ctx.font = '600 16px Inter, system-ui, sans-serif'
    ctx.fillText(fitText(ctx, m.slot, 170), 74, y)
    ctx.fillStyle = pal.receiptInk
    ctx.font = '600 18px Inter, system-ui, sans-serif'
    ctx.fillText(fitText(ctx, `${m.name} (${m.serving})`, 520), 260, y)
    ctx.textAlign = 'right'
    ctx.font = '700 17px "JetBrains Mono", monospace'
    ctx.fillText(`${m.kcal}`, W - 270, y)
    ctx.fillStyle = pal.receiptMuted
    ctx.fillText(`${m.protein_g} / ${m.carbs_g} / ${m.fat_g}`, W - 74, y)
    ctx.textAlign = 'left'
    ctx.strokeStyle = pal.receiptBorder
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(64, y + 14)
    ctx.lineTo(W - 64, y + 14)
    ctx.stroke()
    y += 42
  }

  if (input.notes) {
    ctx.fillStyle = pal.receiptMuted
    ctx.font = '600 17px Inter, system-ui, sans-serif'
    ctx.fillText(fitText(ctx, `Notes: ${input.notes}`, W - 120), 56, H - 110)
  }

  ctx.strokeStyle = pal.receiptBorder
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(52, H - 72)
  ctx.lineTo(W - 52, H - 72)
  ctx.stroke()
  ctx.fillStyle = pal.receiptLabel
  ctx.font = '500 16px "JetBrains Mono", monospace'
  ctx.fillText(`${clubName}  ·  Generated ${fmtDateTime(new Date().toISOString())}`, 52, H - 38)

  const page = await canvasToJpegPage(canvas)
  const pdfBytes = jpegBytesToPdf(page.jpegBytes, page.widthPx, page.heightPx, {
    title: `${clubName} Calorie Log - ${input.memberName}`,
    author: clubName,
  })
  const blob = new Blob([pdfBytes as unknown as BlobPart], { type: 'application/pdf' })
  return {
    blob,
    filename: `${client.prefix.toLowerCase()}-calories-${slugFilePart(input.memberName)}-${input.loggedOn}.pdf`,
  }
}

export interface RecipePdfInput {
  recipe: IndianRecipe
  gymName?: string
  gymPhone?: string
  memberName?: string
  lang?: MessageLang
}

async function renderRecipePdfPage(
  input: RecipePdfInput,
  pageLang: 'en' | 'hi',
  pal: ThemePalette,
  logoImg: HTMLImageElement | null,
  dishImg: HTMLImageElement | null,
): Promise<PdfJpegPage> {
  const { recipe } = input
  const isHi = pageLang === 'hi'
  const W = 1240
  const H = 1754
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context unavailable')

  const clubName = (input.gymName ?? '').trim() || client.name
  const clubPhone = (input.gymPhone ?? '').trim() || client.phoneDisplay
  const titleText = isHi ? recipe.hindiTitle || recipe.title : recipe.title
  const dietText = isHi ? DIET_TYPE_LABELS_HI[recipe.dietType] : DIET_TYPE_LABELS[recipe.dietType]
  const mealText = isHi ? MEAL_TAG_LABELS_HI[recipe.mealTag] : recipe.mealTag
  const servingsText = isHi ? recipe.hindiServings || recipe.servings : recipe.servings
  const oilText = isHi ? recipe.hindiOilLimit || recipe.oilLimit : recipe.oilLimit
  const ingredientsList = isHi && recipe.hindiIngredients?.length ? recipe.hindiIngredients : recipe.ingredients
  const stepsList = isHi && recipe.hindiSteps?.length ? recipe.hindiSteps : recipe.steps
  const tipText = isHi ? recipe.hindiCoachTip || recipe.coachTip : recipe.coachTip

  ctx.fillStyle = pal.white
  ctx.fillRect(0, 0, W, H)

  // Brand top banner
  const grad = ctx.createLinearGradient(52, 48, W - 52, 260)
  grad.addColorStop(0, pal.ink)
  grad.addColorStop(0.65, pal.primaryDeep)
  grad.addColorStop(1, pal.primary)
  fillRoundRect(ctx, 52, 48, W - 104, 212, 22, grad)

  fillRoundRect(ctx, 84, 82, 114, 114, 18, pal.white)
  if (logoImg) {
    const pad = 14
    const ratio = Math.min((114 - pad * 2) / logoImg.width, (114 - pad * 2) / logoImg.height)
    ctx.drawImage(
      logoImg,
      84 + (114 - logoImg.width * ratio) / 2,
      82 + (114 - logoImg.height * ratio) / 2,
      logoImg.width * ratio,
      logoImg.height * ratio,
    )
  }

  ctx.fillStyle = pal.silver
  ctx.font = `700 16px ${SANS_FONT}`
  ctx.fillText(
    isHi
      ? `${clubName.toUpperCase()}  ·  इंडियन फिटनेस रेसिपी कार्ड${input.memberName ? `  ·  ${input.memberName}` : ''}`
      : `${clubName.toUpperCase()}  ·  INDIAN FITNESS RECIPE CARD${input.memberName ? `  ·  FOR ${input.memberName.toUpperCase()}` : ''}`,
    224,
    112,
  )

  ctx.fillStyle = pal.white
  ctx.font = `800 32px ${SANS_FONT}`
  ctx.fillText(fitText(ctx, titleText, 650), 224, 158)

  ctx.fillStyle = pal.silver
  ctx.font = `600 20px ${SANS_FONT}`
  ctx.fillText(
    fitText(
      ctx,
      isHi
        ? `${dietText}  ·  ${mealText}  ·  ${recipe.prepMins} मिनट  ·  ${servingsText}`
        : `${dietText}  ·  ${mealText}  ·  ${recipe.prepMins} min prep  ·  ${servingsText}`,
      650,
    ),
    224,
    198,
  )

  ctx.fillStyle = pal.white
  ctx.font = `600 17px ${SANS_FONT}`
  ctx.fillText(fitText(ctx, `${isHi ? 'तेल / घी गाइड' : 'Oil/Fat Guide'}: ${oilText}`, 650), 224, 232)

  // Dish thumbnail preview on right of banner
  if (dishImg) {
    ctx.save()
    roundRectPath(ctx, W - 294, 72, 210, 164, 16)
    ctx.clip()
    const scale = Math.max(210 / dishImg.width, 164 / dishImg.height)
    const dw = dishImg.width * scale
    const dh = dishImg.height * scale
    ctx.drawImage(dishImg, W - 294 + (210 - dw) / 2, 72 + (164 - dh) / 2, dw, dh)
    ctx.restore()
    strokeRoundRect(ctx, W - 294, 72, 210, 164, 16, pal.white, 3)
  }

  // Macro KPI Tiles
  let y = 286
  const kpis = [
    { label: isHi ? 'कैलोरी (KCAL)' : 'CALORIES', value: `${recipe.kcal} kcal`, accent: pal.primaryDeep },
    { label: isHi ? 'प्रोटीन' : 'PROTEIN', value: `${recipe.protein_g} g`, accent: pal.receiptPaid },
    { label: isHi ? 'कार्ब्स' : 'CARBS', value: `${recipe.carbs_g} g` },
    { label: isHi ? 'हेल्दी फैट' : 'HEALTHY FATS', value: `${recipe.fat_g} g` },
    { label: isHi ? 'अनुमानित खर्च' : 'EST. COST', value: `₹${recipe.approxInr}` },
  ]
  const gap = 14
  const boxW = (W - 104 - gap * (kpis.length - 1)) / kpis.length
  kpis.forEach((k, idx) => {
    const bx = 52 + idx * (boxW + gap)
    fillRoundRect(ctx, bx, y, boxW, 88, 16, pal.receiptPaper)
    strokeRoundRect(ctx, bx, y, boxW, 88, 16, pal.receiptBorder, 1.5)
    ctx.fillStyle = pal.receiptLabel
    ctx.font = `700 14px ${SANS_FONT}`
    ctx.fillText(k.label, bx + 18, y + 30)
    ctx.fillStyle = k.accent ?? pal.receiptInk
    ctx.font = '800 26px "JetBrains Mono", monospace'
    ctx.fillText(k.value, bx + 18, y + 68)
  })
  y += 116

  // Ingredients Card
  ctx.font = `500 20px ${SANS_FONT}`
  const ingWrapped = ingredientsList.map((item) => wrapLines(ctx, item, W - 180))
  const ingLines = ingWrapped.reduce((s, arr) => s + arr.length, 0)
  const ingH = 74 + ingLines * 32 + 24
  fillRoundRect(ctx, 52, y, W - 104, ingH, 18, pal.white)
  strokeRoundRect(ctx, 52, y, W - 104, ingH, 18, pal.receiptBorder, 1.8)
  fillRoundRect(ctx, 52, y, W - 104, 54, 18, pal.receiptPaper)
  ctx.fillStyle = pal.primaryDeep
  ctx.font = `800 20px ${SANS_FONT}`
  ctx.fillText(
    isHi ? `सामग्री (${servingsText})` : `INGREDIENTS (${servingsText.toUpperCase()})`,
    78,
    y + 35,
  )

  let iy = y + 84
  ctx.fillStyle = pal.receiptInk
  ctx.font = `500 20px ${SANS_FONT}`
  for (const lines of ingWrapped) {
    lines.forEach((line, idx) => {
      ctx.fillText(idx === 0 ? `•  ${line}` : `    ${line}`, 80, iy)
      iy += 32
    })
  }
  y += ingH + 22

  // Numbered Cooking Steps Card
  ctx.font = `500 20px ${SANS_FONT}`
  const stepWrapped = stepsList.map((step, i) => wrapLines(ctx, `${i + 1}. ${step}`, W - 180))
  const stepLines = stepWrapped.reduce((s, arr) => s + arr.length, 0)
  const stepH = 74 + stepLines * 34 + 26
  fillRoundRect(ctx, 52, y, W - 104, stepH, 18, pal.white)
  strokeRoundRect(ctx, 52, y, W - 104, stepH, 18, pal.receiptBorder, 1.8)
  fillRoundRect(ctx, 52, y, W - 104, 54, 18, pal.receiptPaper)
  ctx.fillStyle = pal.primaryDeep
  ctx.font = `800 20px ${SANS_FONT}`
  ctx.fillText(isHi ? 'बनाने की विधि (स्टेप-बाय-स्टेप)' : 'STEP-BY-STEP COOKING METHOD', 78, y + 35)

  let sy = y + 84
  ctx.fillStyle = pal.receiptInk
  ctx.font = `500 20px ${SANS_FONT}`
  for (const lines of stepWrapped) {
    lines.forEach((line, idx) => {
      ctx.fillText(idx === 0 ? line : `    ${line}`, 80, sy)
      sy += 34
    })
  }
  y += stepH + 22

  // Coach Tip Box
  ctx.font = `500 19px ${SANS_FONT}`
  const tipLines = wrapLines(ctx, tipText, W - 180)
  const tipH = 62 + tipLines.length * 30 + 18
  fillRoundRect(ctx, 52, y, W - 104, tipH, 16, pal.receiptPaper)
  strokeRoundRect(ctx, 52, y, W - 104, tipH, 16, pal.receiptPaid, 2)
  ctx.fillStyle = pal.receiptPaid
  ctx.font = `800 17px ${SANS_FONT}`
  ctx.fillText(isHi ? 'कोच न्यूट्रिशन टिप' : 'COACH NUTRITION TIP', 78, y + 34)
  ctx.fillStyle = pal.receiptInk
  ctx.font = `500 19px ${SANS_FONT}`
  tipLines.forEach((line, i) => {
    ctx.fillText(line, 78, y + 66 + i * 30)
  })

  // Footer
  ctx.strokeStyle = pal.receiptBorder
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(52, H - 72)
  ctx.lineTo(W - 52, H - 72)
  ctx.stroke()
  ctx.fillStyle = pal.receiptLabel
  ctx.font = '500 16px "JetBrains Mono", monospace'
  ctx.fillText(
    `${clubName}${clubPhone ? `  ·  Desk: ${clubPhone}` : ''}  ·  Generated ${fmtDateTime(new Date().toISOString())}`,
    52,
    H - 38,
  )

  return canvasToJpegPage(canvas)
}

/**
 * Generates a branded A4 Indian Fitness Recipe Card PDF in English, Hindi (Devanagari),
 * or Bilingual (Page 1 English + Page 2 Hindi) with dish photo, macros, ingredients, steps, and tip.
 */
export async function generateRecipePdf(input: RecipePdfInput): Promise<{ blob: Blob; filename: string }> {
  const { recipe } = input
  const lang = input.lang ?? 'en'
  const pal = readThemePalette()
  const [logoImg, dishImg] = await Promise.all([loadImage(`/${client.logo}`), loadImage(recipe.image)])
  const clubName = (input.gymName ?? '').trim() || client.name

  const pageLangs: ('en' | 'hi')[] = lang === 'both' ? ['en', 'hi'] : [lang]
  const pages: PdfJpegPage[] = []
  for (const pl of pageLangs) {
    pages.push(await renderRecipePdfPage(input, pl, pal, logoImg, dishImg))
  }
  const pdfBytes =
    pages.length === 1
      ? jpegBytesToPdf(pages[0]!.jpegBytes, pages[0]!.widthPx, pages[0]!.heightPx, {
          title: `${clubName} Recipe - ${recipe.title}`,
          author: clubName,
        })
      : jpegPagesToPdf(pages, {
          title: `${clubName} Recipe (EN + HI) - ${recipe.title}`,
          author: clubName,
        })
  const blob = new Blob([pdfBytes as unknown as BlobPart], { type: 'application/pdf' })
  return {
    blob,
    filename: `${client.prefix.toLowerCase()}-recipe-${slugFilePart(recipe.title)}${lang === 'en' ? '' : `-${lang}`}.pdf`,
  }
}

export interface WalkingPlanPdfInput {
  plan: WalkingPlan
  weightKg?: number
  gymName?: string
  gymPhone?: string
  memberName?: string
  lang?: MessageLang
}

async function renderWalkingPlanPdfPage(
  input: WalkingPlanPdfInput,
  pageLang: 'en' | 'hi',
  pal: ThemePalette,
  logoImg: HTMLImageElement | null,
  cardioImg: HTMLImageElement | null,
): Promise<PdfJpegPage> {
  const { plan } = input
  const isHi = pageLang === 'hi'
  const weightKg = input.weightKg || 70
  const km = stepsToKm(plan.dailySteps)
  const burn = estimateWalkingBurnKcal(plan.dailySteps, weightKg, plan.inclinePct)

  const W = 1240
  const H = 1754
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context unavailable')

  const clubName = (input.gymName ?? '').trim() || client.name
  const clubPhone = (input.gymPhone ?? '').trim() || client.phoneDisplay
  const titleText = isHi ? plan.hindiTitle || plan.title : plan.title
  const goalText = isHi ? plan.hindiGoal || plan.goal : plan.goal
  const levelText = isHi ? LEVEL_LABELS_HI[plan.level] : plan.level.toUpperCase()
  const bestTimeText = isHi ? plan.hindiBestTime || plan.bestTime : plan.bestTime
  const schedList = isHi && plan.hindiSchedule?.length ? plan.hindiSchedule : plan.schedule
  const tipsList = isHi && plan.hindiCoachTips?.length ? plan.hindiCoachTips : plan.coachTips

  ctx.fillStyle = pal.white
  ctx.fillRect(0, 0, W, H)

  const grad = ctx.createLinearGradient(52, 48, W - 52, 260)
  grad.addColorStop(0, pal.ink)
  grad.addColorStop(0.65, pal.primaryDeep)
  grad.addColorStop(1, pal.primary)
  fillRoundRect(ctx, 52, 48, W - 104, 212, 22, grad)

  fillRoundRect(ctx, 84, 82, 114, 114, 18, pal.white)
  if (logoImg) {
    const pad = 14
    const ratio = Math.min((114 - pad * 2) / logoImg.width, (114 - pad * 2) / logoImg.height)
    ctx.drawImage(
      logoImg,
      84 + (114 - logoImg.width * ratio) / 2,
      82 + (114 - logoImg.height * ratio) / 2,
      logoImg.width * ratio,
      logoImg.height * ratio,
    )
  }

  ctx.fillStyle = pal.silver
  ctx.font = `700 16px ${SANS_FONT}`
  ctx.fillText(
    isHi
      ? `${clubName.toUpperCase()}  ·  डेली वॉकिंग व स्टेप्स प्रोटोकॉल${input.memberName ? `  ·  ${input.memberName}` : ''}`
      : `${clubName.toUpperCase()}  ·  WALKING & DAILY STEPS PROTOCOL${input.memberName ? `  ·  FOR ${input.memberName.toUpperCase()}` : ''}`,
    224,
    112,
  )

  ctx.fillStyle = pal.white
  ctx.font = `800 30px ${SANS_FONT}`
  ctx.fillText(fitText(ctx, titleText, 650), 224, 158)

  ctx.fillStyle = pal.silver
  ctx.font = `600 20px ${SANS_FONT}`
  ctx.fillText(fitText(ctx, `${levelText}  ·  ${goalText}`, 650), 224, 196)

  ctx.fillStyle = pal.white
  ctx.font = `600 17px ${SANS_FONT}`
  ctx.fillText(fitText(ctx, `${isHi ? 'सबसे अच्छा समय' : 'Best Time'}: ${bestTimeText}`, 650), 224, 232)

  if (cardioImg) {
    ctx.save()
    roundRectPath(ctx, W - 294, 72, 210, 164, 16)
    ctx.clip()
    const scale = Math.max(210 / cardioImg.width, 164 / cardioImg.height)
    const dw = cardioImg.width * scale
    const dh = cardioImg.height * scale
    ctx.drawImage(cardioImg, W - 294 + (210 - dw) / 2, 72 + (164 - dh) / 2, dw, dh)
    ctx.restore()
    strokeRoundRect(ctx, W - 294, 72, 210, 164, 16, pal.white, 3)
  }

  // KPI Strip
  let y = 286
  const kpis = [
    { label: isHi ? 'दैनिक कदम' : 'DAILY STEPS', value: plan.dailySteps.toLocaleString('en-IN'), accent: pal.primaryDeep },
    { label: isHi ? 'अनुमानित दूरी' : 'EST. DISTANCE', value: `${km} km` },
    { label: isHi ? 'कुल समय' : 'ACTIVE TIME', value: `${plan.durationMins} min` },
    {
      label: isHi ? 'गति / इन्क्लाइन' : 'PACE / INCLINE',
      value: plan.inclinePct > 0 ? `${plan.paceKmh}k · ${plan.inclinePct}%` : `${plan.paceKmh} km/h`,
    },
    { label: isHi ? `बर्न (${weightKg}kg)` : `BURN (${weightKg}kg)`, value: `~${burn} kcal`, accent: pal.receiptPaid },
  ]
  const gap = 14
  const boxW = (W - 104 - gap * (kpis.length - 1)) / kpis.length
  kpis.forEach((k, idx) => {
    const bx = 52 + idx * (boxW + gap)
    fillRoundRect(ctx, bx, y, boxW, 88, 16, pal.receiptPaper)
    strokeRoundRect(ctx, bx, y, boxW, 88, 16, pal.receiptBorder, 1.5)
    ctx.fillStyle = pal.receiptLabel
    ctx.font = `700 13px ${SANS_FONT}`
    ctx.fillText(k.label, bx + 16, y + 30)
    ctx.fillStyle = k.accent ?? pal.receiptInk
    ctx.font = '800 22px "JetBrains Mono", monospace'
    ctx.fillText(fitText(ctx, k.value, boxW - 26), bx + 16, y + 66)
  })
  y += 116

  // Walking Split Schedule
  ctx.font = `500 20px ${SANS_FONT}`
  const schedWrapped = schedList.map((item) => wrapLines(ctx, item, W - 180))
  const schedLines = schedWrapped.reduce((s, arr) => s + arr.length, 0)
  const schedH = 74 + schedLines * 34 + 26
  fillRoundRect(ctx, 52, y, W - 104, schedH, 18, pal.white)
  strokeRoundRect(ctx, 52, y, W - 104, schedH, 18, pal.receiptBorder, 1.8)
  fillRoundRect(ctx, 52, y, W - 104, 54, 18, pal.receiptPaper)
  ctx.fillStyle = pal.primaryDeep
  ctx.font = `800 20px ${SANS_FONT}`
  ctx.fillText(isHi ? 'दैनिक वॉक व स्टेप्स शेड्यूल' : 'DAILY WALKING & STEP SCHEDULE', 78, y + 35)

  let sy = y + 84
  ctx.fillStyle = pal.receiptInk
  ctx.font = `500 20px ${SANS_FONT}`
  for (const lines of schedWrapped) {
    lines.forEach((line, i) => {
      ctx.fillText(i === 0 ? `•  ${line}` : `    ${line}`, 80, sy)
      sy += 34
    })
  }
  y += schedH + 22

  // Coach Tips
  ctx.font = `500 19px ${SANS_FONT}`
  const tipWrapped = tipsList.map((t) => wrapLines(ctx, t, W - 180))
  const tipLines = tipWrapped.reduce((s, arr) => s + arr.length, 0)
  const tipH = 74 + tipLines * 32 + 22
  fillRoundRect(ctx, 52, y, W - 104, tipH, 16, pal.receiptPaper)
  strokeRoundRect(ctx, 52, y, W - 104, tipH, 16, pal.receiptPaid, 2)
  ctx.fillStyle = pal.receiptPaid
  ctx.font = `800 18px ${SANS_FONT}`
  ctx.fillText(isHi ? 'कोच निर्देश व फैट-बर्न टिप्स' : 'COACH FORM & FAT-BURN GUIDELINES', 78, y + 36)

  let ty = y + 74
  ctx.fillStyle = pal.receiptInk
  ctx.font = `500 19px ${SANS_FONT}`
  for (const lines of tipWrapped) {
    lines.forEach((line, i) => {
      ctx.fillText(i === 0 ? `✓  ${line}` : `    ${line}`, 80, ty)
      ty += 32
    })
  }

  // Footer
  ctx.strokeStyle = pal.receiptBorder
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(52, H - 72)
  ctx.lineTo(W - 52, H - 72)
  ctx.stroke()
  ctx.fillStyle = pal.receiptLabel
  ctx.font = '500 16px "JetBrains Mono", monospace'
  ctx.fillText(
    `${clubName}${clubPhone ? `  ·  Desk: ${clubPhone}` : ''}  ·  Generated ${fmtDateTime(new Date().toISOString())}`,
    52,
    H - 38,
  )

  return canvasToJpegPage(canvas)
}

/**
 * Generates a branded A4 Walking, Daily Steps & Cardio Plan PDF in English, Hindi, or Bilingual (2-page EN + HI).
 */
export async function generateWalkingPlanPdf(input: WalkingPlanPdfInput): Promise<{ blob: Blob; filename: string }> {
  const { plan } = input
  const lang = input.lang ?? 'en'
  const pal = readThemePalette()
  const [logoImg, cardioImg] = await Promise.all([loadImage(`/${client.logo}`), loadImage(plan.image)])
  const clubName = (input.gymName ?? '').trim() || client.name

  const pageLangs: ('en' | 'hi')[] = lang === 'both' ? ['en', 'hi'] : [lang]
  const pages: PdfJpegPage[] = []
  for (const pl of pageLangs) {
    pages.push(await renderWalkingPlanPdfPage(input, pl, pal, logoImg, cardioImg))
  }
  const pdfBytes =
    pages.length === 1
      ? jpegBytesToPdf(pages[0]!.jpegBytes, pages[0]!.widthPx, pages[0]!.heightPx, {
          title: `${clubName} Walking Plan - ${plan.title}`,
          author: clubName,
        })
      : jpegPagesToPdf(pages, {
          title: `${clubName} Walking Plan (EN + HI) - ${plan.title}`,
          author: clubName,
        })
  const blob = new Blob([pdfBytes as unknown as BlobPart], { type: 'application/pdf' })
  return {
    blob,
    filename: `${client.prefix.toLowerCase()}-walking-${slugFilePart(plan.title)}${lang === 'en' ? '' : `-${lang}`}.pdf`,
  }
}

export interface SupplementGuidePdfInput {
  guide: SupplementGuide
  gymName?: string
  gymPhone?: string
  memberName?: string
  lang?: MessageLang
}

async function renderSupplementGuidePdfPage(
  input: SupplementGuidePdfInput,
  pageLang: 'en' | 'hi',
  pal: ThemePalette,
  logoImg: HTMLImageElement | null,
  coverImg: HTMLImageElement | null,
): Promise<PdfJpegPage> {
  const { guide } = input
  const isHi = pageLang === 'hi'
  const W = 1240
  const H = 1754
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context unavailable')

  const clubName = (input.gymName ?? '').trim() || client.name
  const clubPhone = (input.gymPhone ?? '').trim() || client.phoneDisplay
  const titleText = isHi ? guide.hindiTitle : guide.title
  const tierText = isHi ? SUPPLEMENT_TIER_LABELS[guide.tier].hi : SUPPLEMENT_TIER_LABELS[guide.tier].en
  const dosageText = isHi ? guide.hindiDosage : guide.dosage
  const timingText = isHi ? guide.hindiTiming : guide.timing
  const summaryText = isHi ? guide.hindiSummary : guide.summary
  const benefits = isHi ? guide.hindiBenefits : guide.benefits
  const cautions = isHi ? guide.hindiCautions : guide.cautions
  const swapText = isHi ? guide.hindiDesiFoodSwap : guide.desiFoodSwap

  ctx.fillStyle = pal.white
  ctx.fillRect(0, 0, W, H)

  const grad = ctx.createLinearGradient(52, 48, W - 52, 260)
  grad.addColorStop(0, pal.ink)
  grad.addColorStop(0.65, pal.primaryDeep)
  grad.addColorStop(1, pal.primary)
  fillRoundRect(ctx, 52, 48, W - 104, 212, 22, grad)

  fillRoundRect(ctx, 84, 82, 114, 114, 18, pal.white)
  if (logoImg) {
    const pad = 14
    const ratio = Math.min((114 - pad * 2) / logoImg.width, (114 - pad * 2) / logoImg.height)
    ctx.drawImage(
      logoImg,
      84 + (114 - logoImg.width * ratio) / 2,
      82 + (114 - logoImg.height * ratio) / 2,
      logoImg.width * ratio,
      logoImg.height * ratio,
    )
  }

  ctx.fillStyle = pal.silver
  ctx.font = `700 16px ${SANS_FONT}`
  ctx.fillText(
    isHi
      ? `${clubName.toUpperCase()}  ·  कोच सप्लीमेंट गाइड${input.memberName ? `  ·  ${input.memberName}` : ''}`
      : `${clubName.toUpperCase()}  ·  COACH SUPPLEMENT GUIDE${input.memberName ? `  ·  FOR ${input.memberName.toUpperCase()}` : ''}`,
    224,
    112,
  )

  ctx.fillStyle = pal.white
  ctx.font = `800 31px ${SANS_FONT}`
  ctx.fillText(fitText(ctx, titleText, 650), 224, 158)

  ctx.fillStyle = pal.silver
  ctx.font = `600 20px ${SANS_FONT}`
  ctx.fillText(fitText(ctx, `${tierText}  ·  ${guide.monthlyInr}`, 650), 224, 196)

  ctx.fillStyle = pal.white
  ctx.font = `600 17px ${SANS_FONT}`
  ctx.fillText(fitText(ctx, `${isHi ? 'मात्रा' : 'Dosage'}: ${dosageText}`, 650), 224, 232)

  if (coverImg) {
    ctx.save()
    roundRectPath(ctx, W - 294, 72, 210, 164, 16)
    ctx.clip()
    const scale = Math.max(210 / coverImg.width, 164 / coverImg.height)
    const dw = coverImg.width * scale
    const dh = coverImg.height * scale
    ctx.drawImage(coverImg, W - 294 + (210 - dw) / 2, 72 + (164 - dh) / 2, dw, dh)
    ctx.restore()
    strokeRoundRect(ctx, W - 294, 72, 210, 164, 16, pal.white, 3)
  }

  // Summary + Timing Box
  let y = 286
  ctx.font = `500 19px ${SANS_FONT}`
  const sumLines = wrapLines(ctx, summaryText, W - 160)
  const timingLines = wrapLines(ctx, `${isHi ? 'सही समय' : 'Best Timing'}: ${timingText}`, W - 160)
  const sumH = 38 + sumLines.length * 30 + timingLines.length * 30 + 28
  fillRoundRect(ctx, 52, y, W - 104, sumH, 16, pal.receiptPaper)
  strokeRoundRect(ctx, 52, y, W - 104, sumH, 16, pal.receiptBorder, 1.6)
  let sy = y + 40
  ctx.fillStyle = pal.receiptInk
  ctx.font = `600 19px ${SANS_FONT}`
  for (const line of sumLines) {
    ctx.fillText(line, 78, sy)
    sy += 30
  }
  sy += 8
  ctx.fillStyle = pal.primaryDeep
  ctx.font = `700 18px ${SANS_FONT}`
  for (const line of timingLines) {
    ctx.fillText(line, 78, sy)
    sy += 30
  }
  y += sumH + 22

  // Key Benefits Card
  ctx.font = `500 20px ${SANS_FONT}`
  const benWrapped = benefits.map((b) => wrapLines(ctx, b, W - 180))
  const benCount = benWrapped.reduce((s, a) => s + a.length, 0)
  const benH = 74 + benCount * 34 + 24
  fillRoundRect(ctx, 52, y, W - 104, benH, 18, pal.white)
  strokeRoundRect(ctx, 52, y, W - 104, benH, 18, pal.receiptBorder, 1.8)
  fillRoundRect(ctx, 52, y, W - 104, 54, 18, pal.receiptPaper)
  ctx.fillStyle = pal.receiptPaid
  ctx.font = `800 20px ${SANS_FONT}`
  ctx.fillText(isHi ? 'मुख्य फायदे (KEY BENEFITS)' : 'EVIDENCE-BASED BENEFITS', 78, y + 35)
  let by = y + 84
  ctx.fillStyle = pal.receiptInk
  ctx.font = `500 20px ${SANS_FONT}`
  for (const lines of benWrapped) {
    lines.forEach((line, i) => {
      ctx.fillText(i === 0 ? `✓  ${line}` : `    ${line}`, 80, by)
      by += 34
    })
  }
  y += benH + 22

  // Cautions Card
  ctx.font = `500 20px ${SANS_FONT}`
  const cauWrapped = cautions.map((c) => wrapLines(ctx, c, W - 180))
  const cauCount = cauWrapped.reduce((s, a) => s + a.length, 0)
  const cauH = 74 + cauCount * 34 + 24
  fillRoundRect(ctx, 52, y, W - 104, cauH, 18, pal.white)
  strokeRoundRect(ctx, 52, y, W - 104, cauH, 18, pal.receiptDue, 1.8)
  fillRoundRect(ctx, 52, y, W - 104, 54, 18, pal.receiptPaper)
  ctx.fillStyle = pal.primaryDeep
  ctx.font = `800 20px ${SANS_FONT}`
  ctx.fillText(isHi ? 'सावधानियाँ व सुरक्षा निर्देश' : 'SAFETY & AUTHENTICITY CAUTIONS', 78, y + 35)
  let cy = y + 84
  ctx.fillStyle = pal.receiptInk
  ctx.font = `500 20px ${SANS_FONT}`
  for (const lines of cauWrapped) {
    lines.forEach((line, i) => {
      ctx.fillText(i === 0 ? `•  ${line}` : `    ${line}`, 80, cy)
      cy += 34
    })
  }
  y += cauH + 22

  // Desi Food Swap Box
  ctx.font = `500 19px ${SANS_FONT}`
  const swapLines = wrapLines(ctx, swapText, W - 180)
  const swapH = 62 + swapLines.length * 30 + 18
  fillRoundRect(ctx, 52, y, W - 104, swapH, 16, pal.receiptPaper)
  strokeRoundRect(ctx, 52, y, W - 104, swapH, 16, pal.receiptPaid, 2)
  ctx.fillStyle = pal.receiptPaid
  ctx.font = `800 17px ${SANS_FONT}`
  ctx.fillText(isHi ? 'देसी घर के भोजन का विकल्प' : 'DESI WHOLE-FOOD ALTERNATIVE', 78, y + 34)
  ctx.fillStyle = pal.receiptInk
  ctx.font = `500 19px ${SANS_FONT}`
  swapLines.forEach((line, i) => {
    ctx.fillText(line, 78, y + 66 + i * 30)
  })

  // Footer
  ctx.strokeStyle = pal.receiptBorder
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(52, H - 72)
  ctx.lineTo(W - 52, H - 72)
  ctx.stroke()
  ctx.fillStyle = pal.receiptLabel
  ctx.font = '500 15px "JetBrains Mono", monospace'
  ctx.fillText(
    `${clubName}${clubPhone ? `  ·  Desk: ${clubPhone}` : ''}  ·  Verify FSSAI & consult doctor for medical conditions`,
    52,
    H - 38,
  )

  return canvasToJpegPage(canvas)
}

export async function generateSupplementGuidePdf(input: SupplementGuidePdfInput): Promise<{ blob: Blob; filename: string }> {
  const { guide } = input
  const lang = input.lang ?? 'en'
  const pal = readThemePalette()
  const [logoImg, coverImg] = await Promise.all([loadImage(`/${client.logo}`), loadImage(guide.image)])
  const clubName = (input.gymName ?? '').trim() || client.name
  const pageLangs: ('en' | 'hi')[] = lang === 'both' ? ['en', 'hi'] : [lang]
  const pages: PdfJpegPage[] = []
  for (const pl of pageLangs) {
    pages.push(await renderSupplementGuidePdfPage(input, pl, pal, logoImg, coverImg))
  }
  const pdfBytes =
    pages.length === 1
      ? jpegBytesToPdf(pages[0]!.jpegBytes, pages[0]!.widthPx, pages[0]!.heightPx, {
          title: `${clubName} Supplement Guide - ${guide.title}`,
          author: clubName,
        })
      : jpegPagesToPdf(pages, {
          title: `${clubName} Supplement Guide (EN + HI) - ${guide.title}`,
          author: clubName,
        })
  const blob = new Blob([pdfBytes as unknown as BlobPart], { type: 'application/pdf' })
  return {
    blob,
    filename: `${client.prefix.toLowerCase()}-supplement-${slugFilePart(guide.title)}${lang === 'en' ? '' : `-${lang}`}.pdf`,
  }
}

export interface SupplementStackPdfInput {
  stack: SupplementStack
  gymName?: string
  gymPhone?: string
  memberName?: string
  lang?: MessageLang
}

async function renderSupplementStackPdfPage(
  input: SupplementStackPdfInput,
  pageLang: 'en' | 'hi',
  pal: ThemePalette,
  logoImg: HTMLImageElement | null,
  coverImg: HTMLImageElement | null,
): Promise<PdfJpegPage> {
  const { stack } = input
  const isHi = pageLang === 'hi'
  const W = 1240
  const H = 1754
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context unavailable')

  const clubName = (input.gymName ?? '').trim() || client.name
  const clubPhone = (input.gymPhone ?? '').trim() || client.phoneDisplay
  const titleText = isHi ? stack.hindiTitle : stack.title
  const goalText = isHi ? stack.hindiGoal : stack.goal
  const noteText = isHi ? stack.hindiDietNote : stack.dietNote
  const tips = isHi ? stack.hindiCoachTips : stack.coachTips

  ctx.fillStyle = pal.white
  ctx.fillRect(0, 0, W, H)

  const grad = ctx.createLinearGradient(52, 48, W - 52, 260)
  grad.addColorStop(0, pal.ink)
  grad.addColorStop(0.65, pal.primaryDeep)
  grad.addColorStop(1, pal.primary)
  fillRoundRect(ctx, 52, 48, W - 104, 212, 22, grad)

  fillRoundRect(ctx, 84, 82, 114, 114, 18, pal.white)
  if (logoImg) {
    const pad = 14
    const ratio = Math.min((114 - pad * 2) / logoImg.width, (114 - pad * 2) / logoImg.height)
    ctx.drawImage(
      logoImg,
      84 + (114 - logoImg.width * ratio) / 2,
      82 + (114 - logoImg.height * ratio) / 2,
      logoImg.width * ratio,
      logoImg.height * ratio,
    )
  }

  ctx.fillStyle = pal.silver
  ctx.font = `700 16px ${SANS_FONT}`
  ctx.fillText(
    isHi
      ? `${clubName.toUpperCase()}  ·  सप्लीमेंट स्टैक प्लान${input.memberName ? `  ·  ${input.memberName}` : ''}`
      : `${clubName.toUpperCase()}  ·  SUPPLEMENT STACK PROTOCOL${input.memberName ? `  ·  FOR ${input.memberName.toUpperCase()}` : ''}`,
    224,
    112,
  )

  ctx.fillStyle = pal.white
  ctx.font = `800 31px ${SANS_FONT}`
  ctx.fillText(fitText(ctx, titleText, 650), 224, 158)

  ctx.fillStyle = pal.silver
  ctx.font = `600 20px ${SANS_FONT}`
  ctx.fillText(fitText(ctx, `${goalText}  ·  ${stack.monthlyInr}`, 650), 224, 196)

  ctx.fillStyle = pal.white
  ctx.font = `500 16px ${SANS_FONT}`
  ctx.fillText(fitText(ctx, noteText, 650), 224, 232)

  if (coverImg) {
    ctx.save()
    roundRectPath(ctx, W - 294, 72, 210, 164, 16)
    ctx.clip()
    const scale = Math.max(210 / coverImg.width, 164 / coverImg.height)
    const dw = coverImg.width * scale
    const dh = coverImg.height * scale
    ctx.drawImage(coverImg, W - 294 + (210 - dw) / 2, 72 + (164 - dh) / 2, dw, dh)
    ctx.restore()
    strokeRoundRect(ctx, W - 294, 72, 210, 164, 16, pal.white, 3)
  }

  let y = 286
  const itemLines = stack.items.map((it, idx) => ({
    head: `${idx + 1}. ${isHi ? it.hindiName : it.name}`,
    sub: `${it.dose}  ·  ${isHi ? it.hindiTiming : it.timing}`,
  }))
  const cardH = 74 + itemLines.length * 76 + 24
  fillRoundRect(ctx, 52, y, W - 104, cardH, 18, pal.white)
  strokeRoundRect(ctx, 52, y, W - 104, cardH, 18, pal.receiptBorder, 1.8)
  fillRoundRect(ctx, 52, y, W - 104, 54, 18, pal.receiptPaper)
  ctx.fillStyle = pal.primaryDeep
  ctx.font = `800 20px ${SANS_FONT}`
  ctx.fillText(isHi ? 'दैनिक सप्लीमेंट व टाइमिंग शेड्यूल' : 'DAILY STACK DOSAGE & TIMING', 78, y + 35)

  let iy = y + 88
  for (const row of itemLines) {
    ctx.fillStyle = pal.receiptInk
    ctx.font = `700 21px ${SANS_FONT}`
    ctx.fillText(fitText(ctx, row.head, W - 160), 80, iy)
    ctx.fillStyle = pal.receiptMuted
    ctx.font = `500 18px ${SANS_FONT}`
    ctx.fillText(fitText(ctx, row.sub, W - 160), 104, iy + 30)
    iy += 76
  }
  y += cardH + 24

  // Coach Tips
  ctx.font = `500 19px ${SANS_FONT}`
  const tipWrapped = tips.map((t) => wrapLines(ctx, t, W - 180))
  const tipCount = tipWrapped.reduce((s, a) => s + a.length, 0)
  const tipH = 74 + tipCount * 34 + 22
  fillRoundRect(ctx, 52, y, W - 104, tipH, 16, pal.receiptPaper)
  strokeRoundRect(ctx, 52, y, W - 104, tipH, 16, pal.receiptPaid, 2)
  ctx.fillStyle = pal.receiptPaid
  ctx.font = `800 18px ${SANS_FONT}`
  ctx.fillText(isHi ? 'कोच निर्देश व सुरक्षा टिप्स' : 'COACH GUIDELINES & SAFETY', 78, y + 36)
  let ty = y + 76
  ctx.fillStyle = pal.receiptInk
  ctx.font = `500 19px ${SANS_FONT}`
  for (const lines of tipWrapped) {
    lines.forEach((line, i) => {
      ctx.fillText(i === 0 ? `✓  ${line}` : `    ${line}`, 80, ty)
      ty += 34
    })
  }

  ctx.strokeStyle = pal.receiptBorder
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(52, H - 72)
  ctx.lineTo(W - 52, H - 72)
  ctx.stroke()
  ctx.fillStyle = pal.receiptLabel
  ctx.font = '500 15px "JetBrains Mono", monospace'
  ctx.fillText(
    `${clubName}${clubPhone ? `  ·  Desk: ${clubPhone}` : ''}  ·  Generated ${fmtDateTime(new Date().toISOString())}`,
    52,
    H - 38,
  )

  return canvasToJpegPage(canvas)
}

export async function generateSupplementStackPdf(input: SupplementStackPdfInput): Promise<{ blob: Blob; filename: string }> {
  const { stack } = input
  const lang = input.lang ?? 'en'
  const pal = readThemePalette()
  const [logoImg, coverImg] = await Promise.all([loadImage(`/${client.logo}`), loadImage(stack.image)])
  const clubName = (input.gymName ?? '').trim() || client.name
  const pageLangs: ('en' | 'hi')[] = lang === 'both' ? ['en', 'hi'] : [lang]
  const pages: PdfJpegPage[] = []
  for (const pl of pageLangs) {
    pages.push(await renderSupplementStackPdfPage(input, pl, pal, logoImg, coverImg))
  }
  const pdfBytes =
    pages.length === 1
      ? jpegBytesToPdf(pages[0]!.jpegBytes, pages[0]!.widthPx, pages[0]!.heightPx, {
          title: `${clubName} Supplement Stack - ${stack.title}`,
          author: clubName,
        })
      : jpegPagesToPdf(pages, {
          title: `${clubName} Supplement Stack (EN + HI) - ${stack.title}`,
          author: clubName,
        })
  const blob = new Blob([pdfBytes as unknown as BlobPart], { type: 'application/pdf' })
  return {
    blob,
    filename: `${client.prefix.toLowerCase()}-stack-${slugFilePart(stack.title)}${lang === 'en' ? '' : `-${lang}`}.pdf`,
  }
}

export interface TrainerCardPdfInput {
  trainer: Trainer
  activeClients?: number
  gymName?: string
  gymPhone?: string
  lang?: MessageLang
}

export async function generateTrainerCardPdf(input: TrainerCardPdfInput): Promise<{ blob: Blob; filename: string }> {
  const { trainer } = input
  const isHi = input.lang === 'hi'
  const W = 1240
  const H = 1754
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context unavailable')

  const pal = readThemePalette()
  const logoImg = await loadImage(`/${client.logo}`)
  const clubName = (input.gymName ?? '').trim() || client.name
  const clubPhone = (input.gymPhone ?? '').trim() || client.phoneDisplay
  const exp = trainer.experience_years ?? 2
  const ptFee = trainer.pt_monthly_fee ?? 0
  const maxCap = trainer.max_pt_clients ?? 15
  const activeClients = input.activeClients ?? 0
  const shiftLabel =
    trainer.shift === 'morning'
      ? isHi
        ? 'मॉर्निंग शिफ्ट'
        : 'Morning Shift'
      : trainer.shift === 'evening'
        ? isHi
          ? 'इवनिंग शिफ्ट'
          : 'Evening Shift'
        : isHi
          ? 'सुबह व शाम (फुल डे)'
          : 'Full Day (AM + PM)'

  ctx.fillStyle = pal.white
  ctx.fillRect(0, 0, W, H)

  const grad = ctx.createLinearGradient(52, 48, W - 52, 270)
  grad.addColorStop(0, pal.ink)
  grad.addColorStop(0.65, pal.primaryDeep)
  grad.addColorStop(1, pal.primary)
  fillRoundRect(ctx, 52, 48, W - 104, 224, 22, grad)

  fillRoundRect(ctx, 84, 86, 118, 118, 18, pal.white)
  if (logoImg) {
    const pad = 14
    const ratio = Math.min((118 - pad * 2) / logoImg.width, (118 - pad * 2) / logoImg.height)
    ctx.drawImage(
      logoImg,
      84 + (118 - logoImg.width * ratio) / 2,
      86 + (118 - logoImg.height * ratio) / 2,
      logoImg.width * ratio,
      logoImg.height * ratio,
    )
  }

  ctx.fillStyle = pal.silver
  ctx.font = `700 16px ${SANS_FONT}`
  ctx.fillText(
    isHi ? `${clubName.toUpperCase()}  ·  पर्सनल ट्रेनिंग कोच कार्ड` : `${clubName.toUpperCase()}  ·  CERTIFIED PERSONAL TRAINING COACH`,
    228,
    114,
  )
  ctx.fillStyle = pal.white
  ctx.font = `800 42px ${SANS_FONT}`
  ctx.fillText(fitText(ctx, trainer.full_name, 760), 228, 168)

  ctx.fillStyle = pal.silver
  ctx.font = `600 20px ${SANS_FONT}`
  ctx.fillText(
    fitText(ctx, trainer.certifications || `${exp}+ yrs Coaching · ${shiftLabel}`, 760),
    228,
    210,
  )
  if (trainer.phone) {
    ctx.fillStyle = pal.white
    ctx.font = '600 18px "JetBrains Mono", monospace'
    ctx.fillText(`Phone / WhatsApp: +91 ${trainer.phone}`, 228, 246)
  }

  // KPI strip
  let y = 300
  const kpis = [
    { label: isHi ? 'अनुभव' : 'EXPERIENCE', value: `${exp}+ yrs`, accent: pal.primaryDeep },
    { label: isHi ? 'फ्लोर शिफ्ट' : 'SHIFT', value: shiftLabel },
    { label: isHi ? '1-ऑन-1 PT शुल्क' : 'PT MONTHLY FEE', value: ptFee > 0 ? `${inr(ptFee)}/mo` : 'Ask Desk', accent: pal.receiptPaid },
    { label: isHi ? 'उपलब्ध स्लॉट' : 'PT CAPACITY', value: `${Math.max(0, maxCap - activeClients)} / ${maxCap} open` },
  ]
  const gap = 16
  const boxW = (W - 104 - gap * 3) / 4
  kpis.forEach((k, idx) => {
    const bx = 52 + idx * (boxW + gap)
    fillRoundRect(ctx, bx, y, boxW, 92, 16, pal.receiptPaper)
    strokeRoundRect(ctx, bx, y, boxW, 92, 16, pal.receiptBorder, 1.5)
    ctx.fillStyle = pal.receiptLabel
    ctx.font = `700 14px ${SANS_FONT}`
    ctx.fillText(k.label, bx + 18, y + 32)
    ctx.fillStyle = k.accent ?? pal.receiptInk
    ctx.font = `800 23px ${SANS_FONT}`
    ctx.fillText(fitText(ctx, k.value, boxW - 28), bx + 18, y + 70)
  })
  y += 124

  // Specialties card
  const specs = trainer.specialty
    .split(/[·|]/)
    .map((s) => s.trim())
    .filter(Boolean)
  const specH = 74 + Math.max(1, specs.length) * 38 + 24
  fillRoundRect(ctx, 52, y, W - 104, specH, 18, pal.white)
  strokeRoundRect(ctx, 52, y, W - 104, specH, 18, pal.receiptBorder, 1.8)
  fillRoundRect(ctx, 52, y, W - 104, 54, 18, pal.receiptPaper)
  ctx.fillStyle = pal.primaryDeep
  ctx.font = `800 20px ${SANS_FONT}`
  ctx.fillText(isHi ? 'कोचिंग विशेषज्ञता (SPECIALTIES)' : 'COACHING SPECIALTIES & PROGRAMS', 78, y + 35)
  let sy = y + 88
  ctx.fillStyle = pal.receiptInk
  ctx.font = `600 21px ${SANS_FONT}`
  for (const sp of specs) {
    ctx.fillText(`✓  ${sp}`, 80, sy)
    sy += 38
  }
  y += specH + 24

  if (trainer.bio) {
    ctx.font = `500 20px ${SANS_FONT}`
    const bioLines = wrapLines(ctx, trainer.bio, W - 160)
    const bioH = 66 + bioLines.length * 32 + 20
    fillRoundRect(ctx, 52, y, W - 104, bioH, 16, pal.receiptPaper)
    strokeRoundRect(ctx, 52, y, W - 104, bioH, 16, pal.receiptPaid, 2)
    ctx.fillStyle = pal.receiptPaid
    ctx.font = `800 18px ${SANS_FONT}`
    ctx.fillText(isHi ? 'कोच परिचय' : 'ABOUT THE COACH', 78, y + 36)
    ctx.fillStyle = pal.receiptInk
    ctx.font = `500 20px ${SANS_FONT}`
    bioLines.forEach((line, i) => {
      ctx.fillText(line, 78, y + 70 + i * 32)
    })
  }

  ctx.strokeStyle = pal.receiptBorder
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(52, H - 72)
  ctx.lineTo(W - 52, H - 72)
  ctx.stroke()
  ctx.fillStyle = pal.receiptLabel
  ctx.font = '500 16px "JetBrains Mono", monospace'
  ctx.fillText(
    `${clubName}${clubPhone ? `  ·  Desk: ${clubPhone}` : ''}  ·  Book Personal Training at Reception`,
    52,
    H - 38,
  )

  const page = await canvasToJpegPage(canvas)
  const pdfBytes = jpegBytesToPdf(page.jpegBytes, page.widthPx, page.heightPx, {
    title: `${clubName} Coach - ${trainer.full_name}`,
    author: clubName,
  })
  const blob = new Blob([pdfBytes as unknown as BlobPart], { type: 'application/pdf' })
  return {
    blob,
    filename: `${client.prefix.toLowerCase()}-coach-${slugFilePart(trainer.full_name)}.pdf`,
  }
}

/**
 * Triggers a clean file download without mutating document.body (avoids colliding with
 * Radix Dialog focus traps / body pointer locks) and retains the object URL so macOS/Windows
 * "Save As" dialogs never race against URL.revokeObjectURL.
 */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = retainObjectUrl(blob)
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur()
  }
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.rel = 'noopener'
  requestAnimationFrame(() => {
    link.click()
  })
}

/**
 * Opens a placeholder tab synchronously inside a user click gesture so Brave/Safari popup blockers
 * allow displaying the generated PDF once async canvas encoding completes (~30ms).
 */
export function reservePdfPreviewTab(): Window | null {
  try {
    const tab = window.open('about:blank', '_blank')
    if (tab) {
      tab.opener = null
    }
    return tab
  } catch {
    return null
  }
}

/**
 * Displays a generated PDF in a previously reserved browser tab (or opens a new tab),
 * falling back to direct download if popups are blocked.
 */
export function openPdfInNewTab(blob: Blob, filename: string, reservedTab?: Window | null): boolean {
  const url = retainObjectUrl(blob)
  if (reservedTab && !reservedTab.closed) {
    reservedTab.location.replace(url)
    return true
  }
  const tab = window.open(url, '_blank', 'noopener,noreferrer')
  if (!tab) {
    downloadBlob(blob, filename)
    return false
  }
  return true
}

/**
 * On mobile touch devices, shares the PDF/PNG via native OS share sheet (WhatsApp, AirDrop, Email).
 * On desktop browsers (where Chromium's macOS Web Share sheet can hang inside modals), triggers a
 * reliable file download instead.
 */
export async function shareOrDownloadFile(
  blob: Blob,
  filename: string,
  meta: { title: string; text?: string },
): Promise<'shared' | 'downloaded'> {
  if (isMobileTouchDevice()) {
    try {
      const file = new File([blob], filename, { type: blob.type })
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean }
      if (typeof nav.share === 'function' && (!nav.canShare || nav.canShare({ files: [file] }))) {
        await nav.share({ files: [file], title: meta.title, text: meta.text })
        return 'shared'
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'shared'
      }
    }
  }
  downloadBlob(blob, filename)
  return 'downloaded'
}
