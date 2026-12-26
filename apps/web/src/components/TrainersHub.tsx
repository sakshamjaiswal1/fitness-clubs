import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  IndianRupee,
  Pencil,
  Phone,
  Plus,
  Send,
  Share2,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import { DB_LIMITS, getQuotaStatus, memberPlanLimitForKind } from '@config/dbLimits'
import {
  GlideTabs,
  HoldToConfirmButton,
  ProgressButton,
  SkeletonHandoff,
  SquashToggle,
} from '@/components/interactions'
import { Button, Dialog, Empty, Field, Input, NativeSelect, Skeleton, Stamp, Textarea } from '@/components/ui'
import { inr, memberCode, parseRupeeInt, sanitizeRupeeInput } from '@/lib/format'
import { trainerCardShareText, whatsappHref, whatsappShareHref } from '@/lib/messaging'
import {
  downloadBlob,
  generateTrainerCardPdf,
  openPdfInNewTab,
  reservePdfPreviewTab,
  shareOrDownloadFile,
} from '@/lib/pdfService'
import {
  useAssignMemberProgram,
  useDeleteTrainer,
  useMemberPrograms,
  useMembers,
  useProgramTemplates,
  useSaveTrainer,
  useSettings,
  useTrainerAssignments,
  useTrainers,
} from '@/lib/queries'
import { validatePersonName, validateSafeText } from '@/lib/validation'
import type { MessageLang, Trainer, TrainerShift } from '@/lib/types'
import { cn } from '@/lib/utils'

const TRAINER_SPECIALTIES = [
  'Strength & Conditioning',
  'Fat Loss & Body Recomposition',
  'Muscle Gain & Hypertrophy',
  'Powerlifting & Barbell Form',
  'Indian Nutrition & Diet Coaching',
  'Cardio, Walking & Mobility',
  'Personal Training & Rehab',
] as const

const SHIFT_LABELS: Record<TrainerShift, { en: string; hi: string }> = {
  both: { en: 'Full Day (AM + PM)', hi: 'फुल डे (सुबह + शाम)' },
  morning: { en: 'Morning Shift', hi: 'मॉर्निंग शिफ्ट' },
  evening: { en: 'Evening Shift', hi: 'इवनिंग शिफ्ट' },
}

function parseSpecialties(raw: string): string[] {
  const sep = /[·|]/.test(raw) ? /[·|]/ : /,/
  return raw
    .split(sep)
    .map((s) => s.trim())
    .filter(Boolean)
}

interface TrainerFormState {
  full_name: string
  phone: string
  specialty: string
  shift: TrainerShift
  experience_years: string
  certifications: string
  pt_monthly_fee: string
  max_pt_clients: string
  bio: string
  active: boolean
}

function emptyTrainerForm(): TrainerFormState {
  return {
    full_name: '',
    phone: '',
    specialty: 'Strength & Conditioning',
    shift: 'both',
    experience_years: '3',
    certifications: '',
    pt_monthly_fee: '3500',
    max_pt_clients: '15',
    bio: '',
    active: true,
  }
}

function trainerToForm(t: Trainer): TrainerFormState {
  return {
    full_name: t.full_name,
    phone: t.phone,
    specialty: t.specialty,
    shift: t.shift ?? 'both',
    experience_years: String(t.experience_years ?? 2),
    certifications: t.certifications ?? '',
    pt_monthly_fee: String(t.pt_monthly_fee ?? 0),
    max_pt_clients: String(t.max_pt_clients ?? 15),
    bio: t.bio ?? '',
    active: t.active,
  }
}

export interface TrainersHubProps {
  lang: MessageLang
  owner: boolean
  createOpen?: boolean
  onCreateOpenChange?: (open: boolean) => void
}

export function TrainersHub({ lang, owner, createOpen, onCreateOpenChange }: TrainersHubProps) {
  const isHi = lang === 'hi'
  const trainers = useTrainers()
  const assignments = useTrainerAssignments()
  const members = useMembers()
  const templates = useProgramTemplates()
  const { data: settings } = useSettings()
  const saveTrainer = useSaveTrainer()
  const delTrainer = useDeleteTrainer()
  const assignPlan = useAssignMemberProgram()

  const [shiftFilter, setShiftFilter] = useState<'all' | TrainerShift>('all')
  const [expandedRosterId, setExpandedRosterId] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [busyPdfKey, setBusyPdfKey] = useState<string | null>(null)

  // Add / Edit Trainer modal state
  const [internalTrOpen, setInternalTrOpen] = useState(false)
  const [editTr, setEditTr] = useState<Trainer | null>(null)
  const [trForm, setTrForm] = useState<TrainerFormState>(emptyTrainerForm)

  const trModalOpen = editTr ? internalTrOpen : Boolean(createOpen ?? internalTrOpen)
  const setTrModalOpen = (next: boolean) => {
    if (!next) {
      setEditTr(null)
      setInternalTrOpen(false)
      onCreateOpenChange?.(false)
      return
    }
    if (editTr) {
      setInternalTrOpen(true)
    } else if (onCreateOpenChange) {
      onCreateOpenChange(true)
    } else {
      setInternalTrOpen(true)
    }
  }

  // Quick Assign modal state (pre-selects trainer)
  const [assignTrainer, setAssignTrainer] = useState<Trainer | null>(null)
  const [selectedMemberId, setSelectedMemberId] = useState('')
  const [selectedTemplateId, setSelectedTemplateId] = useState('')
  const [assignNotes, setAssignNotes] = useState('')
  const [replaceOldest, setReplaceOldest] = useState(false)

  const selectedMemberPlans = useMemberPrograms(assignTrainer ? selectedMemberId || undefined : undefined)

  const allTrainers = useMemo(() => trainers.data ?? [], [trainers.data])
  const quota = useMemo(() => getQuotaStatus(allTrainers.length, DB_LIMITS.trainersPerClub), [allTrainers.length])

  const filteredTrainers = useMemo(() => {
    if (shiftFilter === 'all') return allTrainers
    return allTrainers.filter((t) => (t.shift ?? 'both') === shiftFilter)
  }, [allTrainers, shiftFilter])

  // Group assignments per trainer
  const assignmentsByTrainer = useMemo(() => {
    const map = new Map<string, NonNullable<typeof assignments.data>>()
    for (const row of assignments.data ?? []) {
      if (!row.trainer_id) continue
      const list = map.get(row.trainer_id) ?? []
      list.push(row)
      map.set(row.trainer_id, list)
    }
    return map
  }, [assignments.data])

  const activeMembers = useMemo(
    () => (members.data ?? []).filter((m) => !m.archived),
    [members.data],
  )
  const activeTemplates = useMemo(
    () => (templates.data ?? []).filter((t) => t.active),
    [templates.data],
  )

  const chosenTemplate = useMemo(
    () => activeTemplates.find((t) => t.id === selectedTemplateId) ?? activeTemplates[0] ?? null,
    [activeTemplates, selectedTemplateId],
  )

  // Check per-member plan quota for the chosen template's kind
  const memberSameKindPlans = useMemo(() => {
    if (!chosenTemplate) return []
    return (selectedMemberPlans.data ?? []).filter((p) => p.kind === chosenTemplate.kind)
  }, [chosenTemplate, selectedMemberPlans.data])

  const memberKindLimit = chosenTemplate ? memberPlanLimitForKind(chosenTemplate.kind) : DB_LIMITS.memberWorkoutsPerMember
  const memberQuota = getQuotaStatus(memberSameKindPlans.length, memberKindLimit)
  const oldestPlanToReplace = memberSameKindPlans[memberSameKindPlans.length - 1] ?? null

  const totalActiveCoaches = allTrainers.filter((t) => t.active).length
  const totalPtCapacity = allTrainers.reduce((sum, t) => sum + (t.active ? t.max_pt_clients ?? 15 : 0), 0)
  const totalAssignedUniqueClients = useMemo(() => {
    const uniq = new Set<string>()
    for (const row of assignments.data ?? []) {
      if (row.trainer_id && row.member_id) uniq.add(`${row.trainer_id}:${row.member_id}`)
    }
    return uniq.size
  }, [assignments.data])

  const openAddModal = () => {
    if (quota.atLimit) {
      toast.error(
        isHi
          ? `ट्रेनर सीमा पूरी (${DB_LIMITS.trainersPerClub}/${DB_LIMITS.trainersPerClub}) — नया जोड़ने के लिए पहले किसी निष्क्रिय कोच को हटाएँ।`
          : `Trainer limit reached (${DB_LIMITS.trainersPerClub}/${DB_LIMITS.trainersPerClub}). Edit or remove an inactive coach first.`,
      )
      return
    }
    setEditTr(null)
    setTrForm(emptyTrainerForm())
    setTrModalOpen(true)
  }

  const openEditModal = (t: Trainer) => {
    setEditTr(t)
    setTrForm(trainerToForm(t))
    setInternalTrOpen(true)
  }

  const openQuickAssign = (t: Trainer) => {
    setAssignTrainer(t)
    setSelectedMemberId(activeMembers[0]?.id ?? '')
    setSelectedTemplateId(activeTemplates[0]?.id ?? '')
    setAssignNotes('')
    setReplaceOldest(false)
  }

  const submitTrainer = async () => {
    if (!editTr && quota.atLimit) {
      toast.error(`Club limit of ${DB_LIMITS.trainersPerClub} trainers reached`)
      return
    }
    const nameErr = validatePersonName(trForm.full_name)
    if (nameErr) {
      toast.error(nameErr)
      return
    }
    const certErr = validateSafeText(trForm.certifications, 160, 'Certifications')
    if (certErr) {
      toast.error(certErr)
      return
    }
    const bioErr = validateSafeText(trForm.bio, 280, 'Coach Bio')
    if (bioErr) {
      toast.error(bioErr)
      return
    }
    const expYears = Math.max(0, Math.min(40, Number(trForm.experience_years) || 0))
    const ptFee = Math.max(0, Math.min(100000, parseRupeeInt(trForm.pt_monthly_fee)))
    const maxClients = Math.max(1, Math.min(60, Number(trForm.max_pt_clients) || 15))

    try {
      await saveTrainer.mutateAsync({
        id: editTr?.id,
        values: {
          full_name: trForm.full_name.trim(),
          phone: trForm.phone.replace(/\D/g, '').slice(-10),
          specialty: trForm.specialty.trim() || 'Strength & Conditioning',
          shift: trForm.shift,
          experience_years: expYears,
          certifications: trForm.certifications.trim(),
          pt_monthly_fee: ptFee,
          max_pt_clients: maxClients,
          bio: trForm.bio.trim(),
          active: trForm.active,
        },
      })
      toast.success(editTr ? 'Trainer profile updated' : 'Trainer added to club roster')
      setTrModalOpen(false)
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  const submitQuickAssign = async () => {
    if (!assignTrainer || !selectedMemberId || !chosenTemplate) {
      toast.error('Select both a member and a program template')
      return
    }
    if (memberQuota.atLimit && !replaceOldest) {
      toast.error(
        `Member already has ${memberKindLimit}/${memberKindLimit} ${chosenTemplate.kind} plans. Enable "Replace oldest plan" to swap cleanly.`,
      )
      return
    }
    try {
      await assignPlan.mutateAsync({
        member_id: selectedMemberId,
        template_id: chosenTemplate.id,
        trainer_id: assignTrainer.id,
        kind: chosenTemplate.kind,
        title: chosenTemplate.title,
        schedule: chosenTemplate.schedule,
        meta: chosenTemplate.meta ?? {},
        notes: assignNotes.trim() || null,
        replaceId: memberQuota.atLimit && replaceOldest ? oldestPlanToReplace?.id ?? null : null,
      })
      const targetMember = activeMembers.find((m) => m.id === selectedMemberId)
      toast.success(
        `Assigned "${chosenTemplate.title}" to ${targetMember?.full_name ?? 'member'} under Coach ${assignTrainer.full_name}`,
      )
      setAssignTrainer(null)
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  const copyCoachCard = async (trainer: Trainer) => {
    const text = trainerCardShareText({ trainer, gymName: settings?.gym_name, lang })
    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(trainer.id)
      toast.success(isHi ? 'कोच प्रोफ़ाइल कॉपी हो गई' : 'Coach profile copied to clipboard')
      setTimeout(() => setCopiedId((prev) => (prev === trainer.id ? null : prev)), 2000)
    } catch {
      toast.error('Clipboard copy blocked')
    }
  }

  const runCoachPdf = async (trainer: Trainer, activeClients: number, mode: 'view' | 'pdf' | 'share') => {
    const key = `${trainer.id}-${mode}`
    const tab = mode === 'view' ? reservePdfPreviewTab() : null
    setBusyPdfKey(key)
    try {
      const { blob, filename } = await generateTrainerCardPdf({
        trainer,
        activeClients,
        gymName: settings?.gym_name,
        gymPhone: settings?.phone,
        lang,
      })
      setBusyPdfKey(null)
      if (mode === 'view') {
        const opened = openPdfInNewTab(blob, filename, tab)
        if (!opened) toast.info('Popup blocked — Coach PDF downloaded instead')
      } else if (mode === 'pdf') {
        downloadBlob(blob, filename)
        toast.success('Coach Profile PDF ready to save')
      } else {
        const res = await shareOrDownloadFile(blob, filename, {
          title: `${trainer.full_name} — Coach Profile`,
          text: trainerCardShareText({ trainer, gymName: settings?.gym_name, lang }),
        })
        toast.success(res === 'shared' ? 'Opened share sheet' : 'Coach PDF ready — attach in WhatsApp')
      }
    } catch (e) {
      if (tab && !tab.closed) tab.close()
      setBusyPdfKey(null)
      toast.error((e as Error).message)
    }
  }

  return (
    <div className="mt-4 flex min-w-0 flex-col gap-4">
      {/* Top Operations & DB Quota Control Bar */}
      <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-line-soft bg-coal/80 p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <GlideTabs
            size="sm"
            value={shiftFilter}
            onChange={setShiftFilter}
            items={[
              { id: 'all', label: <span>{isHi ? `सभी (${allTrainers.length})` : `All (${allTrainers.length})`}</span> },
              { id: 'morning', label: <span>{isHi ? 'सुबह' : 'Morning'}</span> },
              { id: 'evening', label: <span>{isHi ? 'शाम' : 'Evening'}</span> },
              { id: 'both', label: <span>{isHi ? 'फुल डे' : 'Full Day'}</span> },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            <span className="rounded-lg border border-line-soft bg-ink/80 px-2.5 py-1 text-silver">
              {totalActiveCoaches} {isHi ? 'सक्रिय' : 'Active'} · {totalAssignedUniqueClients}/{totalPtCapacity || 15}{' '}
              {isHi ? 'PT क्लाइंट्स' : 'PT Slots'}
            </span>
            <span
              className={cn(
                'num inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-semibold',
                quota.atLimit
                  ? 'border-ember/50 bg-ember/15 text-ember'
                  : quota.nearLimit
                    ? 'border-amber/50 bg-amber/15 text-amber'
                    : 'border-lime/35 bg-lime/10 text-lime',
              )}
              title="DB cost-guard quota per club"
            >
              {quota.used} / {quota.max} {isHi ? 'कोच सीमा' : 'Coaches'}
            </span>
          </div>

          {owner && (
            <Button size="sm" variant={quota.atLimit ? 'outline' : 'primary'} onClick={openAddModal}>
              <Plus className="size-3.5" />
              {isHi ? 'नया ट्रेनर' : 'Add Coach'}
            </Button>
          )}
        </div>
      </div>

      {quota.atLimit && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber/35 bg-amber/[0.08] px-3.5 py-2.5 text-xs text-silver">
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber" />
          <span>
            {isHi
              ? `इस क्लब में अधिकतम ${DB_LIMITS.trainersPerClub} ट्रेनर्स सेव हो सकते हैं। नया कोच जोड़ने से पहले किसी पुराने/निष्क्रिय कोच को एडिट या हटाएँ।`
              : `Club trainer quota reached (${DB_LIMITS.trainersPerClub}/${DB_LIMITS.trainersPerClub} DB cap). Edit an existing coach or remove an inactive trainer to free a slot.`}
          </span>
        </div>
      )}

      {/* Trainer Cards Grid (items-start prevents sibling stretch when roster opens!) */}
      <SkeletonHandoff
        loading={trainers.isLoading}
        skeleton={
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            <Skeleton className="h-64" />
            <Skeleton className="h-64" />
          </div>
        }
      >
        {filteredTrainers.length === 0 ? (
          <div className="panel p-6">
            <Empty
              icon={<Users className="size-5" />}
              label={
                shiftFilter === 'all'
                  ? isHi
                    ? 'अभी कोई ट्रेनर नहीं जोड़ा गया'
                    : 'No trainers added yet'
                  : isHi
                    ? 'इस शिफ्ट में कोई ट्रेनर नहीं मिला'
                    : 'No trainers scheduled for this shift'
              }
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredTrainers.map((t) => {
              const specs = parseSpecialties(t.specialty)
              const shift = t.shift ?? 'both'
              const exp = t.experience_years ?? 2
              const ptFee = t.pt_monthly_fee ?? 0
              const maxCap = Math.max(1, t.max_pt_clients ?? 15)
              const roster = assignmentsByTrainer.get(t.id) ?? []
              const uniqueClients = new Map<string, (typeof roster)[number]>()
              for (const row of roster) {
                if (!uniqueClients.has(row.member_id)) uniqueClients.set(row.member_id, row)
              }
              const clientCount = uniqueClients.size
              const loadPct = Math.min(100, Math.round((clientCount / maxCap) * 100))
              const rosterOpen = expandedRosterId === t.id
              const shareText = trainerCardShareText({ trainer: t, gymName: settings?.gym_name, lang })
              const directCoachWa = t.phone
                ? whatsappHref(
                    t.phone,
                    `Hi Coach ${t.full_name}, checking in from ${settings?.gym_name || 'the club desk'}.`,
                  )
                : null

              return (
                <article key={t.id} className="panel flex min-w-0 flex-col gap-3.5 overflow-hidden p-4">
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="grid size-12 shrink-0 place-items-center rounded-xl border border-primary/40 bg-primary/15 font-display text-xl font-bold text-ember uppercase">
                        {t.full_name.trim().slice(0, 1) || 'C'}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="truncate text-[17px] font-semibold text-white">{t.full_name}</h3>
                          <Stamp status={t.active ? 'active' : 'archived'}>
                            {t.active ? (isHi ? 'सक्रिय' : 'Active') : isHi ? 'बंद' : 'Off'}
                          </Stamp>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-[11px] text-mute">
                          <span className="inline-flex items-center gap-1 text-silver">
                            <Clock className="size-3 text-ember" />
                            {isHi ? SHIFT_LABELS[shift].hi : SHIFT_LABELS[shift].en}
                          </span>
                          <span>{exp}+ {isHi ? 'वर्ष' : 'yrs'}</span>
                          {t.phone && <span>{t.phone}</span>}
                        </div>
                      </div>
                    </div>

                    {owner && (
                      <div className="flex shrink-0 gap-0.5">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="size-8"
                          aria-label="Edit trainer"
                          onClick={() => openEditModal(t)}
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <HoldToConfirmButton
                          size="icon"
                          variant="ghost"
                          className="size-8"
                          aria-label="Hold to delete trainer"
                          title="Press & hold to remove trainer"
                          onConfirm={() => delTrainer.mutateAsync(t.id).then(() => toast.success('Trainer removed'))}
                        >
                          <Trash2 className="size-3.5" />
                        </HoldToConfirmButton>
                      </div>
                    )}
                  </div>

                  {/* Certifications & PT Fee Strip */}
                  <div className="grid grid-cols-2 gap-2 rounded-xl border border-line-soft bg-ink/70 p-2.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1 font-mono text-[10px] tracking-wider text-dim uppercase">
                        <IndianRupee className="size-3 text-lime" />
                        {isHi ? '1-ऑन-1 PT शुल्क' : 'PT Monthly Rate'}
                      </div>
                      <div className="num mt-0.5 font-mono text-sm font-bold text-white">
                        {ptFee > 0 ? `${inr(ptFee)}/mo` : isHi ? 'रिसेप्शन पर पूछें' : 'Ask Desk'}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1 font-mono text-[10px] tracking-wider text-dim uppercase">
                        <Users className="size-3 text-sky" />
                        {isHi ? 'PT कार्यभार' : 'PT Workload'}
                      </div>
                      <div className="num mt-0.5 font-mono text-sm font-bold text-white">
                        {clientCount} / {maxCap}{' '}
                        <span className="text-[11px] font-normal text-mute">
                          ({roster.length} {isHi ? 'प्लान' : roster.length === 1 ? 'plan' : 'plans'})
                        </span>
                      </div>
                    </div>
                    <div className="col-span-2">
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-coal">
                        <div
                          className={cn(
                            'h-full rounded-full transition-[width] duration-300',
                            loadPct >= 90 ? 'bg-ember' : loadPct >= 65 ? 'bg-amber' : 'bg-lime',
                          )}
                          style={{ width: `${loadPct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {t.certifications && (
                    <div className="flex items-start gap-1.5 text-xs text-silver">
                      <Award className="mt-0.5 size-3.5 shrink-0 text-amber" />
                      <span>{t.certifications}</span>
                    </div>
                  )}

                  {t.bio && <p className="text-xs leading-relaxed text-mute">{t.bio}</p>}

                  {/* Specialty Pills */}
                  <div className="flex flex-wrap gap-1.5">
                    {specs.map((spec) => (
                      <span
                        key={spec}
                        className="rounded-lg border border-primary/25 bg-primary/[0.08] px-2 py-0.5 font-mono text-[10.5px] font-medium text-silver"
                      >
                        {spec}
                      </span>
                    ))}
                  </div>

                  {/* Expandable Assigned Clients Roster */}
                  <div className="border-t border-line-soft pt-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setExpandedRosterId(rosterOpen ? null : t.id)}
                        className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-silver transition-colors hover:text-white"
                      >
                        {rosterOpen ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
                        {isHi
                          ? `असाइन क्लाइंट्स (${roster.length})`
                          : `Assigned Roster (${roster.length})`}
                      </button>

                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 px-2.5 text-[11px]"
                        disabled={!t.active || activeMembers.length === 0 || activeTemplates.length === 0}
                        onClick={() => openQuickAssign(t)}
                      >
                        <UserPlus className="size-3" />
                        {isHi ? 'प्लान असाइन करें' : 'Quick Assign'}
                      </Button>
                    </div>

                    {rosterOpen && (
                      <div className="mt-2.5 flex flex-col gap-1.5">
                        {roster.length === 0 ? (
                          <div className="rounded-lg border border-line-soft bg-ink/60 px-3 py-2 text-xs text-dim">
                            {isHi
                              ? 'अभी कोई मेंबर प्लान असाइन नहीं है — ऊपर Quick Assign दबाएँ।'
                              : 'No active member plans linked yet — tap Quick Assign above.'}
                          </div>
                        ) : (
                          roster.slice(0, 8).map((row) => (
                            <Link
                              key={row.id}
                              to={`/admin/members/${row.member_id}`}
                              className="flex items-center justify-between gap-2 rounded-lg border border-line-soft bg-ink/70 px-2.5 py-2 text-xs transition-colors hover:border-primary/40"
                            >
                              <div className="min-w-0">
                                <div className="truncate font-semibold text-white">
                                  {row.members?.full_name ?? 'Member'}{' '}
                                  {row.members?.member_no ? (
                                    <span className="font-mono text-[10px] text-dim">
                                      {memberCode(row.members.member_no)}
                                    </span>
                                  ) : null}
                                </div>
                                <div className="truncate text-[11px] text-mute">{row.title}</div>
                              </div>
                              <span
                                className={cn(
                                  'shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] uppercase',
                                  row.kind === 'diet'
                                    ? 'bg-lime/15 text-lime'
                                    : 'bg-primary/15 text-ember',
                                )}
                              >
                                {row.kind}
                              </span>
                            </Link>
                          ))
                        )}
                      </div>
                    )}
                  </div>

                  {/* Coach Share, PDF & Contact Actions */}
                  <div className="flex flex-wrap items-center gap-1.5 border-t border-line-soft pt-3">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 px-2.5 text-[11.5px]"
                      loading={busyPdfKey === `${t.id}-view`}
                      onClick={() => void runCoachPdf(t, clientCount, 'view')}
                    >
                      <ExternalLink className="size-3.5" />
                      {isHi ? 'कार्ड देखें' : 'View PDF'}
                    </Button>
                    <ProgressButton
                      size="sm"
                      variant="outline"
                      className="h-8 px-2.5 text-[11.5px]"
                      onAction={() => runCoachPdf(t, clientCount, 'pdf')}
                    >
                      <FileText className="size-3.5" />
                      PDF
                    </ProgressButton>
                    <ProgressButton
                      size="sm"
                      variant="outline"
                      className="h-8 px-2.5 text-[11.5px]"
                      onAction={() => runCoachPdf(t, clientCount, 'share')}
                    >
                      <Share2 className="size-3.5" />
                      {isHi ? 'शेयर' : 'Share'}
                    </ProgressButton>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 px-2.5 text-[11.5px]"
                      onClick={() => void copyCoachCard(t)}
                    >
                      {copiedId === t.id ? <Check className="size-3.5 text-lime" /> : <Copy className="size-3.5" />}
                      {copiedId === t.id ? (isHi ? 'कॉपीड' : 'Copied') : isHi ? 'कॉपी' : 'Copy'}
                    </Button>
                    <a
                      href={whatsappShareHref(shareText)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 items-center gap-1 rounded-[10px] border border-lime/30 bg-lime/[0.08] px-2.5 text-[11.5px] font-medium text-lime transition-colors hover:border-lime/55 hover:bg-lime/[0.16]"
                    >
                      <Send className="size-3" />
                      {isHi ? 'प्रोफ़ाइल भेजें' : 'Share Card'}
                    </a>
                    {t.phone && (
                      <>
                        <a
                          href={`tel:+91${t.phone}`}
                          className="inline-flex size-8 items-center justify-center rounded-[10px] border border-line bg-ink/80 text-silver transition-colors hover:border-hover-line hover:text-white"
                          title={`Call ${t.full_name}`}
                          aria-label={`Call ${t.full_name}`}
                        >
                          <Phone className="size-3.5" />
                        </a>
                        {directCoachWa && (
                          <a
                            href={directCoachWa}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-8 items-center gap-1 rounded-[10px] border border-line bg-ink/80 px-2 text-[11px] font-medium text-silver transition-colors hover:border-lime/45 hover:text-lime"
                            title={`Direct message ${t.full_name}`}
                          >
                            {isHi ? 'कोच WA' : 'DM Coach'}
                          </a>
                        )}
                      </>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </SkeletonHandoff>

      {/* Add / Edit Enriched Trainer Dialog */}
      <Dialog
        open={trModalOpen}
        onOpenChange={setTrModalOpen}
        kicker={isHi ? 'कोचिंग स्टाफ' : 'Coaching Operations'}
        title={editTr ? (isHi ? 'ट्रेनर अपडेट करें' : 'Edit Coach Profile') : isHi ? 'नया ट्रेनर जोड़ें' : 'Add Club Coach'}
        width="max-w-lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setTrModalOpen(false)}>
              {isHi ? 'रद्द करें' : 'Cancel'}
            </Button>
            <Button onClick={submitTrainer} loading={saveTrainer.isPending}>
              {editTr ? (isHi ? 'सेव करें' : 'Save Changes') : isHi ? 'कोच जोड़ें' : 'Add Coach'}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label={isHi ? 'पूरा नाम *' : 'Full Name *'}>
              <Input
                value={trForm.full_name}
                onChange={(e) => setTrForm((f) => ({ ...f, full_name: e.target.value }))}
                placeholder="Coach Wayu"
              />
            </Field>
            <Field label={isHi ? 'फ़ोन / WhatsApp' : 'Phone / WhatsApp'}>
              <Input
                inputMode="tel"
                value={trForm.phone}
                onChange={(e) => setTrForm((f) => ({ ...f, phone: e.target.value }))}
                placeholder="9876543210"
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Field label={isHi ? 'शिफ्ट' : 'Floor Shift'} className="col-span-2 sm:col-span-2">
              <NativeSelect
                value={trForm.shift}
                onChange={(e) => setTrForm((f) => ({ ...f, shift: e.target.value as TrainerShift }))}
              >
                <option value="both">{isHi ? 'फुल डे (सुबह + शाम)' : 'Full Day (AM + PM)'}</option>
                <option value="morning">{isHi ? 'मॉर्निंग शिफ्ट' : 'Morning Shift'}</option>
                <option value="evening">{isHi ? 'इवनिंग शिफ्ट' : 'Evening Shift'}</option>
              </NativeSelect>
            </Field>
            <Field label={isHi ? 'अनुभव (वर्ष)' : 'Exp. (Yrs)'}>
              <Input
                inputMode="numeric"
                value={trForm.experience_years}
                onChange={(e) => setTrForm((f) => ({ ...f, experience_years: e.target.value.replace(/[^\d]/g, '') }))}
                className="num font-mono"
              />
            </Field>
            <Field label={isHi ? 'अधिकतम PT' : 'Max Clients'}>
              <Input
                inputMode="numeric"
                value={trForm.max_pt_clients}
                onChange={(e) => setTrForm((f) => ({ ...f, max_pt_clients: e.target.value.replace(/[^\d]/g, '') }))}
                className="num font-mono"
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label={isHi ? 'मासिक PT शुल्क (₹)' : 'Monthly PT Fee (₹)'}>
              <Input
                inputMode="decimal"
                value={trForm.pt_monthly_fee}
                onChange={(e) => setTrForm((f) => ({ ...f, pt_monthly_fee: sanitizeRupeeInput(e.target.value) }))}
                placeholder="4000"
                className="num font-mono"
              />
            </Field>
            <Field label={isHi ? 'सर्टिफिकेशन' : 'Certifications'}>
              <Input
                value={trForm.certifications}
                onChange={(e) => setTrForm((f) => ({ ...f, certifications: e.target.value }))}
                placeholder="ACE · K11 · Sports Nutrition"
              />
            </Field>
          </div>

          <Field label={isHi ? 'विशेषज्ञता (चिप्स चुनें)' : 'Specialties (tap chips to toggle)'}>
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setTrForm((f) => ({ ...f, specialty: TRAINER_SPECIALTIES.join(' · ') }))}
                  className="cursor-pointer rounded-lg border border-lime/40 bg-lime/10 px-2.5 py-1 font-mono text-[10.5px] font-semibold text-lime hover:bg-lime/20"
                >
                  <Sparkles className="mr-1 inline size-3" />
                  Select All
                </button>
                {TRAINER_SPECIALTIES.map((spec) => {
                  const selected = parseSpecialties(trForm.specialty)
                  const active = selected.includes(spec)
                  return (
                    <button
                      key={spec}
                      type="button"
                      onClick={() => {
                        const next = active ? selected.filter((s) => s !== spec) : [...selected, spec]
                        setTrForm((f) => ({
                          ...f,
                          specialty: next.length > 0 ? next.join(' · ') : spec,
                        }))
                      }}
                      className={cn(
                        'cursor-pointer rounded-lg border px-2 py-1 font-mono text-[10.5px] transition-colors',
                        active
                          ? 'border-primary bg-primary/20 text-white'
                          : 'border-line-soft bg-ink/70 text-mute hover:text-silver',
                      )}
                    >
                      {spec}
                    </button>
                  )
                })}
              </div>
              <Input
                value={trForm.specialty}
                onChange={(e) => setTrForm((f) => ({ ...f, specialty: e.target.value }))}
                placeholder="Strength & Conditioning · Indian Nutrition..."
              />
            </div>
          </Field>

          <Field label={isHi ? 'कोच परिचय (PDF व WhatsApp कार्ड में दिखेगा)' : 'Short Bio (shown on Coach PDF & WhatsApp Card)'}>
            <Textarea
              rows={2}
              value={trForm.bio}
              onChange={(e) => setTrForm((f) => ({ ...f, bio: e.target.value }))}
              placeholder="Head Coach specializing in sustainable Indian fat loss, barbell mechanics & beginner transformations."
            />
          </Field>

          <div className="flex items-center justify-between rounded-xl border border-line-soft bg-ink/60 px-3.5 py-2.5">
            <div>
              <div className="text-xs font-semibold text-white">{isHi ? 'सक्रिय कोच' : 'Active Coach'}</div>
              <div className="text-[11px] text-mute">
                {isHi ? 'प्रोग्राम असाइनमेंट के लिए उपलब्ध' : 'Available for member plan assignment'}
              </div>
            </div>
            <SquashToggle
              checked={trForm.active}
              onChange={(active) => setTrForm((f) => ({ ...f, active }))}
              label="Toggle coach active status"
            />
          </div>
        </div>
      </Dialog>

      {/* Quick Assign Plan as Coach Dialog */}
      <Dialog
        open={Boolean(assignTrainer)}
        onOpenChange={(v) => {
          if (!v) setAssignTrainer(null)
        }}
        kicker={assignTrainer ? `Coach: ${assignTrainer.full_name}` : 'Quick Assign'}
        title={isHi ? 'मेंबर को प्लान असाइन करें' : 'Quick Assign Program'}
        width="max-w-md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setAssignTrainer(null)}>
              {isHi ? 'रद्द करें' : 'Cancel'}
            </Button>
            <Button
              onClick={submitQuickAssign}
              loading={assignPlan.isPending}
              disabled={!selectedMemberId || !chosenTemplate || (memberQuota.atLimit && !replaceOldest)}
            >
              {memberQuota.atLimit && replaceOldest
                ? isHi
                  ? 'पुराना बदलकर असाइन करें'
                  : 'Replace Oldest & Assign'
                : isHi
                  ? 'असाइन करें'
                  : 'Assign Plan'}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3.5">
          <Field label={isHi ? 'मेंबर चुनें' : 'Select Member'}>
            <NativeSelect
              value={selectedMemberId}
              onChange={(e) => {
                setSelectedMemberId(e.target.value)
                setReplaceOldest(false)
              }}
            >
              {activeMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.full_name} ({memberCode(m.member_no)})
                </option>
              ))}
            </NativeSelect>
          </Field>

          <Field label={isHi ? 'वर्कआउट / इंडियन डाइट चुनें' : 'Select Program Template'}>
            <NativeSelect
              value={chosenTemplate?.id ?? ''}
              onChange={(e) => {
                setSelectedTemplateId(e.target.value)
                setReplaceOldest(false)
              }}
            >
              {activeTemplates.map((t) => (
                <option key={t.id} value={t.id}>
                  [{t.kind === 'diet' ? 'DIET' : 'WORKOUT'}] {t.title}
                </option>
              ))}
            </NativeSelect>
          </Field>

          {chosenTemplate && selectedMemberId && (
            <div
              className={cn(
                'rounded-xl border px-3 py-2.5 text-xs',
                memberQuota.atLimit
                  ? 'border-amber/45 bg-amber/[0.08] text-silver'
                  : 'border-line-soft bg-ink/70 text-mute',
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-white">
                  {chosenTemplate.kind === 'diet' ? 'Member Diet Quota' : 'Member Workout Quota'}
                </span>
                <span
                  className={cn(
                    'num font-mono font-bold',
                    memberQuota.atLimit ? 'text-amber' : 'text-lime',
                  )}
                >
                  {memberQuota.used} / {memberQuota.max}
                </span>
              </div>
              {memberQuota.atLimit && oldestPlanToReplace && (
                <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-line-soft pt-2.5">
                  <div className="min-w-0">
                    <div className="font-semibold text-white">Replace oldest plan automatically</div>
                    <div className="truncate text-[11px] text-mute">
                      Replaces “{oldestPlanToReplace.title}” to stay under {memberKindLimit} saved plans
                    </div>
                  </div>
                  <SquashToggle
                    checked={replaceOldest}
                    onChange={setReplaceOldest}
                    label="Replace oldest assigned plan"
                  />
                </div>
              )}
            </div>
          )}

          <Field label={isHi ? 'कोच नोट (वैकल्पिक)' : 'Coach Note (optional)'}>
            <Input
              value={assignNotes}
              onChange={(e) => setAssignNotes(e.target.value)}
              placeholder="e.g. Check in with me before deadlifts on Day 2"
            />
          </Field>
        </div>
      </Dialog>
    </div>
  )
}
