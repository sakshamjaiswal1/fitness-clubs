import client from '#client'
import { useMemo, useState } from 'react'
import { Download, Printer, QrCode, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { slug } from '@clubs/api/src/supabase'
import { Button, Dialog, Stamp } from '@/components/ui'
import { MessageButtons } from '@/components/MessageButtons'
import { fmtDate, memberCode } from '@/lib/format'
import { buildMemberQrPayload, encodeQrMatrix } from '@/lib/qr'
import type { MemberOverview } from '@/lib/types'

export function MemberPassDialog({
  open,
  onOpenChange,
  member,
  gymName,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  member: MemberOverview
  gymName?: string
}) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 })
  const code = memberCode(member.member_no)
  const payload = useMemo(() => buildMemberQrPayload(slug, code, member.id), [code, member.id])
  const matrix = useMemo(() => encodeQrMatrix(payload), [payload])
  const clubTitle = gymName?.trim() || client.name

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - rect.left) / rect.width
    const y = (e.clientY - rect.top) / rect.height
    setTilt({ rx: (0.5 - y) * 14, ry: (x - 0.5) * 18 })
  }

  const downloadPng = () => {
    const canvas = document.createElement('canvas')
    canvas.width = 960
    canvas.height = 560
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const css = getComputedStyle(document.documentElement)
    const tok = (name: string) => css.getPropertyValue(name).trim()

    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, 960, 560)
    grad.addColorStop(0, tok('--color-coal'))
    grad.addColorStop(1, tok('--color-ink'))
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 960, 560)

    // Accent strip
    ctx.fillStyle = tok('--color-primary')
    ctx.fillRect(0, 0, 960, 12)

    // Header text
    ctx.fillStyle = tok('--color-ember')
    ctx.font = 'bold 20px sans-serif'
    ctx.fillText('DIGITAL MEMBER PASS', 48, 72)

    ctx.fillStyle = tok('--color-white')
    ctx.font = 'bold 34px sans-serif'
    ctx.fillText(clubTitle.toUpperCase().slice(0, 28), 48, 118)

    ctx.fillStyle = tok('--color-silver')
    ctx.font = 'bold 26px monospace'
    ctx.fillText(code, 48, 174)

    ctx.fillStyle = tok('--color-white')
    ctx.font = 'bold 46px sans-serif'
    ctx.fillText(member.full_name.slice(0, 22), 48, 282)

    ctx.fillStyle = tok('--color-mute')
    ctx.font = '22px sans-serif'
    ctx.fillText(`Phone: ${member.phone}`, 48, 336)
    ctx.fillText(
      member.plan_name && member.end_date
        ? `Plan: ${member.plan_name} · Valid till ${fmtDate(member.end_date)}`
        : 'Plan: Contact front desk',
      48,
      376,
    )

    ctx.fillStyle = tok('--color-lime')
    ctx.font = 'bold 20px sans-serif'
    ctx.fillText('SHOW THIS QR AT CHECK-IN DESK', 48, 496)

    // White QR container on right
    const qrBox = 300
    const qx = 612
    const qy = 130
    ctx.fillStyle = tok('--color-white')
    ctx.fillRect(qx - 18, qy - 18, qrBox + 36, qrBox + 36)

    const cell = qrBox / matrix.length
    ctx.fillStyle = tok('--color-black')
    matrix.forEach((row, r) => {
      row.forEach((dark, c) => {
        if (dark) {
          ctx.fillRect(qx + c * cell, qy + r * cell, Math.ceil(cell), Math.ceil(cell))
        }
      })
    })

    const link = document.createElement('a')
    link.download = `${code}-${member.full_name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-pass.png`
    link.href = canvas.toDataURL('image/png')
    link.click()
    toast.success('Digital ID card downloaded')
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      kicker="Instant QR Check-In Pass"
      title={`${member.full_name} · ${code}`}
      width="max-w-xl"
      footer={
        <>
          <MessageButtons
            variant="labeled"
            showLangToggle
            phone={member.phone}
            context="digital member pass"
            getText={(lang) =>
              lang === 'hi'
                ? `🪪 *${clubTitle}* डिजिटल मेंबर कार्ड\nनाम: *${member.full_name}*\nमेंबर कोड: *${code}*\n${member.end_date ? `वैधता: ${fmtDate(member.end_date)}\n` : ''}चेक-इन के समय डेस्क पर यह कोड या QR पास दिखाएँ! 💪`
                : `🪪 *${clubTitle}* Digital Member Pass\nMember: *${member.full_name}*\nCode: *${code}*\n${member.end_date ? `Valid till: ${fmtDate(member.end_date)}\n` : ''}Show this code or your QR card at the desk for instant check-in! 💪`
            }
          />
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="size-4" />
            Print
          </Button>
          <Button onClick={downloadPng}>
            <Download className="size-4" />
            Download PNG
          </Button>
        </>
      }
    >
      <div
        className="py-2"
        onPointerMove={handleMove}
        onPointerLeave={() => setTilt({ rx: 0, ry: 0 })}
      >
        <div
          className="relative overflow-hidden rounded-2xl border border-primary/50 bg-gradient-to-br from-steel via-coal to-ink p-5 shadow-[0_24px_60px_-20px_color-mix(in_srgb,var(--color-primary)_45%,transparent)] transition-transform duration-150"
          style={{
            transform: `perspective(1000px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          }}
        >
          <div className="pointer-events-none absolute -top-16 -right-16 size-52 rounded-full bg-primary/20 blur-3xl" />

          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2.5">
                <img src={`/${client.logo}`} alt="" className="h-8 w-8 rounded-lg bg-white/10 object-contain p-1" />
                <div className="min-w-0">
                  <div className="truncate font-display text-lg font-bold tracking-wide text-white uppercase">
                    {clubTitle}
                  </div>
                  <div className="font-mono text-[10.5px] tracking-[0.18em] text-ember uppercase">
                    Member QR Pass
                  </div>
                </div>
              </div>

              <div className="mt-5">
                <div className="font-mono text-xs text-dim">{code}</div>
                <div className="mt-0.5 truncate font-display text-[26px] leading-tight font-bold tracking-wide text-white uppercase">
                  {member.full_name}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Stamp status={member.status === 'new' ? 'new' : member.status}>{member.status}</Stamp>
                  {member.plan_name && <span className="text-xs text-silver">{member.plan_name}</span>}
                </div>
                <div className="mt-3 text-xs text-mute">
                  {member.end_date ? `Valid till ${fmtDate(member.end_date)}` : 'No active plan'}
                </div>
              </div>

              <div className="mt-4 inline-flex items-center gap-1.5 text-[11px] font-medium text-lime">
                <ShieldCheck className="size-3.5" />
                Scan at Check-in Desk
              </div>
            </div>

            <div className="flex shrink-0 flex-col items-center gap-2 self-center rounded-2xl bg-white p-3 shadow-lg">
              <svg
                viewBox={`0 0 ${matrix.length} ${matrix.length}`}
                className="size-36 sm:size-40"
                role="img"
                aria-label={`QR code for ${code}`}
                shapeRendering="crispEdges"
              >
                <rect width={matrix.length} height={matrix.length} fill="var(--color-white)" />
                {matrix.map((row, r) =>
                  row.map((dark, c) =>
                    dark ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="var(--color-black)" /> : null,
                  ),
                )}
              </svg>
              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold tracking-wider text-receipt-ink">
                <QrCode className="size-3" />
                {code}
              </span>
            </div>
          </div>
        </div>
      </div>
    </Dialog>
  )
}
