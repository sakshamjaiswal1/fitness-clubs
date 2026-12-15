import { useAuth } from '@clubs/auth/src/access'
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

export default function AppShell() {
  const [open, setOpen] = useState(false)
  const [cmdOpen, setCmdOpen] = useState(false)
  const { pathname } = useLocation()

  return (
    <div className="flex h-full">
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

      <div className="flex min-w-0 flex-1 flex-col">
        {/* mobile bar */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-line-soft bg-coal/90 px-3 backdrop-blur lg:hidden">
          <Wordmark compact />
          <div className="flex items-center gap-1">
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
                className="grid size-10 cursor-pointer place-items-center rounded-xl text-silver hover:bg-white/5"
                aria-label="Menu"
              >
                <Menu className="size-5" />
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
                <div className="flex min-h-0 flex-1 flex-col justify-between gap-4 overflow-y-auto p-3">
                  <NavItems onNavigate={() => setOpen(false)} />
                  <SignOut />
                </div>
              </RDialog.Content>
            </RDialog.Portal>
          </RDialog.Root>
          </div>
        </header>

        <main key={pathname} className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[1400px] px-3 py-4 sm:px-5 sm:py-6 lg:px-8 lg:py-7">
            <Outlet />
          </div>
        </main>
      </div>
      <CommandPalette open={cmdOpen} onOpenChange={setCmdOpen} />
    </div>
  )
}

export function PageHeader({ kicker, title, actions }: { kicker: string; title: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-3 sm:mb-6">
      <div className="min-w-0">
        <div className="label-caps !text-primary">{kicker}</div>
        <h1 className="mt-1 truncate font-display text-[28px] leading-none font-bold tracking-wide text-chrome uppercase sm:text-[34px]">
          {title}
        </h1>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  )
}
