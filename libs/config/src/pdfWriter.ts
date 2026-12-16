/**
 * Zero-dependency standards-compliant PDF 1.4 binary writer (single- & multi-page).
 * Wraps rendered high-DPI JPEG page buffers into an A4/A5 PDF document with exact
 * byte-offset xref table so it opens natively in Chrome, Brave, Safari, Preview,
 * Acrobat, iOS Files, and WhatsApp.
 */

export interface PdfOptions {
  pageWidthPt?: number
  pageHeightPt?: number
  title?: string
  author?: string
}

export interface PdfJpegPage {
  jpegBytes: Uint8Array
  widthPx: number
  heightPx: number
}

const enc = new TextEncoder()

function pdfEscape(raw: string): string {
  const ascii = raw.replace(/[^\x20-\x7e]/g, ' ').replace(/\s+/g, ' ').trim()
  return ascii.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  let total = 0
  for (const p of parts) total += p.length
  const out = new Uint8Array(total)
  let offset = 0
  for (const p of parts) {
    out.set(p, offset)
    offset += p.length
  }
  return out
}

export function dataUrlToBytes(dataUrl: string): Uint8Array {
  const comma = dataUrl.indexOf(',')
  const b64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i)
  }
  return out
}

/**
 * Generates a complete, valid multi-page %PDF-1.4 document embedding one JPEG XObject per page.
 * Object layout:
 *  1: Catalog
 *  2: Pages
 *  For each page i (0..N-1):
 *    3 + 3*i: Page dict
 *    4 + 3*i: Image XObject
 *    5 + 3*i: Content stream
 *  Last obj (3 + 3*N): Info dictionary
 */
export function jpegPagesToPdf(pages: PdfJpegPage[], options?: PdfOptions): Uint8Array {
  if (pages.length === 0) throw new Error('At least one PDF page is required')
  const pageW = options?.pageWidthPt ?? 595.28
  const pageH = options?.pageHeightPt ?? 841.89

  for (const p of pages) {
    if (p.jpegBytes.length === 0) throw new Error('JPEG buffer is empty')
    if (!Number.isFinite(p.widthPx) || p.widthPx <= 0 || !Number.isFinite(p.heightPx) || p.heightPx <= 0) {
      throw new Error('Invalid image dimensions for PDF')
    }
  }

  const chunks: Uint8Array[] = []
  let byteLen = 0
  const push = (chunk: Uint8Array) => {
    chunks.push(chunk)
    byteLen += chunk.length
  }
  const pushText = (s: string) => push(enc.encode(s))

  // Header + binary marker
  push(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]))

  const offsets: number[] = [0]
  const kidRefs = pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')

  // 1 0 obj: Catalog
  offsets.push(byteLen)
  pushText('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')

  // 2 0 obj: Pages
  offsets.push(byteLen)
  pushText(`2 0 obj\n<< /Type /Pages /Kids [${kidRefs}] /Count ${pages.length} >>\nendobj\n`)

  // Page triplets
  pages.forEach((p, idx) => {
    const pageObjId = 3 + idx * 3
    const imgObjId = pageObjId + 1
    const contentObjId = pageObjId + 2

    const scale = Math.min(pageW / p.widthPx, pageH / p.heightPx)
    const drawW = Number((p.widthPx * scale).toFixed(2))
    const drawH = Number((p.heightPx * scale).toFixed(2))
    const drawX = Number(((pageW - drawW) / 2).toFixed(2))
    const drawY = Number(((pageH - drawH) / 2).toFixed(2))
    const contentStream = `q\n${drawW} 0 0 ${drawH} ${drawX} ${drawY} cm\n/Im0 Do\nQ\n`
    const contentBytes = enc.encode(contentStream)

    // Page object
    offsets.push(byteLen)
    pushText(
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW.toFixed(2)} ${pageH.toFixed(2)}] /Resources << /XObject << /Im0 ${imgObjId} 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`,
    )

    // Image XObject
    offsets.push(byteLen)
    pushText(
      `${imgObjId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${Math.round(p.widthPx)} /Height ${Math.round(p.heightPx)} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpegBytes.length} >>\nstream\n`,
    )
    push(p.jpegBytes)
    pushText('\nendstream\nendobj\n')

    // Content stream
    offsets.push(byteLen)
    pushText(`${contentObjId} 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`)
    push(contentBytes)
    pushText('endstream\nendobj\n')
  })

  // Info dictionary
  const infoObjId = 3 + pages.length * 3
  offsets.push(byteLen)
  const title = pdfEscape(options?.title ?? 'Fitness Club Document')
  const author = pdfEscape(options?.author ?? 'Fitness Club')
  pushText(`${infoObjId} 0 obj\n<< /Title (${title}) /Author (${author}) /Creator (Fitness Clubs OS) >>\nendobj\n`)

  // Cross-reference table
  const xrefOffset = byteLen
  pushText(`xref\n0 ${offsets.length}\n`)
  pushText('0000000000 65535 f \n')
  for (let i = 1; i < offsets.length; i += 1) {
    pushText(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`)
  }

  pushText(
    `trailer\n<< /Size ${offsets.length} /Root 1 0 R /Info ${infoObjId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`,
  )

  return concatBytes(chunks)
}

/**
 * Generates a single-page %PDF-1.4 document embedding the given JPEG bytes.
 */
export function jpegBytesToPdf(
  jpegBytes: Uint8Array,
  imgWidthPx: number,
  imgHeightPx: number,
  options?: PdfOptions,
): Uint8Array {
  return jpegPagesToPdf([{ jpegBytes, widthPx: imgWidthPx, heightPx: imgHeightPx }], options)
}
