import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Download, Phone, Plus, Sparkles, Trash2, UserCheck } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@clubs/auth/src/context'
import { PageHeader } from '@/components/AppShell'
import { Button, Dialog, Empty, Field, Input, NativeSelect, Skeleton, Stamp, Textarea } from '@/components/ui'
import { ExpandableSearch, HoldToConfirmButton, MagneticButton, SkeletonHandoff } from '@/components/interactions'
import { MessageButtons } from '@/components/MessageButtons'
import { downloadCsv } from '@/lib/export'
import { fmtDate, todayISO } from '@/lib/format'
import { trialInviteText } from '@/lib/messaging'
import { useConvertLead, useDeleteLead, useLeads, useSaveLead, useSettings } from '@/lib/queries'
import { normalizeIndianPhone, validateLeadPayload } from '@/lib/validation'
import type { FitnessGoal } from '@config/fitnessMath'
import type { Lead, LeadSource, LeadStatus, PreferredSlot } from '@/lib/types'
import { cn } from '@/lib/utils'

const PIPELINE: { id: 'all' | LeadStatus; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'new', label: 'New' },
  { id: 'contacted', label: 'Contacted' },
  { id: 'trial_booked', label: 'Trial Booked' },
  { id: 'visited', label: 'Visited' },
  { id: 'converted', label: 'Converted' },
  { id: 'lost', label: 'Lost' },
]

const STATUS_STAMP: Record<LeadStatus, 'new' | 'upcoming' | 'due' | 'active' | 'archived' | 'expired'> = {
  new: 'new',
  contacted: 'upcoming',
  trial_booked: 'due',
  visited: 'due',
  converted: 'active',
  lost: 'archived',
}

export default function Leads() {
  const { owner } = useAuth()
  const navigate = useNavigate()
  const leads = useLeads()
  const settings = useSettings()
  const save = useSaveLead()
  const del = useDeleteLead()
  const convert = useConvertLead()

  const [tab, setTab] = useState<'all' | LeadStatus>('all')
  const [q, setQ] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Lead | null>(null)
  const [form, setForm] = useState({
    full_name: '',
    phone: '',
    goal: 'fat_loss' as FitnessGoal,
    preferred_slot: 'evening' as PreferredSlot,
    interested_plan: '',
    source: 'walk_in' as LeadSource,
    status: 'new' as LeadStatus,
    follow_up_on: '',
    notes: '',
  })

  const list = useMemo(() => leads.data ?? [], [leads.data])
  const today = todayISO()

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: list.length }
    for (const l of list) map[l.status] = (map[l.status] ?? 0) + 1
    return map
  }, [list])

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return list.filter((l) => {
      if (tab !== 'all' && l.status !== tab) return false
      if (!needle) return true
      return (
        l.full_name.toLowerCase().includes(needle) ||
        l.phone.includes(needle) ||
        (l.interested_plan ?? '').toLowerCase().includes(needle)
      )
    })
  }, [list, tab, q])

  const openNew = () => {
    setEditing(null)
    setForm({
      full_name: '',
      phone: '',
      goal: 'fat_loss',
      preferred_slot: 'evening',
      interested_plan: '',
      source: 'walk_in',
      status: 'new',
      follow_up_on: today,
      notes: '',
    })
    setDialogOpen(true)
  }

  const openEdit = (l: Lead) => {
    setEditing(l)
    setForm({
      full_name: l.full_name,
      phone: l.phone,
      goal: l.goal,
      preferred_slot: l.preferred_slot,
      interested_plan: l.interested_plan ?? '',
      source: l.source,
      status: l.status,
      follow_up_on: l.follow_up_on ?? '',
      notes: l.notes ?? '',
    })
    setDialogOpen(true)
  }

  const submit = async () => {
    const err = validateLeadPayload({
      full_name: form.full_name,
      phone: form.phone,
      notes: form.notes,
    })
    if (err) {
      toast.error(err)
      return
    }
    try {
      await save.mutateAsync({
        id: editing?.id,
        values: {
          full_name: form.full_name.trim().replace(/\s+/g, ' '),
          phone: normalizeIndianPhone(form.phone),
          goal: form.goal,
          preferred_slot: form.preferred_slot,
          interested_plan: form.interested_plan.trim() || null,
          source: form.source,
          status: form.status,
          follow_up_on: form.follow_up_on || null,
          notes: form.notes.trim() || null,
        },
      })
      toast.success(editing ? 'Lead updated' : 'Lead added')
      setDialogOpen(false)
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  const handleConvert = async (l: Lead) => {
    try {
      const res = await convert.mutateAsync({ leadId: l.id })
      toast.success(`${l.full_name} converted to Member!`)
      navigate(`/admin/members/${res.member_id}?start=1`)
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  const exportCsv = () => {
    downloadCsv(
      `leads-${today}.csv`,
      ['Name', 'Phone', 'Goal', 'Preferred Slot', 'Plan Interest', 'Source', 'Status', 'Follow-Up', 'Notes', 'Created'],
      filtered.map((l) => [
        l.full_name,
        l.phone,
        l.goal,
        l.preferred_slot,
        l.interested_plan ?? '',
        l.source,
        l.status,
        l.follow_up_on ?? '',
        l.notes ?? '',
        l.created_at.slice(0, 10),
      ]),
    )
    toast.success(`Exported ${filtered.length} leads`)
  }

  return (
    <>
      <PageHeader
        kicker={`${counts.new ?? 0} new trials`}
        title="Leads & Trials"
        actions={
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
            <Button variant="outline" className="w-full sm:w-auto" onClick={exportCsv} disabled={filtered.length === 0}>
              <Download className="size-4" />
              Export CSV
            </Button>
            <MagneticButton className="w-full sm:w-auto" onClick={openNew}>
              <Plus className="size-4" />
              Add Walk-In
            </MagneticButton>
          </div>
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <ExpandableSearch value={q} onChange={setQ} placeholder="Search name, phone or plan" className="lg:shrink-0" />
        <div className="no-scrollbar -mx-3 flex min-w-0 touch-pan-x gap-1.5 overflow-x-auto px-3 pb-1 lg:mx-0 lg:px-0 lg:pb-0">
          {PIPELINE.map((p) => {
            const on = p.id === tab
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setTab(p.id)}
                className={cn(
                  'flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-xl border px-3.5 text-[13px] font-medium transition-colors',
                  on ? 'border-primary/60 bg-primary/[0.1] text-white' : 'border-line-soft bg-coal text-mute hover:text-silver',
                )}
              >
                {p.label}
                <span className={cn('num font-mono text-[11px]', on ? 'text-ember' : 'text-dim')}>
                  {counts[p.id] ?? 0}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="panel mt-4 overflow-hidden">
        <SkeletonHandoff
          loading={leads.isLoading}
          skeleton={
            <div className="flex flex-col gap-2 p-4">
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} className="h-20" />
              ))}
            </div>
          }
        >
        {filtered.length === 0 ? (
          <Empty icon={<Sparkles className="size-5" />} label="No leads in this stage yet" className="py-16" />
        ) : (
          <ul className="divide-y divide-line-soft">
            {filtered.map((l) => {
              const dueFollowUp = !!l.follow_up_on && l.follow_up_on <= today && l.status !== 'converted' && l.status !== 'lost'
              return (
                <li key={l.id} className="flex flex-col gap-3 px-4 py-3.5 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(l)}
                        className="cursor-pointer truncate text-left text-[15px] font-semibold text-white hover:text-ember"
                      >
                        {l.full_name}
                      </button>
                      <Stamp status={STATUS_STAMP[l.status]}>{l.status.replace('_', ' ')}</Stamp>
                      <span className="rounded-md bg-ink px-2 py-0.5 font-mono text-[11px] text-mute uppercase">
                        {l.source.replace('_', ' ')}
                      </span>
                      {dueFollowUp && <Stamp status="overdue">Follow-up due</Stamp>}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-mute">
                      <a href={`tel:${l.phone}`} className="inline-flex items-center gap-1 hover:text-white">
                        <Phone className="size-3" /> {l.phone}
                      </a>
                      <span>Goal: {l.goal.replace('_', ' ')}</span>
                      <span>Slot: {l.preferred_slot}</span>
                      {l.interested_plan && <span className="text-silver">{l.interested_plan}</span>}
                      {l.follow_up_on && <span>Follow-up: {fmtDate(l.follow_up_on)}</span>}
                    </div>
                    {l.notes && <p className="mt-1 truncate text-xs text-dim">{l.notes}</p>}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <NativeSelect
                      aria-label={`Change status for ${l.full_name}`}
                      value={l.status}
                      disabled={l.status === 'converted'}
                      onChange={(e) =>
                        save
                          .mutateAsync({ id: l.id, values: { status: e.target.value as LeadStatus } })
                          .then(() => toast.success('Status updated'))
                      }
                      className="h-9 w-36 text-xs"
                    >
                      {PIPELINE.filter((p) => p.id !== 'all').map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </NativeSelect>

                    <MessageButtons
                      phone={l.phone}
                      showLangToggle
                      context="trial invite"
                      getText={(lang) =>
                        trialInviteText({
                          leadName: l.full_name,
                          goal: l.goal,
                          slot: l.preferred_slot,
                          gymName: settings.data?.gym_name,
                          lang,
                        })
                      }
                    />

                    {l.status !== 'converted' ? (
                      <Button
                        size="sm"
                        loading={convert.isPending && convert.variables?.leadId === l.id}
                        onClick={() => handleConvert(l)}
                      >
                        <UserCheck className="size-3.5" />
                        Convert
                      </Button>
                    ) : l.converted_member_id ? (
                      <Button size="sm" variant="outline" onClick={() => navigate(`/admin/members/${l.converted_member_id}`)}>
                        View Member
                      </Button>
                    ) : null}

                    {owner && (
                      <HoldToConfirmButton
                        size="icon"
                        variant="ghost"
                        aria-label="Hold to delete lead"
                        title="Press & hold to delete lead"
                        onConfirm={() => del.mutateAsync(l.id).then(() => toast.success('Lead deleted'))}
                      >
                        <Trash2 className="size-4" />
                      </HoldToConfirmButton>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
        </SkeletonHandoff>
      </div>

      <Dialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        kicker={editing ? 'Update Lead' : 'New Walk-In / Enquiry'}
        title={editing ? editing.full_name : 'Add Lead'}
        width="max-w-lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={submit} loading={save.isPending}>
              {editing ? 'Save Lead' : 'Add Lead'}
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Full Name *" className="sm:col-span-2">
            <Input value={form.full_name} onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))} autoFocus />
          </Field>
          <Field label="Phone *">
            <Input inputMode="numeric" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
          </Field>
          <Field label="Source">
            <NativeSelect value={form.source} onChange={(e) => setForm((f) => ({ ...f, source: e.target.value as LeadSource }))}>
              <option value="walk_in">Walk-In</option>
              <option value="website">Website Trial</option>
              <option value="phone">Phone Call</option>
              <option value="referral">Referral</option>
              <option value="instagram">Instagram</option>
            </NativeSelect>
          </Field>
          <Field label="Goal">
            <NativeSelect value={form.goal} onChange={(e) => setForm((f) => ({ ...f, goal: e.target.value as FitnessGoal }))}>
              <option value="fat_loss">Fat Loss</option>
              <option value="muscle_gain">Muscle Gain</option>
              <option value="strength">Strength</option>
              <option value="mobility">Mobility</option>
              <option value="general">General Fitness</option>
            </NativeSelect>
          </Field>
          <Field label="Preferred Slot">
            <NativeSelect value={form.preferred_slot} onChange={(e) => setForm((f) => ({ ...f, preferred_slot: e.target.value as PreferredSlot }))}>
              <option value="morning">Morning</option>
              <option value="midday">Midday</option>
              <option value="evening">Evening</option>
              <option value="flexible">Flexible</option>
            </NativeSelect>
          </Field>
          <Field label="Interested Plan">
            <Input value={form.interested_plan} onChange={(e) => setForm((f) => ({ ...f, interested_plan: e.target.value }))} placeholder="Complete (3 mo)" />
          </Field>
          <Field label="Follow-Up Date">
            <Input type="date" value={form.follow_up_on} onChange={(e) => setForm((f) => ({ ...f, follow_up_on: e.target.value }))} />
          </Field>
          <Field label="Notes" className="sm:col-span-2">
            <Textarea rows={2} value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
          </Field>
        </div>
      </Dialog>
    </>
  )
}
