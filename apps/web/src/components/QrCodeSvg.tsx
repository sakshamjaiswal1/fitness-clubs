import { useMemo } from 'react'
import { generateQrMatrix } from '@config/upi'
import { cn } from '@/lib/utils'

export function QrCodeSvg({
  payload,
  label,
  quietZone = 3,
  className,
}: {
  payload: string
  label: string
  quietZone?: number
  className?: string
}) {
  const matrix = useMemo(() => generateQrMatrix(payload), [payload])
  const n = matrix.length
  const total = n + quietZone * 2

  return (
    <svg
      viewBox={`0 0 ${total} ${total}`}
      className={cn('block', className)}
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
    >
      <rect width={total} height={total} fill="var(--color-white)" />
      {matrix.map((row, r) =>
        row.map((dark, c) =>
          dark ? (
            <rect
              key={`${r}-${c}`}
              x={c + quietZone}
              y={r + quietZone}
              width={1}
              height={1}
              fill="var(--color-black)"
            />
          ) : null,
        ),
      )}
    </svg>
  )
}
