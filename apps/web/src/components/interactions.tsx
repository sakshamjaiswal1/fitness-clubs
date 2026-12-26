import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  useVelocity,
} from 'framer-motion'
import { Check, Search, X } from 'lucide-react'
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from 'react'
import { cn } from '@/lib/utils'

/* ============================================================================
   1. TOGGLE SQUASH — The knob stretches as it slides, then lands round.
   ============================================================================ */

export interface SquashToggleProps {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
  disabled?: boolean
  size?: 'sm' | 'md'
  className?: string
}

export function SquashToggle({
  checked,
  onChange,
  label,
  disabled,
  size = 'md',
  className,
}: SquashToggleProps) {
  const reduce = useReducedMotion()
  const [pulseKey, setPulseKey] = useState(0)
  const travel = size === 'sm' ? 18 : 22

  const toggle = () => {
    if (disabled) return
    setPulseKey((k) => k + 1)
    onChange(!checked)
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={toggle}
      className={cn(
        'relative inline-flex shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50',
        size === 'sm' ? 'h-6 w-[42px]' : 'h-7 w-[50px]',
        checked
          ? 'bg-primary shadow-[0_0_16px_-4px_color-mix(in_srgb,var(--color-primary)_80%,transparent)]'
          : 'bg-iron ring-1 ring-line',
        className,
      )}
    >
      <motion.span
        key={pulseKey === 0 ? 'init' : undefined}
        initial={false}
        animate={
          reduce || pulseKey === 0
            ? { x: checked ? travel : 0, scaleX: 1, scaleY: 1 }
            : {
                x: checked ? travel : 0,
                scaleX: [1, 1.46, 0.92, 1],
                scaleY: [1, 0.84, 1.05, 1],
              }
        }
        whileTap={reduce ? undefined : { scaleX: 1.24, scaleY: 0.9 }}
        transition={{
          x: { type: 'spring', stiffness: 540, damping: 32 },
          scaleX: { duration: 0.34, times: [0, 0.36, 0.72, 1], ease: 'easeOut' },
          scaleY: { duration: 0.34, times: [0, 0.36, 0.72, 1], ease: 'easeOut' },
        }}
        style={{ transformOrigin: checked ? 'right center' : 'left center' }}
        className={cn(
          'block rounded-full bg-white shadow-[0_2px_6px_color-mix(in_srgb,var(--color-black)_45%,transparent)]',
          size === 'sm' ? 'size-4' : 'size-5',
        )}
      />
    </button>
  )
}

/* ============================================================================
   2. HOLD TO CONFIRM — Let go early and it drains back. Safer deletes.
   ============================================================================ */

export interface HoldToConfirmButtonProps {
  onConfirm: () => unknown | Promise<unknown>
  children: ReactNode
  holdingLabel?: ReactNode
  durationMs?: number
  disabled?: boolean
  variant?: 'danger' | 'outline' | 'ghost'
  size?: 'sm' | 'md' | 'icon'
  className?: string
  'aria-label'?: string
  title?: string
}

export function HoldToConfirmButton({
  onConfirm,
  children,
  holdingLabel,
  durationMs = 720,
  disabled,
  variant = 'danger',
  size = 'sm',
  className,
  'aria-label': ariaLabel,
  title,
}: HoldToConfirmButtonProps) {
  const reduce = useReducedMotion()
  const progress = useMotionValue(0)
  const scaleX = useTransform(progress, [0, 1], [0, 1])
  const [holding, setHolding] = useState(false)
  const [busy, setBusy] = useState(false)
  const rafRef = useRef<number | null>(null)
  const startRef = useRef<number>(0)
  const firedRef = useRef(false)
  const drainCtrlRef = useRef<ReturnType<typeof animate> | null>(null)

  const stopRaf = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
  }, [])

  const drainBack = useCallback(() => {
    stopRaf()
    setHolding(false)
    if (firedRef.current) return
    drainCtrlRef.current?.stop()
    drainCtrlRef.current = animate(progress, 0, {
      type: 'spring',
      stiffness: 340,
      damping: 30,
    })
  }, [progress, stopRaf])

  const startHold = useCallback(() => {
    if (disabled || busy) return
    drainCtrlRef.current?.stop()
    firedRef.current = false
    setHolding(true)
    startRef.current = performance.now() - progress.get() * durationMs

    const step = (now: number) => {
      const pct = Math.min(1, (now - startRef.current) / durationMs)
      progress.set(pct)
      if (pct >= 1) {
        stopRaf()
        firedRef.current = true
        setHolding(false)
        setBusy(true)
        Promise.resolve(onConfirm())
          .catch(() => {})
          .finally(() => {
            setBusy(false)
            progress.set(0)
            firedRef.current = false
          })
        return
      }
      rafRef.current = requestAnimationFrame(step)
    }
    rafRef.current = requestAnimationFrame(step)
  }, [busy, disabled, durationMs, onConfirm, progress, stopRaf])

  useEffect(() => () => {
    stopRaf()
    drainCtrlRef.current?.stop()
  }, [stopRaf])

  const variantCls =
    variant === 'danger'
      ? 'border border-danger/45 bg-danger/10 text-danger hover:bg-danger/15'
      : variant === 'outline'
        ? 'border border-line bg-steel/60 text-silver hover:border-danger/50 hover:text-white'
        : 'text-dim hover:bg-danger/10 hover:text-ember'

  const sizeCls =
    size === 'icon'
      ? 'h-10 w-10 rounded-xl justify-center'
      : size === 'md'
        ? 'h-10 px-4 text-sm gap-2 rounded-xl'
        : 'min-h-9 sm:min-h-0 h-9 px-3 text-[13px] gap-1.5 rounded-[10px]'

  return (
    <motion.button
      type="button"
      disabled={disabled || busy}
      aria-label={ariaLabel}
      title={title ?? 'Press and hold to confirm'}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.currentTarget.setPointerCapture?.(e.pointerId)
        startHold()
      }}
      onPointerUp={drainBack}
      onPointerCancel={drainBack}
      onLostPointerCapture={drainBack}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault()
          startHold()
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault()
          drainBack()
        }
      }}
      animate={holding && !reduce ? { scale: 0.97 } : { scale: 1 }}
      transition={{ type: 'spring', stiffness: 450, damping: 28 }}
      className={cn(
        'relative inline-flex shrink-0 cursor-pointer items-center justify-center overflow-hidden font-medium whitespace-nowrap select-none touch-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger disabled:cursor-not-allowed disabled:opacity-50',
        variantCls,
        sizeCls,
        className,
      )}
    >
      <motion.span
        aria-hidden="true"
        style={{ scaleX, transformOrigin: 'left center' }}
        className="pointer-events-none absolute inset-0 bg-danger/40"
      />
      <span className="relative z-10 inline-flex items-center gap-1.5">
        {holding && holdingLabel ? holdingLabel : children}
      </span>
    </motion.button>
  )
}

/* ============================================================================
   3. MAGNETIC BUTTON — Leans toward your cursor; the label leans further.
   ============================================================================ */

export interface MagneticButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'outline' | 'ghost' | 'subtle'
  size?: 'sm' | 'md' | 'lg'
  strength?: number
}

const magVariants = {
  primary:
    'bg-gradient-to-b from-accent-start to-primary-deep text-white shadow-[inset_0_1px_0_color-mix(in_srgb,var(--color-white)_22%,transparent),0_6px_18px_-6px_color-mix(in_srgb,var(--color-primary)_70%,transparent)] hover:brightness-110',
  outline: 'border border-line bg-steel/60 text-silver hover:border-hover-line hover:bg-iron hover:text-white',
  ghost: 'text-silver hover:bg-white/5 hover:text-white',
  subtle: 'bg-iron text-silver hover:bg-hover hover:text-white',
}

const magSizes = {
  sm: 'min-h-9 sm:min-h-0 h-9 px-3 text-[13px] gap-1.5 rounded-[10px]',
  md: 'h-10 px-4 text-sm gap-2 rounded-xl',
  lg: 'h-12 px-5 text-[15px] gap-2 rounded-xl',
}

export function MagneticButton({
  variant = 'primary',
  size = 'md',
  strength = 5.5,
  className,
  children,
  disabled,
  onPointerMove,
  onPointerLeave,
  ...rest
}: MagneticButtonProps) {
  const reduce = useReducedMotion()
  const rawX = useMotionValue(0)
  const rawY = useMotionValue(0)
  const outerX = useSpring(rawX, { stiffness: 320, damping: 20, mass: 0.45 })
  const outerY = useSpring(rawY, { stiffness: 320, damping: 20, mass: 0.45 })
  const innerX = useTransform(outerX, (v) => v * 0.85)
  const innerY = useTransform(outerY, (v) => v * 0.85)

  return (
    <motion.button
      type={rest.type ?? 'button'}
      disabled={disabled}
      style={reduce ? undefined : { x: outerX, y: outerY }}
      whileTap={reduce ? undefined : { scale: 0.97 }}
      onPointerMove={(e) => {
        onPointerMove?.(e)
        if (reduce || disabled || e.pointerType !== 'mouse') return
        const rect = e.currentTarget.getBoundingClientRect()
        const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2
        const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2
        rawX.set(nx * strength)
        rawY.set(ny * (strength * 0.72))
      }}
      onPointerLeave={(e) => {
        onPointerLeave?.(e)
        rawX.set(0)
        rawY.set(0)
      }}
      className={cn(
        'inline-flex shrink-0 cursor-pointer items-center justify-center font-medium whitespace-nowrap transition-[filter,background-color,border-color,color] duration-150 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50',
        magVariants[variant],
        magSizes[size],
        className,
      )}
      {...(rest as Record<string, unknown>)}
    >
      <motion.span
        style={reduce ? undefined : { x: innerX, y: innerY }}
        className="inline-flex min-w-0 items-center justify-center gap-2"
      >
        {children}
      </motion.span>
    </motion.button>
  )
}

/* ============================================================================
   4. TAB PILL GLIDE — The front edge moves first, the back catches up.
   ============================================================================ */

export interface GlideTabItem<T extends string> {
  id: T
  label: ReactNode
  badge?: ReactNode
}

export interface GlideTabsProps<T extends string> {
  items: readonly GlideTabItem<T>[]
  value: T
  onChange: (next: T) => void
  size?: 'sm' | 'md'
  fullWidth?: boolean
  tone?: 'primary' | 'lime'
  className?: string
}

export function GlideTabs<T extends string>({
  items,
  value,
  onChange,
  size = 'md',
  fullWidth = false,
  tone = 'primary',
  className,
}: GlideTabsProps<T>) {
  const reduce = useReducedMotion()
  const containerRef = useRef<HTMLDivElement>(null)
  const tabRefs = useRef<Map<T, HTMLButtonElement>>(new Map())
  const prevRectRef = useRef<{ left: number; width: number } | null>(null)
  const pillLeft = useMotionValue(0)
  const pillWidth = useMotionValue(0)
  const pillOpacity = useMotionValue(0)

  const syncPill = useCallback(
    (instant = false) => {
      const container = containerRef.current
      const el = tabRefs.current.get(value)
      if (!container || !el) return
      const nextLeft = el.offsetLeft
      const nextWidth = el.offsetWidth
      const prev = prevRectRef.current

      if (instant || !prev || reduce) {
        pillLeft.set(nextLeft)
        pillWidth.set(nextWidth)
        pillOpacity.set(1)
        prevRectRef.current = { left: nextLeft, width: nextWidth }
        return
      }

      const movingRight = nextLeft > prev.left
      const movingLeft = nextLeft < prev.left

      if (movingRight) {
        // Front (right) edge shoots ahead first, back (left) edge catches up
        const stretchWidth = Math.min(nextLeft + nextWidth - prev.left, Math.max(prev.width, nextWidth) * 1.48)
        animate(pillWidth, [prev.width, stretchWidth, nextWidth], {
          duration: 0.36,
          times: [0, 0.38, 1],
          ease: [0.22, 1, 0.36, 1],
        })
        animate(pillLeft, nextLeft, {
          type: 'spring',
          stiffness: 360,
          damping: 30,
          delay: 0.045,
        })
      } else if (movingLeft) {
        // Front (left) edge shoots ahead first, back (right) edge catches up
        const stretchWidth = Math.min(prev.left + prev.width - nextLeft, Math.max(prev.width, nextWidth) * 1.48)
        animate(pillLeft, nextLeft, {
          type: 'spring',
          stiffness: 560,
          damping: 34,
        })
        animate(pillWidth, [prev.width, stretchWidth, nextWidth], {
          duration: 0.36,
          times: [0, 0.38, 1],
          ease: [0.22, 1, 0.36, 1],
        })
      } else {
        animate(pillWidth, nextWidth, { type: 'spring', stiffness: 480, damping: 32 })
      }

      pillOpacity.set(1)
      prevRectRef.current = { left: nextLeft, width: nextWidth }
    },
    [pillLeft, pillOpacity, pillWidth, reduce, value],
  )

  useLayoutEffect(() => {
    syncPill(false)
  }, [syncPill])

  useEffect(() => {
    const el = containerRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => syncPill(true))
    ro.observe(el)
    return () => ro.disconnect()
  }, [syncPill])

  return (
    <div
      ref={containerRef}
      role="tablist"
      className={cn(
        'no-scrollbar relative flex min-w-0 max-w-full touch-pan-x items-center gap-1 overflow-x-auto rounded-xl border border-line-soft bg-coal p-1',
        fullWidth ? 'w-full' : 'w-full sm:inline-flex sm:w-auto',
        className,
      )}
    >
      <motion.span
        aria-hidden="true"
        style={{ left: pillLeft, width: pillWidth, opacity: pillOpacity }}
        className={cn(
          'pointer-events-none absolute top-1 bottom-1 rounded-[9px] bg-iron',
          tone === 'lime'
            ? 'shadow-[0_0_0_1px_color-mix(in_srgb,var(--color-lime)_50%,transparent)]'
            : 'shadow-[0_0_0_1px_color-mix(in_srgb,var(--color-primary)_55%,transparent)]',
        )}
      />
      {items.map((item) => {
        const active = item.id === value
        return (
          <button
            key={item.id}
            ref={(node) => {
              if (node) tabRefs.current.set(item.id, node)
              else tabRefs.current.delete(item.id)
            }}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={cn(
              'relative z-10 flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-[9px] font-medium whitespace-nowrap transition-colors duration-150',
              fullWidth && 'flex-1',
              size === 'sm' ? 'h-8 px-2.5 text-xs' : 'h-9 px-3 text-[12.5px] sm:px-3.5 sm:text-[13px]',
              active ? 'text-white' : 'text-mute hover:text-silver',
            )}
          >
            {item.label}
            {item.badge}
          </button>
        )
      })}
    </div>
  )
}

/* ============================================================================
   5. SKELETON HANDOFF — The shimmer itself reveals the content. No hard swap.
   ============================================================================ */

export function ShimmerBlock({ className }: { className?: string }) {
  return (
    <div className={cn('relative overflow-hidden rounded-xl bg-white/[0.04]', className)}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-1/2 animate-[shimmer-slide_1.5s_ease-in-out_infinite] bg-gradient-to-r from-transparent via-white/[0.08] to-transparent"
      />
    </div>
  )
}

function RevealSweep() {
  const [done, setDone] = useState(false)
  if (done) return null
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-[inherit]"
    >
      <motion.div
        initial={{ x: '-100%', opacity: 0.9 }}
        animate={{ x: '500%', opacity: 0 }}
        transition={{ duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
        onAnimationComplete={() => setDone(true)}
        className="h-full w-24 bg-gradient-to-r from-transparent via-white/[0.14] to-transparent blur-[2px]"
      />
    </div>
  )
}

export function SkeletonHandoff({
  loading,
  skeleton,
  children,
  className,
}: {
  loading: boolean
  skeleton: ReactNode
  children: ReactNode
  className?: string
}) {
  const reduce = useReducedMotion()

  return (
    <div className={cn('relative min-w-0 max-w-full', className)}>
      <AnimatePresence mode="wait" initial={false}>
        {loading ? (
          <motion.div
            key="skel"
            className="min-w-0"
            initial={{ opacity: 0.7 }}
            animate={{ opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, transition: { duration: 0.16 } }}
          >
            {skeleton}
          </motion.div>
        ) : (
          <motion.div
            key="content"
            className="relative min-w-0"
            initial={
              reduce
                ? { opacity: 0 }
                : { opacity: 0.35, clipPath: 'inset(0 100% 0 0 round 14px)' }
            }
            animate={
              reduce
                ? { opacity: 1 }
                : { opacity: 1, clipPath: 'inset(0 0% 0 0 round 0px)' }
            }
            transition={{ duration: 0.44, ease: [0.22, 1, 0.36, 1] }}
          >
            {children}
            {!reduce && <RevealSweep />}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/* ============================================================================
   6. BUTTON TO PROGRESS — The button becomes the bar, then turns back.
   ============================================================================ */

export interface ProgressButtonProps {
  onAction: () => unknown | Promise<unknown>
  children: ReactNode
  doneLabel?: string
  variant?: 'primary' | 'outline' | 'subtle'
  size?: 'sm' | 'md'
  disabled?: boolean
  className?: string
}

export function ProgressButton({
  onAction,
  children,
  doneLabel = 'Done',
  variant = 'outline',
  size = 'sm',
  disabled,
  className,
}: ProgressButtonProps) {
  const reduce = useReducedMotion()
  const [phase, setPhase] = useState<'idle' | 'working' | 'done'>('idle')
  const timerRef = useRef<number | null>(null)

  useEffect(() => () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current)
  }, [])

  const run = async () => {
    if (disabled || phase !== 'idle') return
    setPhase('working')
    try {
      await onAction()
      setPhase('done')
      timerRef.current = window.setTimeout(() => setPhase('idle'), 950)
    } catch {
      setPhase('idle')
    }
  }

  return (
    <motion.button
      type="button"
      layout={!reduce}
      disabled={disabled || phase === 'working'}
      onClick={() => void run()}
      transition={{ type: 'spring', stiffness: 460, damping: 32 }}
      className={cn(
        'relative inline-flex shrink-0 cursor-pointer items-center justify-center overflow-hidden font-medium whitespace-nowrap select-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60',
        size === 'sm' ? 'min-h-9 sm:min-h-0 h-9 px-3 text-[13px] rounded-[10px]' : 'h-10 px-4 text-sm rounded-xl',
        phase === 'working'
          ? 'border border-primary/45 bg-ink px-2.5'
          : phase === 'done'
            ? 'border border-lime/45 bg-lime/15 text-lime'
            : variant === 'primary'
              ? magVariants.primary
              : variant === 'subtle'
                ? magVariants.subtle
                : magVariants.outline,
        className,
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        {phase === 'working' ? (
          <motion.span
            key="bar"
            initial={{ opacity: 0, scaleX: 0.7 }}
            animate={{ opacity: 1, scaleX: 1 }}
            exit={{ opacity: 0, scaleX: 0.7 }}
            transition={{ duration: 0.18 }}
            className="relative flex h-2 w-16 overflow-hidden rounded-full bg-steel sm:w-20"
            aria-label="Working"
          >
            <motion.span
              initial={{ x: '-100%', width: '55%' }}
              animate={{ x: '200%' }}
              transition={{ repeat: Infinity, duration: 0.9, ease: 'easeInOut' }}
              className="h-full rounded-full bg-gradient-to-r from-primary-deep via-ember to-primary"
            />
          </motion.span>
        ) : phase === 'done' ? (
          <motion.span
            key="done"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85 }}
            className="inline-flex items-center gap-1.5 font-semibold"
          >
            <Check className="size-3.5" />
            {doneLabel}
          </motion.span>
        ) : (
          <motion.span
            key="idle"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="inline-flex items-center gap-1.5"
          >
            {children}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  )
}

/* ============================================================================
   7. ORIGIN-AWARE MENU — Grows directly from the button you clicked.
   ============================================================================ */

export interface OriginMenuItem {
  id: string
  label: string
  icon?: ReactNode
  danger?: boolean
  holdToConfirm?: boolean
  onSelect: () => unknown | Promise<unknown>
}

export interface OriginMenuProps {
  trigger: ReactNode
  items: OriginMenuItem[]
  align?: 'left' | 'right'
  side?: 'bottom' | 'top'
  triggerLabel?: string
  triggerClassName?: string
}

export function OriginMenu({
  trigger,
  items,
  align = 'right',
  side = 'bottom',
  triggerLabel = 'Open menu',
  triggerClassName,
}: OriginMenuProps) {
  const reduce = useReducedMotion()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const originClass =
    side === 'bottom'
      ? align === 'right'
        ? 'origin-top-right right-0 top-[calc(100%+6px)]'
        : 'origin-top-left left-0 top-[calc(100%+6px)]'
      : align === 'right'
        ? 'origin-bottom-right right-0 bottom-[calc(100%+6px)]'
        : 'origin-bottom-left left-0 bottom-[calc(100%+6px)]'

  return (
    <div ref={rootRef} className="relative inline-flex">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={triggerLabel}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border border-line bg-ink/85 text-silver backdrop-blur-sm transition-colors hover:border-hover-line hover:text-white',
          triggerClassName,
        )}
      >
        {trigger}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={
              reduce
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.78, y: side === 'bottom' ? -6 : 6 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              reduce
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.84, y: side === 'bottom' ? -4 : 4 }
            }
            transition={{ type: 'spring', stiffness: 520, damping: 32 }}
            className={cn(
              'panel absolute z-40 flex min-w-[184px] flex-col gap-1 border-line bg-coal/96 p-1.5 shadow-[0_18px_40px_-10px_color-mix(in_srgb,var(--color-black)_85%,transparent)] backdrop-blur-md',
              originClass,
            )}
          >
            {items.map((item) =>
              item.holdToConfirm ? (
                <HoldToConfirmButton
                  key={item.id}
                  variant="danger"
                  size="sm"
                  holdingLabel="Keep holding…"
                  className="w-full justify-start border-transparent bg-transparent hover:bg-danger/15"
                  onConfirm={async () => {
                    await item.onSelect()
                    setOpen(false)
                  }}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </HoldToConfirmButton>
              ) : (
                <button
                  key={item.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false)
                    void item.onSelect()
                  }}
                  className={cn(
                    'flex h-9 w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium transition-colors',
                    item.danger
                      ? 'text-danger hover:bg-danger/15'
                      : 'text-silver hover:bg-white/[0.06] hover:text-white',
                  )}
                >
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </button>
              ),
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/* ============================================================================
   8. SEARCH EXPAND — The icon unrolls into the field and slides aside.
   ============================================================================ */

export interface ExpandableSearchProps {
  value: string
  onChange: (next: string) => void
  placeholder?: string
  defaultExpanded?: boolean
  className?: string
}

export function ExpandableSearch({
  value,
  onChange,
  placeholder = 'Search…',
  defaultExpanded = false,
  className,
}: ExpandableSearchProps) {
  const reduce = useReducedMotion()
  const [focused, setFocused] = useState(defaultExpanded)
  const inputRef = useRef<HTMLInputElement>(null)
  const expanded = focused || value.length > 0

  return (
    <motion.div
      layout={!reduce}
      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
      className={cn(
        'relative flex h-11 min-w-0 max-w-full items-center overflow-hidden rounded-xl border transition-colors',
        expanded
          ? 'w-full border-primary/55 bg-ink shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-primary)_10%,transparent)] sm:w-72'
          : 'w-11 border-line bg-ink/75 hover:border-hover-line',
        className,
      )}
    >
      <motion.button
        type="button"
        aria-label={expanded ? 'Focus search' : 'Open search'}
        onClick={() => {
          setFocused(true)
          requestAnimationFrame(() => inputRef.current?.focus())
        }}
        animate={reduce ? undefined : { x: expanded ? 0 : 0 }}
        className="grid size-11 shrink-0 cursor-pointer place-items-center text-dim hover:text-white"
      >
        <Search className={cn('size-4 transition-colors', expanded && 'text-ember')} />
      </motion.button>

      <input
        ref={inputRef}
        value={value}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          if (!value.trim() && !defaultExpanded) setFocused(false)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            onChange('')
            if (!defaultExpanded) setFocused(false)
            inputRef.current?.blur()
          }
        }}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(
          'h-full min-w-0 flex-1 bg-transparent pr-9 text-[16px] text-white outline-none placeholder:text-dim sm:text-[14px]',
          !expanded && 'pointer-events-none opacity-0',
        )}
      />

      <AnimatePresence>
        {value.length > 0 && (
          <motion.button
            type="button"
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.7 }}
            onClick={() => {
              onChange('')
              inputRef.current?.focus()
            }}
            aria-label="Clear search"
            className="absolute right-1.5 grid size-8 cursor-pointer place-items-center rounded-lg text-mute hover:bg-white/5 hover:text-white"
          >
            <X className="size-3.5" />
          </motion.button>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

/* ============================================================================
   9. VELOCITY TILT — The bubble swings with how fast you drag.
   ============================================================================ */

export interface VelocityScrubberProps {
  value: number
  min: number
  max: number
  step?: number
  onChange: (next: number) => void
  formatBubble?: (v: number) => string
  ariaLabel: string
  className?: string
}

export function VelocityScrubber({
  value,
  min,
  max,
  step = 1,
  onChange,
  formatBubble,
  ariaLabel,
  className,
}: VelocityScrubberProps) {
  const reduce = useReducedMotion()
  const trackRef = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState(false)
  const dragX = useMotionValue(0)
  const velocity = useVelocity(dragX)
  const rawTilt = useTransform(velocity, [-1400, 0, 1400], [18, 0, -18])
  const tilt = useSpring(rawTilt, { stiffness: 340, damping: 18 })

  const span = Math.max(1, max - min)
  const pct = Math.max(0, Math.min(100, ((value - min) / span) * 100))

  const updateFromClientX = (clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect()
    if (!rect || rect.width <= 0) return
    const clampedX = Math.max(0, Math.min(rect.width, clientX - rect.left))
    dragX.set(clampedX)
    const raw = min + (clampedX / rect.width) * span
    const snapped = Math.round(raw / step) * step
    onChange(Math.max(min, Math.min(max, snapped)))
  }

  return (
    <div
      ref={trackRef}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId)
        setDragging(true)
        updateFromClientX(e.clientX)
      }}
      onPointerMove={(e) => {
        if (!dragging) return
        updateFromClientX(e.clientX)
      }}
      onPointerUp={() => setDragging(false)}
      onPointerCancel={() => setDragging(false)}
      className={cn(
        'relative flex h-7 min-w-0 flex-1 cursor-pointer items-center select-none touch-none',
        className,
      )}
    >
      {/* Hidden native range for full keyboard accessibility */}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={ariaLabel}
        onChange={(e) => onChange(Number(e.target.value))}
        className="sr-only"
      />

      {/* Track */}
      <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-steel">
        <div
          className="h-full rounded-full bg-gradient-to-r from-primary-deep to-ember"
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Thumb + Velocity-Tilting Floating Bubble */}
      <div
        className="pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
        style={{ left: `${pct}%` }}
      >
        <AnimatePresence>
          {dragging && (
            <motion.div
              initial={{ opacity: 0, scale: 0.72, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.75, y: 4 }}
              transition={{ type: 'spring', stiffness: 460, damping: 28 }}
              style={reduce ? undefined : { rotate: tilt, transformOrigin: 'bottom center' }}
              className="num absolute -top-10 left-1/2 -translate-x-1/2 rounded-lg border border-primary/60 bg-coal px-2 py-1 font-mono text-[11px] font-bold whitespace-nowrap text-white shadow-[0_8px_20px_color-mix(in_srgb,var(--color-black)_75%,transparent)]"
            >
              {formatBubble ? formatBubble(value) : `${value}%`}
            </motion.div>
          )}
        </AnimatePresence>

        <motion.span
          animate={{ scale: dragging ? 1.22 : 1 }}
          transition={{ type: 'spring', stiffness: 520, damping: 28 }}
          className="block size-3.5 rounded-full border-2 border-white bg-primary shadow-[0_0_10px_color-mix(in_srgb,var(--color-primary)_80%,transparent)]"
        />
      </div>
    </div>
  )
}

/* ============================================================================
   10. LIQUID HEART — Fills like a glass, sloshes, then settles.
   ============================================================================ */

export interface LiquidHeartProps {
  active: boolean
  onToggle: () => void
  label?: string
  className?: string
}

const HEART_PATH =
  'M12 20.6C11.7 20.6 11.4 20.5 11.2 20.3C6.1 15.8 3 12.6 3 8.8C3 5.9 5.3 3.7 8.1 3.7C9.8 3.7 11.3 4.6 12 5.9C12.7 4.6 14.2 3.7 15.9 3.7C18.7 3.7 21 5.9 21 8.8C21 12.6 17.9 15.8 12.8 20.3C12.6 20.5 12.3 20.6 12 20.6Z'

export function LiquidHeart({ active, onToggle, label = 'Toggle favorite', className }: LiquidHeartProps) {
  const reduce = useReducedMotion()
  const clipId = useId()
  const [sloshKey, setSloshKey] = useState(0)

  return (
    <motion.button
      type="button"
      aria-pressed={active}
      aria-label={label}
      title={label}
      onClick={() => {
        if (!active) setSloshKey((k) => k + 1)
        onToggle()
      }}
      whileTap={reduce ? undefined : { scale: 0.88 }}
      animate={active && !reduce && sloshKey > 0 ? { scale: [1, 1.24, 0.94, 1] } : { scale: 1 }}
      transition={{ duration: 0.42, ease: 'easeOut' }}
      className={cn(
        'relative grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg border backdrop-blur-sm transition-colors',
        active
          ? 'border-primary/60 bg-primary/15 text-primary'
          : 'border-line bg-ink/85 text-silver hover:border-hover-line hover:text-white',
        className,
      )}
    >
      <svg viewBox="0 0 24 24" className="size-4 overflow-visible" aria-hidden="true">
        <defs>
          <clipPath id={clipId}>
            <path d={HEART_PATH} />
          </clipPath>
        </defs>

        {/* Liquid fill inside clipped heart */}
        <g clipPath={`url(#${clipId})`}>
          <motion.g
            initial={false}
            animate={{ y: active ? -2 : 22 }}
            transition={
              reduce
                ? { duration: 0.15 }
                : { duration: 0.56, ease: [0.22, 1, 0.36, 1] }
            }
          >
            {/* Sinusoidal sloshing wave top + full body */}
            <motion.path
              key={`wave-${sloshKey}`}
              d="M -24 4 Q -18 1, -12 4 T 0 4 T 12 4 T 24 4 T 36 4 T 48 4 L 48 26 L -24 26 Z"
              fill="var(--color-primary)"
              initial={false}
              animate={
                active && !reduce
                  ? {
                      x: [0, -18, 6, -10, -4],
                      y: [0, -1.5, 0.8, -0.3, 0],
                    }
                  : { x: 0, y: 0 }
              }
              transition={{
                duration: 0.85,
                times: [0, 0.28, 0.54, 0.78, 1],
                ease: 'easeInOut',
              }}
            />
          </motion.g>
        </g>

        {/* Crisp heart stroke outline */}
        <path
          d={HEART_PATH}
          fill="none"
          stroke={active ? 'var(--color-ember)' : 'currentColor'}
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </motion.button>
  )
}
