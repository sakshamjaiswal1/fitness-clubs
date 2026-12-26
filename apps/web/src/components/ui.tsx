import * as RDialog from '@radix-ui/react-dialog'
import { X, Loader2 } from 'lucide-react'
import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { GlideTabs, ShimmerBlock } from '@/components/interactions'
import { cn } from '@/lib/utils'
import { initials } from '@/lib/format'
import type { FeeStatus, Gender, MemberStatus } from '@/lib/types'

/* ---------- Button ---------- */

type Variant = 'primary' | 'ghost' | 'outline' | 'danger' | 'subtle'
type Size = 'sm' | 'md' | 'lg' | 'icon'

const variants: Record<Variant, string> = {
  primary:
    'bg-gradient-to-b from-accent-start to-primary-deep text-white shadow-[inset_0_1px_0_color-mix(in_srgb,var(--color-white)_22%,transparent),0_6px_18px_-6px_color-mix(in_srgb,var(--color-primary)_70%,transparent)] hover:brightness-110 active:brightness-95',
  ghost: 'text-silver hover:bg-white/5 hover:text-white',
  outline: 'border border-line bg-steel/60 text-silver hover:border-hover-line hover:bg-iron hover:text-white',
  danger: 'border border-danger/40 bg-danger/10 text-danger hover:bg-danger/20',
  subtle: 'bg-iron text-silver hover:bg-hover hover:text-white',
}
const sizes: Record<Size, string> = {
  sm: 'min-h-9 sm:min-h-0 h-9 px-3 text-[13px] gap-1.5 rounded-[10px]',
  md: 'h-10 px-4 text-sm gap-2 rounded-xl',
  lg: 'h-12 px-5 text-[15px] gap-2 rounded-xl',
  icon: 'h-10 w-10 rounded-xl justify-center',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  loading?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', loading, className, children, disabled, ...rest }, ref) => (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        'inline-flex shrink-0 cursor-pointer items-center justify-center font-medium whitespace-nowrap transition-[transform,filter,background-color,border-color,color] duration-150 select-none active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50',
        variants[variant],
        sizes[size],
        className,
      )}
      {...rest}
    >
      {loading ? <Loader2 className="size-4 animate-spin" /> : null}
      {children}
    </button>
  ),
)
Button.displayName = 'Button'

/* ---------- Inputs ---------- */

const fieldBase =
  'w-full min-w-0 rounded-xl border border-line bg-ink/70 px-3.5 text-[16px] sm:text-[14px] text-white placeholder:text-dim transition-colors outline-none hover:border-hover-line focus:border-primary/70 focus:bg-ink focus:ring-4 focus:ring-primary/10 disabled:opacity-60'

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, ...rest }, ref) => (
  <input ref={ref} className={cn(fieldBase, 'h-11', className)} {...rest} />
))
Input.displayName = 'Input'

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...rest }, ref) => (
  <textarea ref={ref} className={cn(fieldBase, 'min-h-20 resize-y py-2.5', className)} {...rest} />
))
Textarea.displayName = 'Textarea'

export const NativeSelect = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(({ className, children, ...rest }, ref) => (
  <select
    ref={ref}
    className={cn(
      fieldBase,
      "h-11 cursor-pointer appearance-none bg-[url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%238d949d' stroke-width='2.5'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")] bg-[position:right_14px_center] bg-no-repeat pr-9",
      className,
    )}
    {...rest}
  >
    {children}
  </select>
))
NativeSelect.displayName = 'NativeSelect'

export function Field({ label, error, children, className }: { label: string; error?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <span className="label-caps">{label}</span>
      {children}
      {error ? <span className="text-xs text-danger">{error}</span> : null}
    </label>
  )
}

/* ---------- Segmented ---------- */

export function Segmented<T extends string | number>({
  value,
  onChange,
  options,
  className,
  size = 'md',
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: ReactNode }[]
  className?: string
  size?: 'sm' | 'md'
}) {
  return (
    <GlideTabs
      fullWidth
      size={size}
      value={String(value)}
      onChange={(next) => {
        const hit = options.find((o) => String(o.value) === next)
        if (hit) onChange(hit.value)
      }}
      items={options.map((o) => ({ id: String(o.value), label: o.label }))}
      className={cn('bg-ink/70', className)}
    />
  )
}

/* ---------- Dialog ---------- */

export function Dialog({
  open,
  onOpenChange,
  title,
  kicker,
  children,
  footer,
  width = 'max-w-lg',
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  title: string
  kicker?: string
  children: ReactNode
  footer?: ReactNode
  width?: string
}) {
  return (
    <RDialog.Root open={open} onOpenChange={onOpenChange}>
      <RDialog.Portal>
        <RDialog.Overlay className="fixed inset-0 z-50 bg-black/70 backdrop-blur-[3px] data-[state=open]:animate-[rise_.2s_ease-out]" />
        <RDialog.Content
          aria-describedby={undefined}
          className={cn(
            'panel grain fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] w-full animate-[sheet-up_.22s_cubic-bezier(.2,.8,.2,1)] flex-col overflow-hidden rounded-t-[24px] rounded-b-none border-x-0 border-t border-b-0 border-line shadow-[0_-24px_60px_-16px_color-mix(in_srgb,var(--color-black)_85%,transparent)] outline-none sm:inset-auto sm:top-1/2 sm:left-1/2 sm:max-h-[calc(100dvh-28px)] sm:w-[calc(100vw-28px)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:animate-none sm:rounded-[22px] sm:border sm:shadow-[0_40px_80px_-20px_color-mix(in_srgb,var(--color-black)_80%,transparent)]',
            width,
          )}
        >
          <div className="flex shrink-0 justify-center pt-2 sm:hidden" aria-hidden="true">
            <span className="h-1 w-10 rounded-full bg-line" />
          </div>
          <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line-soft px-4 pt-3 pb-3 sm:px-5 sm:pt-4 sm:pb-3.5">
            <div className="min-w-0">
              {kicker ? <div className="label-caps truncate !text-primary">{kicker}</div> : null}
              <RDialog.Title className="truncate font-display text-lg font-semibold tracking-wide text-white uppercase sm:text-xl">{title}</RDialog.Title>
            </div>
            <RDialog.Close asChild>
              <button className="-mr-2 grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl text-mute outline-none hover:bg-white/5 hover:text-white focus-visible:ring-2 focus-visible:ring-primary/60" aria-label="Close">
                <X className="size-5" />
              </button>
            </RDialog.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-y-contain px-4 py-3.5 sm:px-5 sm:py-4">{children}</div>
          {footer ? (
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-line-soft bg-ink/40 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5 sm:py-3">
              {footer}
            </div>
          ) : null}
        </RDialog.Content>
      </RDialog.Portal>
    </RDialog.Root>
  )
}

/* ---------- Plate avatar (a weight plate with initials) ---------- */

const plateTints: Record<Gender, [string, string]> = {
  male: ['var(--color-avatar-a)', 'var(--color-avatar-b)'],
  female: ['var(--color-avatar-c)', 'var(--color-avatar-d)'],
  other: ['var(--color-avatar-e)', 'var(--color-avatar-f)'],
}

export function PlateAvatar({ name, gender = 'male', size = 40, className }: { name: string; gender?: Gender; size?: number; className?: string }) {
  const [a, b] = plateTints[gender]
  return (
    <div
      className={cn('relative grid shrink-0 place-items-center rounded-full', className)}
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle at 50% 50%, var(--color-receipt-ink) 0 ${size * 0.09}px, ${b} ${size * 0.1}px ${size * 0.15}px, ${a} ${size * 0.16}px 100%)`,
        boxShadow: `inset 0 0 0 ${Math.max(2, size * 0.06)}px var(--color-coal), inset 0 0 0 ${Math.max(3, size * 0.09)}px color-mix(in srgb,var(--color-white) 7%,transparent), 0 1px 0 color-mix(in srgb,var(--color-white) 4%,transparent)`,
      }}
    >
      <span
        className="font-display leading-none font-semibold tracking-wide text-white/90"
        style={{ fontSize: Math.max(10, size * 0.34), textShadow: '0 1px 2px color-mix(in srgb,var(--color-black) 60%,transparent)' }}
      >
        {initials(name)}
      </span>
    </div>
  )
}

/* ---------- Status stamps ---------- */

const stampStyles: Record<string, string> = {
  paid: 'text-lime border-lime/30 bg-lime/[0.07]',
  due: 'text-amber border-amber/35 bg-amber/[0.07]',
  overdue: 'text-danger border-danger/40 bg-danger/[0.12]',
  active: 'text-lime border-lime/30 bg-lime/[0.07]',
  expiring: 'text-amber border-amber/35 bg-amber/[0.07]',
  expired: 'text-mute border-line bg-white/[0.03]',
  new: 'text-sky border-sky/30 bg-sky/[0.07]',
  archived: 'text-dim border-line bg-transparent',
  upcoming: 'text-sky border-sky/30 bg-sky/[0.07]',
}

export function Stamp({ status, children, className }: { status: FeeStatus | MemberStatus | 'upcoming'; children?: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 shrink-0 items-center gap-1.5 rounded-md border px-2 font-display text-[11px] leading-none font-medium tracking-[0.12em] whitespace-nowrap uppercase',
        stampStyles[status],
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current" />
      {children ?? status}
    </span>
  )
}

/* ---------- misc ---------- */

export function Skeleton({ className }: { className?: string }) {
  return <ShimmerBlock className={className} />
}

export function SectionTitle({ children, action, className }: { children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-2', className)}>
      <h2 className="flex min-w-0 items-center gap-2.5 truncate font-display text-[15px] font-semibold tracking-[0.1em] text-silver uppercase">
        <span className="h-3.5 w-1 shrink-0 rounded-full bg-primary" />
        <span className="truncate">{children}</span>
      </h2>
      {action ? <div className="flex max-w-full min-w-0 shrink-0 items-center">{action}</div> : null}
    </div>
  )
}

export function Empty({ icon, label, className }: { icon: ReactNode; label: string; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-3 py-10 text-center text-mute', className)}>
      <div className="knurl grid size-14 place-items-center rounded-2xl border border-line-soft bg-steel text-dim">{icon}</div>
      <div className="text-sm">{label}</div>
    </div>
  )
}
