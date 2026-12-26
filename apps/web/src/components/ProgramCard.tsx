import { useMemo, useState } from 'react'
import {
  ChevronDown,
  ChevronUp,
  Copy,
  Droplets,
  Dumbbell,
  ExternalLink,
  FileText,
  Flame,
  Footprints,
  IndianRupee,
  MoreHorizontal,
  Pencil,
  Play,
  Repeat2,
  Salad,
  Send,
  Share2,
  Sparkles,
  Timer,
  Trash2,
  UserCheck,
} from 'lucide-react'
import { toast } from 'sonner'
import { DIET_TYPE_LABELS, DIET_TYPE_LABELS_HI, sumScheduleMacros, type ProgramMeta } from '@config/nutritionEngine'
import { programCoverImage } from '@config/exerciseAndRecipeLibrary'
import { Diet3DPlate } from '@/components/Diet3DPlate'
import { Exercise3DModal } from '@/components/Exercise3DViewer'
import { Button, Dialog, Stamp } from '@/components/ui'
import { LiquidHeart, OriginMenu, ProgressButton, type OriginMenuItem } from '@/components/interactions'
import { MessageButtons } from '@/components/MessageButtons'
import { fmtDate } from '@/lib/format'
import { getSavedMessageLang, programShareText, whatsappShareHref } from '@/lib/messaging'
import {
  downloadBlob,
  generateProgramPdf,
  openPdfInNewTab,
  reservePdfPreviewTab,
  shareOrDownloadFile,
} from '@/lib/pdfService'
import { useSettings } from '@/lib/queries'
import type { MessageLang, ProgramBlock, ProgramKind, ProgramLevel } from '@/lib/types'
import { cn } from '@/lib/utils'

export interface ProgramCardProps {
  kind: ProgramKind
  title: string
  goal?: string
  level?: ProgramLevel
  summary?: string
  schedule: ProgramBlock[]
  meta?: ProgramMeta | null
  memberName?: string
  memberNo?: number
  memberPhone?: string
  trainerName?: string | null
  assignedOn?: string
  notes?: string | null
  lang?: MessageLang
  onEdit?: () => void
  onDuplicate?: () => void
  onDelete?: () => void
  onAssign?: () => void
}

export function ProgramCard({
  kind,
  title,
  goal,
  level,
  summary,
  schedule,
  meta,
  memberName,
  memberNo,
  memberPhone,
  trainerName,
  assignedOn,
  notes,
  lang,
  onEdit,
  onDuplicate,
  onDelete,
  onAssign,
}: ProgramCardProps) {
  const { data: settings } = useSettings()
  const [expanded, setExpanded] = useState(false)
  const [busyPdf, setBusyPdf] = useState<'view' | 'pdf' | 'share' | null>(null)
  const [demo3dOpen, setDemo3dOpen] = useState(false)
  const [demoExercise, setDemoExercise] = useState<string | undefined>(undefined)
  const [thaliOpen, setThaliOpen] = useState(false)
  const favKey = `gym_fav_plan_${kind}_${title}`
  const [favorited, setFavorited] = useState<boolean>(() => {
    try {
      return localStorage.getItem(favKey) === '1'
    } catch {
      return false
    }
  })
  const toggleFav = () => {
    setFavorited((prev) => {
      const next = !prev
      try {
        if (next) localStorage.setItem(favKey, '1')
        else localStorage.removeItem(favKey)
      } catch {
        /* ignore storage restrictions */
      }
      return next
    })
  }

  const m = meta ?? {}
  const schedTotals = sumScheduleMacros(schedule ?? [])
  const kcal = m.target_kcal || schedTotals.kcal || 0
  const prot = m.protein_g || schedTotals.protein_g || 0
  const carbs = m.carbs_g || schedTotals.carbs_g || 0
  const fat = m.fat_g || schedTotals.fat_g || 0
  const isDiet = kind === 'diet'
  const visibleBlocks = expanded ? schedule : schedule.slice(0, 4)
  const hasMoreBlocks = schedule.length > 4
  const hasExtras = Boolean((m.swaps?.length ?? 0) > 0 || (m.guidelines?.length ?? 0) > 0 || m.progression_rule)

  const allExercises = useMemo(
    () => (isDiet ? [] : (schedule ?? []).flatMap((b) => b.items ?? []).filter(Boolean)),
    [isDiet, schedule],
  )
  const coverImage = useMemo(
    () => programCoverImage(kind, title, goal, schedule?.[0]?.items?.[0]),
    [goal, kind, schedule, title],
  )

  const open3dExercise = (exerciseText?: string) => {
    setDemoExercise(exerciseText ?? allExercises[0])
    setDemo3dOpen(true)
  }

  const activeLang = lang ?? getSavedMessageLang()
  const isHi = activeLang === 'hi'
  const buildPdfInput = () => ({
    gymName: settings?.gym_name,
    gymAddress: settings?.address,
    gymPhone: settings?.phone,
    kind,
    title,
    goal,
    level,
    summary,
    memberName,
    memberNo,
    trainerName,
    assignedOn,
    notes,
    schedule: schedule ?? [],
    meta: m,
    lang: activeLang,
  })

  const handleViewPdf = async () => {
    const tab = reservePdfPreviewTab()
    setBusyPdf('view')
    try {
      const { blob, filename } = await generateProgramPdf(buildPdfInput())
      setBusyPdf(null)
      const opened = openPdfInNewTab(blob, filename, tab)
      if (!opened) toast.info('Popup blocked — PDF downloaded instead')
    } catch (e) {
      if (tab && !tab.closed) tab.close()
      setBusyPdf(null)
      toast.error((e as Error).message)
    }
  }

  const handleDownloadPdf = async () => {
    setBusyPdf('pdf')
    try {
      const { blob, filename } = await generateProgramPdf(buildPdfInput())
      setBusyPdf(null)
      downloadBlob(blob, filename)
      toast.success(`${isDiet ? 'Diet Chart' : 'Workout Plan'} PDF ready to save`)
    } catch (e) {
      setBusyPdf(null)
      toast.error((e as Error).message)
    }
  }

  const handleSharePdf = async () => {
    setBusyPdf('share')
    try {
      const { blob, filename } = await generateProgramPdf(buildPdfInput())
      setBusyPdf(null)
      const shareMessage = programShareText({
        memberName: memberName || 'Member',
        kind,
        title,
        trainerName,
        schedule: schedule ?? [],
        meta: m,
        gymName: settings?.gym_name,
        lang: activeLang,
      })
      const mode = await shareOrDownloadFile(blob, filename, {
        title,
        text: shareMessage,
      })
      toast.success(
        mode === 'shared'
          ? 'Opened share sheet with Plan PDF'
          : 'Plan PDF ready to save — attach it directly in WhatsApp',
      )
    } catch (e) {
      setBusyPdf(null)
      toast.error((e as Error).message)
    }
  }

  const quickWaShareText = programShareText({
    memberName: memberName || 'Member',
    kind,
    title,
    trainerName,
    schedule: schedule ?? [],
    meta: m,
    gymName: settings?.gym_name,
    lang: activeLang,
  })

  return (
    <>
      <section className="panel flex min-w-0 flex-col overflow-hidden">
        {/* Visual Hero Cover Banner — normal-flow flex over absolute backdrop so badges & title never collide on mobile */}
        <div className="relative flex min-h-36 w-full flex-col justify-between gap-4 overflow-hidden border-b border-line-soft p-3 sm:min-h-40 sm:p-4">
          <img
            src={coverImage}
            alt={title}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-50 transition-transform duration-500 hover:scale-[1.03]"
            loading="lazy"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink via-ink/70 to-ink/25" />

          {/* Top badges + Quick Action Icons */}
          <div className="relative z-10 flex flex-wrap items-start justify-between gap-2">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
              <Stamp status={isDiet ? 'upcoming' : 'active'}>
                {isDiet ? <Salad className="size-3" /> : <Dumbbell className="size-3" />}
                {goal ? goal.replace('_', ' ') : kind}
              </Stamp>
              {level && (
                <span
                  className={cn(
                    'rounded-md border bg-ink/85 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase backdrop-blur-sm',
                    level === 'advanced'
                      ? 'border-ember/50 text-ember'
                      : level === 'intermediate'
                        ? 'border-amber/50 text-amber'
                        : 'border-lime/45 text-lime',
                  )}
                >
                  {level === 'beginner' ? 'Basic' : level}
                </span>
              )}
              {isDiet && m.diet_type && (
                <span className="rounded-md border border-line bg-ink/85 px-2 py-0.5 font-mono text-[10px] text-silver backdrop-blur-sm">
                  {isHi ? DIET_TYPE_LABELS_HI[m.diet_type] : DIET_TYPE_LABELS[m.diet_type]}
                </span>
              )}
              {!isDiet && m.split && (
                <span className="rounded-md border border-line bg-ink/85 px-2 py-0.5 font-mono text-[10px] text-silver backdrop-blur-sm">
                  {m.split}
                </span>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => (isDiet ? setThaliOpen(true) : open3dExercise())}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-primary/55 bg-ink/90 px-2.5 font-mono text-[10.5px] font-bold text-white shadow-sm backdrop-blur-sm transition-colors hover:border-ember hover:bg-primary"
                title={isDiet ? 'Inspect Real Indian Meal Plate & Macros' : 'Watch real exercise video & 3D anatomy demo'}
              >
                <Sparkles className="size-3.5 text-ember" />
                {isDiet ? 'Meal Plate' : 'Video & 3D'}
              </button>
              <LiquidHeart
                active={favorited}
                onToggle={toggleFav}
                label={favorited ? 'Remove favorite plan' : 'Favorite this plan'}
              />
              {(onEdit || onDuplicate || onDelete) && (
                <OriginMenu
                  trigger={<MoreHorizontal className="size-4" />}
                  triggerLabel="Plan actions"
                  align="right"
                  items={[
                    ...(onEdit
                      ? [{ id: 'edit', label: isHi ? 'एडिट करें' : 'Edit Plan', icon: <Pencil className="size-3.5" />, onSelect: onEdit }]
                      : []),
                    ...(onDuplicate
                      ? [{ id: 'dup', label: isHi ? 'कॉपी बनाएँ' : 'Duplicate Plan', icon: <Copy className="size-3.5" />, onSelect: onDuplicate }]
                      : []),
                    ...(onDelete
                      ? [
                          {
                            id: 'del',
                            label: isHi ? 'दबाकर डिलीट करें' : 'Hold to Delete',
                            icon: <Trash2 className="size-3.5" />,
                            danger: true,
                            holdToConfirm: true,
                            onSelect: onDelete,
                          } satisfies OriginMenuItem,
                        ]
                      : []),
                  ]}
                />
              )}
            </div>
          </div>

          {/* Bottom title over banner */}
          <div className="relative z-10 min-w-0">
            <h3 className="font-display text-lg leading-tight font-semibold tracking-wide text-white uppercase sm:text-xl">
              {title}
            </h3>
            {(trainerName || assignedOn || m.daily_steps_target) && (
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-silver">
                {trainerName && (
                  <span className="inline-flex items-center gap-1">
                    <UserCheck className="size-3.5 text-ember" />
                    Coach {trainerName}
                  </span>
                )}
                {assignedOn && <span className="text-mute">Assigned {fmtDate(assignedOn)}</span>}
                {m.daily_steps_target ? (
                  <span className="inline-flex items-center gap-1 rounded bg-lime/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-lime">
                    <Footprints className="size-3" />
                    {m.daily_steps_target.toLocaleString('en-IN')} steps/day
                  </span>
                ) : null}
              </div>
            )}
          </div>
        </div>

        {/* Card Body */}
        <div className="flex min-w-0 flex-1 flex-col gap-3.5 p-3.5 sm:p-5">
          {summary && <p className="text-xs leading-relaxed text-mute">{summary}</p>}

          {/* Macro / Split KPI Dashboard Strip */}
          {isDiet ? (
            <div className="grid grid-cols-3 gap-2 rounded-xl border border-line-soft bg-ink/70 p-2.5 sm:grid-cols-6">
              <div>
                <div className="font-mono text-[10px] text-dim uppercase">Calories</div>
                <div className="num flex items-center gap-1 font-mono text-xs font-bold text-ember">
                  <Flame className="size-3 shrink-0" />
                  {kcal || '—'}
                </div>
              </div>
              <div>
                <div className="font-mono text-[10px] text-dim uppercase">Protein</div>
                <div className="num font-mono text-xs font-bold text-lime">{prot ? `${prot}g` : '—'}</div>
              </div>
              <div>
                <div className="font-mono text-[10px] text-dim uppercase">Carbs</div>
                <div className="num font-mono text-xs font-semibold text-amber">{carbs ? `${carbs}g` : '—'}</div>
              </div>
              <div>
                <div className="font-mono text-[10px] text-dim uppercase">Fats</div>
                <div className="num font-mono text-xs font-semibold text-silver">{fat ? `${fat}g` : '—'}</div>
              </div>
              <div>
                <div className="font-mono text-[10px] text-dim uppercase">Water</div>
                <div className="num flex items-center gap-0.5 font-mono text-xs font-semibold text-sky">
                  <Droplets className="size-3 shrink-0" />
                  {m.water_l ? `${m.water_l}L` : '3.5L'}
                </div>
              </div>
              <div>
                <div className="font-mono text-[10px] text-dim uppercase">Budget</div>
                <div className="num flex items-center gap-0.5 font-mono text-xs font-semibold text-silver">
                  <IndianRupee className="size-3 shrink-0" />
                  {m.budget_per_day_inr ? `${m.budget_per_day_inr}/d` : 'Home'}
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-line-soft bg-ink/70 p-2.5 sm:grid-cols-4">
              <div>
                <div className="font-mono text-[10px] text-dim uppercase">Days / Week</div>
                <div className="num font-mono text-xs font-bold text-white">
                  {m.days_per_week || schedule.length} Days
                </div>
              </div>
              <div>
                <div className="font-mono text-[10px] text-dim uppercase">Session</div>
                <div className="num flex items-center gap-1 font-mono text-xs font-semibold text-lime">
                  <Timer className="size-3 shrink-0" />
                  {m.session_mins || 55} min
                </div>
              </div>
              <div>
                <div className="font-mono text-[10px] text-dim uppercase">Duration</div>
                <div className="num font-mono text-xs font-semibold text-silver">{m.duration_weeks || 8} Weeks</div>
              </div>
              <div>
                <div className="font-mono text-[10px] text-dim uppercase">Est. Burn</div>
                <div className="num flex items-center gap-1 font-mono text-xs font-semibold text-ember">
                  <Flame className="size-3 shrink-0" />~{m.est_burn_kcal || 400} kcal
                </div>
              </div>
            </div>
          )}

          {notes && (
            <p className="rounded-xl border border-line-soft bg-ink/50 px-3 py-2 text-xs text-silver">
              Note: {notes}
            </p>
          )}

          {/* Structured Meal / Day Schedule Grid */}
          <div className="grid min-w-0 gap-2 sm:grid-cols-2">
            {visibleBlocks.map((b, idx) => (
              <div key={idx} className="flex min-w-0 flex-col gap-1.5 rounded-xl border border-line-soft bg-ink/60 p-3">
                <div className="flex min-w-0 flex-wrap items-center justify-between gap-1">
                  <span className="min-w-0 break-words text-xs font-semibold tracking-wider text-ember uppercase">{b.label}</span>
                  {isDiet && b.kcal ? (
                    <span className="num rounded bg-coal px-1.5 py-0.5 font-mono text-[10px] text-lime">
                      {b.kcal} kcal · {b.protein_g ?? 0}g P
                    </span>
                  ) : b.focus ? (
                    <span className="rounded bg-coal px-1.5 py-0.5 font-mono text-[10px] text-mute">{b.focus}</span>
                  ) : null}
                </div>
                {b.warmup && <div className="break-words text-[11px] text-mute">Warm-up: {b.warmup}</div>}
                <ul className="flex min-w-0 flex-col gap-1 text-[12px] leading-snug text-silver">
                  {(b.items ?? []).map((item, i) => (
                    <li key={i} className="min-w-0">
                      {isDiet ? (
                        <span className="break-words">• {item}</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => open3dExercise(item)}
                          className="group flex w-full min-w-0 cursor-pointer items-start gap-1.5 rounded-md px-1 py-0.5 text-left transition-colors hover:bg-primary/15 hover:text-white"
                          title="Click to animate this exercise in 3D"
                        >
                          <Play className="mt-0.5 size-3 shrink-0 text-ember opacity-75 transition-opacity group-hover:opacity-100" />
                          <span className="min-w-0 break-words">{item}</span>
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
                {b.cardio && <div className="text-[11px] font-medium text-lime">Cardio / Walk: {b.cardio}</div>}
                {b.tip && <div className="text-[11px] text-amber">Tip: {b.tip}</div>}
              </div>
            ))}
          </div>

          {/* Expand / Swaps & Coach Rules */}
          {(hasMoreBlocks || hasExtras) && (
            <div>
              <button
                type="button"
                onClick={() => setExpanded((e) => !e)}
                className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-ember hover:underline"
              >
                {expanded ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
                {expanded
                  ? 'Show less'
                  : hasMoreBlocks
                    ? `Show all ${schedule.length} ${isDiet ? 'meals' : 'days'} + swaps & coach rules`
                    : 'Show Desi swaps & coach rules'}
              </button>

              {expanded && hasExtras && (
                <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                  {m.swaps && m.swaps.length > 0 && (
                    <div className="rounded-xl border border-primary/30 bg-primary/[0.06] p-3">
                      <div className="flex items-center gap-1.5 font-mono text-[10.5px] font-bold tracking-wider text-ember uppercase">
                        <Repeat2 className="size-3.5" />
                        Desi Local Swaps
                      </div>
                      <ul className="mt-1.5 flex flex-col gap-1 text-xs text-silver">
                        {m.swaps.map((s, idx) => (
                          <li key={idx}>• {s}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {(m.progression_rule || (m.guidelines && m.guidelines.length > 0)) && (
                    <div className="rounded-xl border border-lime/25 bg-lime/[0.05] p-3">
                      <div className="font-mono text-[10.5px] font-bold tracking-wider text-lime uppercase">
                        {m.progression_rule ? 'Progression & Rules' : 'Coach Guidelines'}
                      </div>
                      {m.progression_rule && <p className="mt-1.5 text-xs text-white">{m.progression_rule}</p>}
                      {m.guidelines && m.guidelines.length > 0 && (
                        <ul className="mt-1.5 flex flex-col gap-1 text-xs text-silver">
                          {m.guidelines.map((g, idx) => (
                            <li key={idx}>✓ {g}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Footer Actions: View PDF / Download PDF / Share PDF / WhatsApp */}
          <div className="flex flex-col gap-2 border-t border-line-soft pt-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap sm:items-center">
              <Button size="sm" variant="outline" loading={busyPdf === 'view'} onClick={() => void handleViewPdf()}>
                <ExternalLink className="size-3.5" />
                <span>{isHi ? 'देखें' : 'View'}</span>
              </Button>
              <ProgressButton
                size="sm"
                variant="outline"
                doneLabel={isHi ? 'तैयार' : 'Saved'}
                onAction={handleDownloadPdf}
              >
                <FileText className="size-3.5" />
                <span>PDF</span>
              </ProgressButton>
              <ProgressButton
                size="sm"
                variant="outline"
                doneLabel={isHi ? 'शेयर' : 'Ready'}
                onAction={handleSharePdf}
              >
                <Share2 className="size-3.5" />
                <span>{isHi ? 'शेयर' : 'Share'}</span>
              </ProgressButton>
              {onAssign && (
                <Button size="sm" className="col-span-3 sm:col-span-1" onClick={onAssign}>
                  {isHi ? 'असाइन करें' : 'Assign'}
                </Button>
              )}
            </div>

            {memberPhone ? (
              <MessageButtons
                variant="labeled"
                showLangToggle
                phone={memberPhone}
                context={`${kind} plan`}
                getText={(l) =>
                  programShareText({
                    memberName: memberName || 'Member',
                    kind,
                    title,
                    trainerName,
                    schedule: schedule ?? [],
                    meta: m,
                    gymName: settings?.gym_name,
                    lang: l,
                  })
                }
              />
            ) : (
              <a
                href={whatsappShareHref(quickWaShareText)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[10px] border border-lime/30 bg-lime/10 px-3 text-xs font-semibold text-lime hover:bg-lime/20 sm:h-8"
              >
                <Send className="size-3.5" />
                WhatsApp
              </a>
            )}
          </div>
        </div>
      </section>

      {/* Interactive 3D Exercise Biomechanics Modal */}
      {!isDiet && (
        <Exercise3DModal
          open={demo3dOpen}
          onOpenChange={setDemo3dOpen}
          planTitle={title}
          exercises={allExercises}
          initialExercise={demoExercise}
          lang={activeLang}
        />
      )}

      {/* Real Indian Food Meal Plate Modal */}
      {isDiet && (
        <Dialog
          open={thaliOpen}
          onOpenChange={setThaliOpen}
          kicker={isHi ? 'असली इंडियन भोजन थाली व मैक्रोज़' : 'Real Indian Meal Plate & Macros'}
          title={title}
          width="max-w-xl"
          footer={
            <Button variant="outline" onClick={() => setThaliOpen(false)}>
              {isHi ? 'बंद करें' : 'Close'}
            </Button>
          }
        >
          {thaliOpen && (
            <Diet3DPlate
              title={title}
              dietType={m.diet_type ?? 'veg'}
              kcal={kcal}
              proteinG={prot}
              carbsG={carbs}
              fatG={fat}
              waterL={m.water_l ?? 3.5}
              budgetInr={m.budget_per_day_inr}
              lang={activeLang}
            />
          )}
        </Dialog>
      )}
    </>
  )
}
