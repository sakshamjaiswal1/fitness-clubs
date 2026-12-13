import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { format, parseISO } from 'date-fns'
import { addDaysISO, inr, inrCompact, todayISO } from '@/lib/format'
import type { DailyVisits, MonthlyCollection } from '@/lib/types'

export const SERIES = { cash: 'var(--color-accent-line)', upi: 'var(--color-chart-upi)', visits: 'var(--color-accent-line)' }
const SURFACE = 'var(--color-coal)'
const axis = { fill: 'var(--color-mute)', fontSize: 11, fontFamily: 'Inter Variable' }

function TipShell({ title, rows }: { title: string; rows: { label: string; value: string; color?: string }[] }) {
  return (
    <div className="min-w-[150px] rounded-xl border border-line bg-steel/95 px-3 py-2.5 shadow-2xl backdrop-blur">
      <div className="mb-1.5 font-display text-[12px] tracking-[0.12em] text-silver uppercase">{title}</div>
      {rows.map((r) => (
        <div key={r.label} className="flex items-center justify-between gap-4 text-[12px]">
          <span className="flex items-center gap-1.5 text-mute">
            {r.color && <span className="size-2 rounded-[3px]" style={{ background: r.color }} />}
            {r.label}
          </span>
          <span className="num font-mono text-white">{r.value}</span>
        </div>
      ))}
    </div>
  )
}

export function CollectionsChart({ data }: { data: MonthlyCollection[] }) {
  // last 6 months, oldest first, zero-filled
  const now = parseISO(todayISO())
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1)
    const key = format(d, 'yyyy-MM-dd')
    const row = data.find((r) => r.month === key)
    return { key, label: format(d, 'MMM'), cash: row?.cash ?? 0, upi: (row?.upi ?? 0) + (row?.other ?? 0), total: row?.total ?? 0 }
  })

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={months} margin={{ top: 8, right: 4, bottom: 0, left: -8 }} barCategoryGap="28%">
        <CartesianGrid vertical={false} stroke="var(--color-iron)" strokeDasharray="2 4" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axis} dy={6} />
        <YAxis tickLine={false} axisLine={false} tick={axis} tickFormatter={(v) => inrCompact(v)} width={52} />
        <Tooltip
          cursor={{ fill: 'color-mix(in srgb,var(--color-white) 3.5%,transparent)', radius: 8 }}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null
            const p = payload[0]!.payload as (typeof months)[number]
            return (
              <TipShell
                title={format(parseISO(p.key), 'MMMM yyyy')}
                rows={[
                  { label: 'Cash', value: inr(p.cash), color: SERIES.cash },
                  { label: 'UPI / card', value: inr(p.upi), color: SERIES.upi },
                  { label: 'Total', value: inr(p.total) },
                ]}
              />
            )
          }}
        />
        <Bar dataKey="cash" stackId="a" fill={SERIES.cash} stroke={SURFACE} strokeWidth={2} radius={0} maxBarSize={44} />
        <Bar dataKey="upi" stackId="a" fill={SERIES.upi} stroke={SURFACE} strokeWidth={2} radius={[4, 4, 0, 0]} maxBarSize={44} />
      </BarChart>
    </ResponsiveContainer>
  )
}

export function VisitsChart({ data, days = 30 }: { data: DailyVisits[]; days?: number }) {
  const today = todayISO()
  const rows = Array.from({ length: days }, (_, i) => {
    const day = addDaysISO(today, -days + 1 + i)
    const r = data.find((x) => x.day === day)
    return { day, label: format(parseISO(day), 'd'), visits: r?.visits ?? 0, sunday: parseISO(day).getDay() === 0 }
  })

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={rows} margin={{ top: 8, right: 4, bottom: 0, left: -20 }} barCategoryGap="22%">
        <defs>
          <linearGradient id="visitsFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-accent-high)" />
            <stop offset="100%" stopColor="var(--color-accent-end)" />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--color-iron)" strokeDasharray="2 4" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axis} interval="preserveStartEnd" minTickGap={14} dy={6} />
        <YAxis tickLine={false} axisLine={false} tick={axis} allowDecimals={false} width={40} />
        <Tooltip
          cursor={{ fill: 'color-mix(in srgb,var(--color-white) 3.5%,transparent)', radius: 6 }}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null
            const p = payload[0]!.payload as (typeof rows)[number]
            return <TipShell title={format(parseISO(p.day), 'EEE, d MMM')} rows={[{ label: 'Check-ins', value: String(p.visits) }]} />
          }}
        />
        <Bar dataKey="visits" fill="url(#visitsFill)" radius={[4, 4, 0, 0]} maxBarSize={22} />
      </BarChart>
    </ResponsiveContainer>
  )
}
