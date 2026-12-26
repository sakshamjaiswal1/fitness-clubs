import { useAuth } from '@clubs/auth/src/context'
import client from '#client'
import * as RDialog from '@radix-ui/react-dialog'
import {
  DoorOpen,
  Dumbbell,
  Globe,
  IndianRupee,
  LayoutGrid,
  LogOut,
  Menu,
  Search,
  Settings,
  Sparkles,
  Users,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { supabase } from '@clubs/api/src/supabase'
import { CommandPalette } from '@/components/CommandPalette'
import { useDues, useLeads, useTodayAttendance } from '@/lib/queries'
import { cn } from '@/lib/utils'

const nav = [
  { to: '/admin', label: 'Dashboard', icon: LayoutGrid, end: true },
  { to: '/admin/leads', label: 'Leads', icon: Sparkles, badge: 'leads' as const },
  { to: '/admin/members', label: 'Members', icon: Users },
  { to: '/admin/fees', label: 'Fees', icon: IndianRupee, badge: 'overdue' as const },
  { to: '/admin/check-in', label: 'Check-in', icon: DoorOpen, badge: 'floor' as const },
  { to: '/admin/programs', label: 'Programs', icon: Dumbbell },
  { to: '/admin/website', label: 'Website', icon: Globe, ownerOnly: true },
  { ownerOnly: true, to: '/admin/settings', label: 'Settings', icon: Settings },
]

function Wordmark({ compact }: { compact?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <img src={`/${client.logo}`} alt="" className={cn('w-auto shrink-0', compact ? 'h-7' : 'h-8')} />
      <div className="min-w-0 leading-none">
        <div
          className={cn(
            'truncate font-display font-bold tracking-wide text-chrome uppercase',
            compact ? 'text-lg' : 'text-xl',
          )}
        >
          {client.shortName}
        </div>
        {!compact && (
          <div className="mt-1 font-display text-[10px] tracking-[0.32em] text-primary uppercase">Admin</div>
        )}
      </div>
    </div>
  )
}

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  const { owner } = useAuth()
  const { data: dues } = useDues()
  const { data: today } = useTodayAttendance()
  const { data: leads } = useLeads()
  const overdue = dues?.filter((d) => d.fee_status === 'overdue' && !d.members.archived).length ?? 0
  const floor = today?.filter((a) => !a.check_out).length ?? 0
  const newLeads = leads?.filter((l) => l.status === 'new').length ?? 0

  return (
    <nav className="flex flex-col gap-1">
      {nav
        .filter((item) => owner || !item.ownerOnly)
        .map(({ to, label, icon: Icon, end, badge }) => {
          const count = badge === 'overdue' ? overdue : badge === 'floor' ? floor : badge === 'leads' ? newLeads : 0
          return (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  'group relative flex h-11 items-center gap-3 rounded-xl px-3 text-[14px] font-medium transition-colors',
                  isActive
                    ? 'bg-gradient-to-r from-primary/[0.16] to-transparent text-white'
                    : 'text-mute hover:bg-white/[0.035] hover:text-silver',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={cn(
                      'absolute top-2.5 bottom-2.5 left-0 w-[3px] rounded-r-full transition-all',
                      isActive
                        ? 'bg-primary shadow-[0_0_12px_color-mix(in_srgb,var(--color-primary)_90%,transparent)]'
                        : 'bg-transparent',
                    )}
                  />
                  <Icon
                    className={cn('size-[18px] shrink-0', isActive ? 'text-primary' : 'text-dim group-hover:text-mute')}
                  />
                  <span className="flex-1 truncate">{label}</span>
                  {count > 0 && (
                    <span
                      className={cn(
                        'num grid h-5 min-w-5 place-items-center rounded-md px-1.5 font-mono text-[11px]',
                        badge === 'overdue'
                          ? 'bg-primary/20 text-ember'
                          : badge === 'leads'
                            ? 'bg-sky/15 text-sky'
                            : 'bg-lime/15 text-lime',
                      )}
                    >
                      {count}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          )
        })}
    </nav>
  )
}

function SignOut() {
  return (
    <button
      onClick={() => supabase.auth.signOut()}
      className="flex h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-[14px] font-medium text-mute transition-colors hover:bg-white/[0.035] hover:text-silver"
    >
      <LogOut className="size-[18px] text-dim" />
      Sign out
    </button>
  )
}

const mobileTabs = [
  { to: '/admin', label: 'Home', icon: LayoutGrid, end: true },
  { to: '/admin/check-in', label: 'Check-in', icon: DoorOpen, badge: 'floor' as const },
  { to: '/admin/members', label: 'Members', icon: Users },
  { to: '/admin/fees', label: 'Fees', icon: IndianRupee, badge: 'overdue' as const },
  { to: '/admin/programs', label: 'Programs', icon: Dumbbell },
]

function MobileBottomNav() {
  const { data: dues } = useDues()
  const { data: today } = useTodayAttendance()
  const overdue = dues?.filter((d) => d.fee_status === 'overdue' && !d.members.archived).length ?? 0
  const floor = today?.filter((a) => !a.check_out).length ?? 0

  return (
    <nav
      aria-label="Primary mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line-soft bg-coal/95 backdrop-blur-md lg:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="mx-auto grid h-16 max-w-lg grid-cols-5 items-center px-1">
        {mobileTabs.map(({ to, label, icon: Icon, end, badge }) => {
          const count = badge === 'overdue' ? overdue : badge === 'floor' ? floor : 0
          return (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'relative flex h-full flex-col items-center justify-center gap-1 rounded-xl px-1 text-[10.5px] font-medium transition-colors',
                  isActive ? 'text-white' : 'text-mute active:text-silver',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={cn(
                      'relative grid size-8 place-items-center rounded-xl transition-colors',
                      isActive ? 'bg-primary/20 text-primary' : 'text-dim',
                    )}
                  >
                    <Icon className="size-[19px]" />
                    {count > 0 && (
                      <span
                        className={cn(
                          'num absolute -top-1 -right-1.5 grid h-4 min-w-4 place-items-center rounded-full px-1 font-mono text-[9.5px] font-bold',
                          badge === 'overdue' ? 'bg-primary text-white' : 'bg-lime text-ink',
                        )}
                      >
                        {count > 99 ? '99+' : count}
                      </span>
                    )}
                  </span>
                  <span className={cn('truncate leading-none', isActive ? 'font-semibold text-white' : 'text-mute')}>
                    {label}
                  </span>
                </>
              )}
            </NavLink>
          )
        })}
      </div>
    </nav>
  )
}

export default function AppShell() {
  const [open, setOpen] = useState(false)
  const [cmdOpen, setCmdOpen] = useState(false)
  const { pathname } = useLocation()
  const { data: leads } = useLeads()
  const newLeads = leads?.filter((l) => l.status === 'new').length ?? 0

  return (
    <div className="flex h-full w-full max-w-full overflow-x-clip">
      {/* desktop rail */}
      <aside className="grain knurl hidden w-[248px] shrink-0 flex-col border-r border-line-soft bg-coal lg:flex">
        <div className="flex h-[72px] items-center px-5">
          <Wordmark />
        </div>
        <div className="mx-5 h-px bg-gradient-to-r from-line via-line to-transparent" />
        <div className="px-3 pt-3">
          <button
            type="button"
            onClick={() => setCmdOpen(true)}
            className="flex h-10 w-full cursor-pointer items-center gap-2.5 rounded-xl border border-line-soft bg-ink/70 px-3 text-[13px] text-mute transition-colors hover:border-hover-line hover:text-silver"
          >
            <Search className="size-3.5 text-dim" />
            <span className="flex-1 text-left">Quick search…</span>
            <kbd className="rounded bg-steel px-1.5 py-0.5 font-mono text-[10px] text-dim">⌘K</kbd>
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col justify-between overflow-y-auto p-3">
          <NavItems />
          <SignOut />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col overflow-x-clip">
        {/* mobile bar */}
        <header
          className="shrink-0 border-b border-line-soft bg-coal/92 backdrop-blur-md lg:hidden"
          style={{ paddingTop: 'env(safe-area-inset-top)' }}
        >
          <div className="flex h-14 min-w-0 items-center justify-between gap-2 px-3">
          <Wordmark compact />
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="grid size-10 cursor-pointer place-items-center rounded-xl text-silver hover:bg-white/5"
              aria-label="Quick search"
            >
              <Search className="size-4" />
            </button>
            <RDialog.Root open={open} onOpenChange={setOpen}>
              <RDialog.Trigger asChild>
                <button
                  className="relative grid size-10 cursor-pointer place-items-center rounded-xl text-silver hover:bg-white/5"
                  aria-label="More menu"
                >
                  <Menu className="size-5" />
                  {newLeads > 0 && (
                    <span className="absolute top-2 right-2 size-2 rounded-full bg-sky ring-2 ring-coal" />
                  )}
                </button>
              </RDialog.Trigger>
              <RDialog.Portal>
                <RDialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px]" />
                <RDialog.Content
                  aria-describedby={undefined}
                  className="grain knurl fixed inset-y-0 left-0 z-50 flex w-[min(280px,86vw)] flex-col border-r border-line bg-coal outline-none"
                >
                  <RDialog.Title className="sr-only">Menu</RDialog.Title>
                  <div className="flex h-14 shrink-0 items-center justify-between px-3">
                    <Wordmark compact />
                    <RDialog.Close asChild>
                      <button
                        className="grid size-10 cursor-pointer place-items-center rounded-xl text-mute hover:bg-white/5"
                        aria-label="Close"
                      >
                        <X className="size-5" />
                      </button>
                    </RDialog.Close>
                  </div>
                  <div className="flex min-h-0 flex-1 flex-col justify-between gap-4 overflow-x-hidden overflow-y-auto p-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
                    <NavItems onNavigate={() => setOpen(false)} />
                    <SignOut />
                  </div>
                </RDialog.Content>
              </RDialog.Portal>
            </RDialog.Root>
          </div>
          </div>
        </header>

        <main key={pathname} className="min-h-0 w-full min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-y-contain">
          <div className="mx-auto w-full min-w-0 max-w-[1400px] px-3 pt-3.5 pb-[calc(5.25rem+env(safe-area-inset-bottom))] sm:px-5 sm:pt-6 lg:px-8 lg:py-7">
            <Outlet />
          </div>
        </main>
        <MobileBottomNav />
      </div>
      <CommandPalette open={cmdOpen} onOpenChange={setCmdOpen} />
    </div>
  )
}

export function PageHeader({ kicker, title, actions }: { kicker: string; title: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between sm:gap-x-4">
      <div className="min-w-0">
        <div className="label-caps truncate !text-primary">{kicker}</div>
        <h1 className="mt-1 truncate font-display text-[25px] leading-none font-bold tracking-wide text-chrome uppercase sm:text-[34px]">
          {title}
        </h1>
      </div>
      {actions ? <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">{actions}</div> : null}
    </div>
  )
}
