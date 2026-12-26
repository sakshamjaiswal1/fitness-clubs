import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import * as RDialog from '@radix-ui/react-dialog'
import {
  DoorOpen,
  Dumbbell,
  Globe,
  IndianRupee,
  LayoutGrid,
  QrCode,
  Search,
  Settings,
  Sparkles,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { useAuth } from '@clubs/auth/src/context'
import { PlateAvatar, Stamp } from '@/components/ui'
import { useLeads, useMembers } from '@/lib/queries'
import { memberCode } from '@/lib/format'

export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [q, setQ] = useState('')
  const navigate = useNavigate()
  const { owner } = useAuth()
  const members = useMembers()
  const leads = useLeads()

  const handleOpenChange = (next: boolean) => {
    if (next) setQ('')
    onOpenChange(next)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (!open) setQ('')
        onOpenChange(!open)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onOpenChange])

  const go = (to: string) => {
    handleOpenChange(false)
    navigate(to)
  }

  const needle = q.trim().toLowerCase()

  const actions = useMemo(() => {
    const base = [
      { label: 'Dashboard', hint: 'KPIs & collections', to: '/admin', icon: LayoutGrid },
      { label: 'QR & Desk Check-in', hint: 'Scan member pass or search', to: '/admin/check-in?m=qr', icon: QrCode },
      { label: 'Check-in Floor', hint: 'See who is in gym now', to: '/admin/check-in', icon: DoorOpen },
      { label: 'Leads & Free Trials', hint: 'Website & walk-in enquiries', to: '/admin/leads', icon: Sparkles },
      { label: 'Members Directory', hint: 'Search & manage roll', to: '/admin/members', icon: Users },
      { label: 'Fees & Dues', hint: 'Overdue bills, payments & profit', to: '/admin/fees', icon: IndianRupee },
      { label: 'Workout & Diet Programs', hint: 'Templates & trainers', to: '/admin/programs', icon: Dumbbell },
    ]
    if (owner) {
      base.push(
        { label: 'Website Editor', hint: 'Edit 3D sections & publish', to: '/admin/website', icon: Globe },
        { label: 'Club Settings', hint: 'Plans, UPI, staff accounts', to: '/admin/settings', icon: Settings },
      )
    }
    return base.filter((a) => !needle || a.label.toLowerCase().includes(needle) || a.hint.toLowerCase().includes(needle))
  }, [needle, owner])

  const matchedMembers = useMemo(() => {
    if (!needle) return []
    const digits = needle.replace(/\D/g, '')
    return (members.data ?? [])
      .filter(
        (m) =>
          m.full_name.toLowerCase().includes(needle) ||
          (digits.length >= 3 && m.phone.includes(digits)) ||
          memberCode(m.member_no).toLowerCase().includes(needle),
      )
      .slice(0, 6)
  }, [members.data, needle])

  const matchedLeads = useMemo(() => {
    if (!needle) return []
    return (leads.data ?? [])
      .filter((l) => l.full_name.toLowerCase().includes(needle) || l.phone.includes(needle))
      .slice(0, 4)
  }, [leads.data, needle])

  return (
    <RDialog.Root open={open} onOpenChange={handleOpenChange}>
      <RDialog.Portal>
        <RDialog.Overlay className="fixed inset-0 z-50 bg-black/70 backdrop-blur-[3px]" />
        <RDialog.Content
          aria-describedby={undefined}
          className="panel grain fixed top-[12%] left-1/2 z-50 flex max-h-[75dvh] w-[min(600px,calc(100vw-24px))] -translate-x-1/2 flex-col overflow-hidden border-line shadow-[0_40px_90px_-20px_color-mix(in_srgb,var(--color-black)_85%,transparent)] outline-none"
        >
          <RDialog.Title className="sr-only">Quick command search</RDialog.Title>
          <div className="flex items-center gap-3 border-b border-line-soft px-4 py-3">
            <Search className="size-4 shrink-0 text-primary" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Jump to member, lead, QR scan, or page..."
              className="h-9 min-w-0 flex-1 bg-transparent text-[15px] text-white outline-none placeholder:text-dim"
            />
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="grid size-8 cursor-pointer place-items-center rounded-lg text-mute hover:bg-white/5 hover:text-white"
              aria-label="Close search"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto p-2.5">
            {matchedMembers.length > 0 && (
              <div className="mb-3">
                <div className="label-caps px-2.5 pb-1.5">Members</div>
                <div className="flex flex-col gap-0.5">
                  {matchedMembers.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => go(`/admin/members/${m.id}`)}
                      className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-white/[0.05]"
                    >
                      <PlateAvatar name={m.full_name} gender={m.gender} size={32} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[14px] font-medium text-white">{m.full_name}</div>
                        <div className="truncate font-mono text-[11px] text-dim">
                          {memberCode(m.member_no)} · {m.phone}
                        </div>
                      </div>
                      <Stamp status={m.status === 'new' ? 'new' : m.status}>{m.status}</Stamp>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {matchedLeads.length > 0 && (
              <div className="mb-3">
                <div className="label-caps px-2.5 pb-1.5">Leads</div>
                <div className="flex flex-col gap-0.5">
                  {matchedLeads.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => go('/admin/leads')}
                      className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-white/[0.05]"
                    >
                      <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/15 text-ember">
                        <UserPlus className="size-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[14px] font-medium text-white">{l.full_name}</div>
                        <div className="truncate font-mono text-[11px] text-dim">
                          {l.phone} · {l.status.replace('_', ' ')}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <div className="label-caps px-2.5 pb-1.5">Quick Jump</div>
              <div className="flex flex-col gap-0.5">
                {actions.map(({ label, hint, to, icon: Icon }) => (
                  <button
                    key={to}
                    type="button"
                    onClick={() => go(to)}
                    className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-white/[0.05]"
                  >
                    <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-ink/80 text-silver">
                      <Icon className="size-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13.5px] font-medium text-white">{label}</div>
                      <div className="truncate text-[11.5px] text-dim">{hint}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-line-soft bg-ink/50 px-4 py-2 text-[11px] text-dim">
            <span>Tip: Search by name, phone, or member code</span>
            <span className="font-mono">ESC to close</span>
          </div>
        </RDialog.Content>
      </RDialog.Portal>
    </RDialog.Root>
  )
}
