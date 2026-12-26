import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  IndianRupee,
  Layers,
  Pill,
  Plus,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { DB_LIMITS, getQuotaStatus } from '@config/dbLimits'
import { LEVEL_LABELS_HI } from '@config/nutritionEngine'
import {
  SUPPLEMENT_GUIDES,
  SUPPLEMENT_SAFETY_CHECKLIST,
  SUPPLEMENT_STACKS,
  SUPPLEMENT_TIER_LABELS,
  type SupplementGuide,
  type SupplementStack,
  type SupplementTier,
} from '@config/supplementLibrary'
import {
  ExpandableSearch,
  GlideTabs,
  HoldToConfirmButton,
  LiquidHeart,
  ProgressButton,
} from '@/components/interactions'
import { LangPicker, MessageButtons } from '@/components/MessageButtons'
import { Button, Dialog, Empty, Field, Input, NativeSelect, SectionTitle, Stamp, Textarea } from '@/components/ui'
import {
  getSavedMessageLang,
  setSavedMessageLang,
  supplementGuideShareText,
  supplementStackShareText,
  whatsappShareHref,
} from '@/lib/messaging'
import {
  downloadBlob,
  generateSupplementGuidePdf,
  generateSupplementStackPdf,
  openPdfInNewTab,
  reservePdfPreviewTab,
  shareOrDownloadFile,
} from '@/lib/pdfService'
import { useSettings } from '@/lib/queries'
import { validateSafeText } from '@/lib/validation'
import type { MessageLang } from '@/lib/types'
import { cn } from '@/lib/utils'

const FAV_SUPPLEMENTS_KEY = 'gym_fav_supplements'
const CUSTOM_STACKS_KEY = 'gym_custom_supplement_stacks'

const TIER_PILLS: { id: 'all' | 'saved' | SupplementTier; en: string; hi: string }[] = [
  { id: 'all', en: 'All Guides', hi: 'सभी गाइड' },
  { id: 'saved', en: 'Favorites ♥', hi: 'पसंदीदा ♥' },
  { id: 'essential', en: 'Tier 1 · Essential', hi: 'टियर 1 · ज़रूरी' },
  { id: 'performance', en: 'Tier 2 · Performance', hi: 'टियर 2 · परफॉर्मेंस' },
  { id: 'caution', en: 'Caution · Smart Swap', hi: 'सावधानी · देसी विकल्प' },
]

function loadCustomStacks(): SupplementStack[] {
  try {
    const raw = localStorage.getItem(CUSTOM_STACKS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? (parsed as SupplementStack[]).slice(0, DB_LIMITS.localCustomCardsMax) : []
  } catch {
    return []
  }
}

export interface SupplementsHubProps {
  memberName?: string
  memberPhone?: string
  lang?: MessageLang
  onLangChange?: (lang: MessageLang) => void
}

export function SupplementsHub({
  memberName,
  memberPhone,
  lang: controlledLang,
  onLangChange,
}: SupplementsHubProps) {
  const { data: settings } = useSettings()
  const [section, setSection] = useState<'guides' | 'stacks' | 'safety'>('guides')
  const [tierFilter, setTierFilter] = useState<'all' | 'saved' | SupplementTier>('all')
  const [query, setQuery] = useState('')
  const [expandedGuideId, setExpandedGuideId] = useState<string | null>(SUPPLEMENT_GUIDES[0]!.id)
  const [expandedStackId, setExpandedStackId] = useState<string | null>(SUPPLEMENT_STACKS[0]!.id)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const [localLang, setLocalLang] = useState<MessageLang>(() => getSavedMessageLang())
  const lang = controlledLang ?? localLang
  const setLang = (next: MessageLang) => {
    setLocalLang(next)
    setSavedMessageLang(next)
    onLangChange?.(next)
  }
  const isHi = lang === 'hi'
  const isBoth = lang === 'both'

  const [favGuides, setFavGuides] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(FAV_SUPPLEMENTS_KEY)
      return raw ? (JSON.parse(raw) as string[]) : []
    } catch {
      return []
    }
  })

  const toggleFav = (id: string) => {
    setFavGuides((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
      try {
        localStorage.setItem(FAV_SUPPLEMENTS_KEY, JSON.stringify(next))
      } catch {
        /* ignore storage restrictions */
      }
      return next
    })
  }

  // Browser-saved custom coach stacks (0 DB rows, capped at DB_LIMITS.localCustomCardsMax = 6)
  const [customStacks, setCustomStacks] = useState<SupplementStack[]>(loadCustomStacks)
  const [stackModalOpen, setStackModalOpen] = useState(false)
  const [stackDraft, setStackDraft] = useState({
    title: '',
    hindiTitle: '',
    level: 'beginner' as SupplementStack['level'],
    goal: 'Lean Muscle & Recovery',
    monthlyInr: '₹2,300/mo',
    dietNote: 'Hit 1.6g/kg protein from dal, paneer, soya, eggs or chicken first.',
    itemsText:
      'Whey Protein Concentrate | 1 scoop (24g P) | Post-workout in cold water\nCreatine Monohydrate | 3g–5g daily | Post-workout with meal',
    coachTipsText:
      'Drink 3.5L–4L water daily\nVerify FSSAI number & scratch authenticity code before opening',
  })

  const localStackQuota = getQuotaStatus(customStacks.length, DB_LIMITS.localCustomCardsMax)

  const persistCustomStacks = (next: SupplementStack[]) => {
    setCustomStacks(next)
    try {
      localStorage.setItem(CUSTOM_STACKS_KEY, JSON.stringify(next))
    } catch {
      /* ignore storage restrictions */
    }
  }

  const filteredGuides = useMemo(() => {
    const q = query.trim().toLowerCase()
    return SUPPLEMENT_GUIDES.filter((g) => {
      if (tierFilter === 'saved' && !favGuides.includes(g.id)) return false
      if (tierFilter !== 'all' && tierFilter !== 'saved' && g.tier !== tierFilter) return false
      if (!q) return true
      return (
        g.title.toLowerCase().includes(q) ||
        g.hindiTitle.toLowerCase().includes(q) ||
        g.summary.toLowerCase().includes(q) ||
        g.hindiSummary.toLowerCase().includes(q) ||
        g.desiFoodSwap.toLowerCase().includes(q)
      )
    })
  }, [favGuides, query, tierFilter])

  const allStacks = useMemo(() => [...customStacks, ...SUPPLEMENT_STACKS], [customStacks])

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(id)
      toast.success(isHi ? 'मैसेज कॉपी हो गया' : 'Copied formatted guide to clipboard')
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000)
    } catch {
      toast.error('Clipboard copy blocked')
    }
  }

  const runGuidePdf = async (guide: SupplementGuide, mode: 'view' | 'pdf' | 'share') => {
    const key = `${guide.id}-${mode}`
    const tab = mode === 'view' ? reservePdfPreviewTab() : null
    setBusyKey(key)
    try {
      const { blob, filename } = await generateSupplementGuidePdf({
        guide,
        gymName: settings?.gym_name,
        gymPhone: settings?.phone,
        memberName,
        lang,
      })
      setBusyKey(null)
      if (mode === 'view') {
        const opened = openPdfInNewTab(blob, filename, tab)
        if (!opened) toast.info('Popup blocked — Guide PDF downloaded instead')
      } else if (mode === 'pdf') {
        downloadBlob(blob, filename)
        toast.success('Supplement Guide PDF ready to save')
      } else {
        const res = await shareOrDownloadFile(blob, filename, {
          title: guide.title,
          text: supplementGuideShareText({ guide, memberName, gymName: settings?.gym_name, lang }),
        })
        toast.success(res === 'shared' ? 'Opened share sheet' : 'Guide PDF ready — attach in WhatsApp')
      }
    } catch (e) {
      if (tab && !tab.closed) tab.close()
      setBusyKey(null)
      toast.error((e as Error).message)
    }
  }

  const runStackPdf = async (stack: SupplementStack, mode: 'view' | 'pdf' | 'share') => {
    const key = `${stack.id}-${mode}`
    const tab = mode === 'view' ? reservePdfPreviewTab() : null
    setBusyKey(key)
    try {
      const { blob, filename } = await generateSupplementStackPdf({
        stack,
        gymName: settings?.gym_name,
        gymPhone: settings?.phone,
        memberName,
        lang,
      })
      setBusyKey(null)
      if (mode === 'view') {
        const opened = openPdfInNewTab(blob, filename, tab)
        if (!opened) toast.info('Popup blocked — Stack PDF downloaded instead')
      } else if (mode === 'pdf') {
        downloadBlob(blob, filename)
        toast.success('Supplement Stack PDF ready to save')
      } else {
        const res = await shareOrDownloadFile(blob, filename, {
          title: stack.title,
          text: supplementStackShareText({ stack, memberName, gymName: settings?.gym_name, lang }),
        })
        toast.success(res === 'shared' ? 'Opened share sheet' : 'Stack PDF ready — attach in WhatsApp')
      }
    } catch (e) {
      if (tab && !tab.closed) tab.close()
      setBusyKey(null)
      toast.error((e as Error).message)
    }
  }

  const saveCustomStack = () => {
    if (localStackQuota.atLimit) {
      toast.error(`Max ${DB_LIMITS.localCustomCardsMax} custom browser stacks reached — delete one first`)
      return
    }
    const title = stackDraft.title.trim()
    if (title.length < 2 || title.length > 90) {
      toast.error('Stack title must be 2–90 characters')
      return
    }
    const noteErr = validateSafeText(stackDraft.dietNote, 240, 'Diet Rule')
    if (noteErr) {
      toast.error(noteErr)
      return
    }
    const parsedItems = stackDraft.itemsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 8)
      .map((line) => {
        const parts = line.split('|').map((p) => p.trim())
        const name = parts[0] || 'Supplement'
        const dose = parts[1] || '1 serving'
        const timing = parts[2] || 'With meal'
        return { name, hindiName: name, dose, timing, hindiTiming: timing }
      })

    if (parsedItems.length === 0) {
      toast.error('Add at least one supplement item (Name | Dose | Timing)')
      return
    }

    const tips = stackDraft.coachTipsText
      .split('\n')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 6)

    const created: SupplementStack = {
      id: `custom-stack-${Date.now()}`,
      title,
      hindiTitle: stackDraft.hindiTitle.trim() || title,
      level: stackDraft.level,
      goal: stackDraft.goal.trim() || 'Custom Coach Stack',
      hindiGoal: stackDraft.goal.trim() || 'कस्टम कोच स्टैक',
      monthlyInr: stackDraft.monthlyInr.trim() || '₹1,500/mo',
      dietNote: stackDraft.dietNote.trim() || 'Prioritize whole Indian food first.',
      hindiDietNote: stackDraft.dietNote.trim() || 'पहले घर का पौष्टिक भोजन पूरा करें।',
      image: '/images/foods/milk_shake.jpg',
      items: parsedItems,
      coachTips: tips.length > 0 ? tips : ['Drink 3.5L+ water daily'],
      hindiCoachTips: tips.length > 0 ? tips : ['रोज़ाना 3.5L+ पानी पिएँ'],
    }
    persistCustomStacks([created, ...customStacks])
    setExpandedStackId(created.id)
    setSection('stacks')
    setStackModalOpen(false)
    setStackDraft((d) => ({ ...d, title: '', hindiTitle: '' }))
    toast.success('Custom coach stack saved locally (0 DB cost) — ready to share PDF/WhatsApp!')
  }

  const safetyShareText = useMemo(() => {
    const gym = settings?.gym_name?.trim() || 'Our Gym'
    const en = [
      `🛡️ *${gym} — 5-Point Authentic Supplement & FSSAI Checklist*`,
      ...SUPPLEMENT_SAFETY_CHECKLIST.map((c, i) => `${i + 1}. *${c.title}:* ${c.detail}`),
      '',
      `_Food first, authentic FSSAI-verified supplements second!_`,
    ].join('\n')
    const hi = [
      `🛡️ *${gym} — असली सप्लीमेंट और FSSAI जाँच के 5 नियम*`,
      ...SUPPLEMENT_SAFETY_CHECKLIST.map((c, i) => `${i + 1}. *${c.hindiTitle}:* ${c.hindiDetail}`),
      '',
      `_पहले घर का भोजन, उसके बाद ही असली FSSAI प्रमाणित सप्लीमेंट!_`,
    ].join('\n')
    if (lang === 'hi') return hi
    if (lang === 'both') return `${en}\n\n${hi}`
    return en
  }, [lang, settings?.gym_name])

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {/* Top Bar: Sub-view Switcher + Language + Custom Stack Builder */}
      <div className="flex min-w-0 flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <GlideTabs
          size="sm"
          value={section}
          onChange={setSection}
          items={[
            {
              id: 'guides',
              label: (
                <>
                  <Pill className="size-3.5 shrink-0" />
                  <span>{isHi ? `सप्लीमेंट गाइड (${SUPPLEMENT_GUIDES.length})` : `Guides (${SUPPLEMENT_GUIDES.length})`}</span>
                </>
              ),
            },
            {
              id: 'stacks',
              label: (
                <>
                  <Layers className="size-3.5 shrink-0" />
                  <span>{isHi ? `गोल स्टैक्स (${allStacks.length})` : `Goal Stacks (${allStacks.length})`}</span>
                </>
              ),
            },
            {
              id: 'safety',
              label: (
                <>
                  <ShieldCheck className="size-3.5 shrink-0" />
                  <span>{isHi ? 'FSSAI सुरक्षा (5)' : 'Safety & FSSAI (5)'}</span>
                </>
              ),
            },
          ]}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
          {!controlledLang && <LangPicker value={lang} onChange={setLang} />}
          <span
            className="hidden rounded-lg border border-lime/30 bg-lime/[0.08] px-2 py-1 font-mono text-[10.5px] text-lime md:inline-flex"
            title="Curated static guides & local stacks keep Supabase database cost at zero"
          >
            0 DB Cost · {localStackQuota.used}/{localStackQuota.max} Custom
          </span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              if (localStackQuota.atLimit) {
                toast.error(`Max ${DB_LIMITS.localCustomCardsMax} local custom stacks reached — remove one first`)
                return
              }
              setStackModalOpen(true)
            }}
          >
            <Plus className="size-3.5" />
            {isHi ? 'कस्टम स्टैक बनाएँ' : 'Custom Stack'}
          </Button>
        </div>
      </div>

      {/* SECTION 1: 8 EVIDENCE-BASED INDIAN SUPPLEMENT GUIDES */}
      {section === 'guides' && (
        <>
          <div className="flex flex-col gap-2 rounded-xl border border-line-soft bg-coal/80 p-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0">
              {TIER_PILLS.map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setTierFilter(pill.id)}
                  className={cn(
                    'h-8 shrink-0 cursor-pointer rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap transition-colors',
                    tierFilter === pill.id
                      ? 'border-primary bg-primary/20 text-white'
                      : 'border-line-soft bg-ink/70 text-mute hover:text-silver',
                  )}
                >
                  {isHi ? pill.hi : pill.en}
                </button>
              ))}
            </div>
            <ExpandableSearch
              value={query}
              onChange={setQuery}
              placeholder={isHi ? 'व्हे, क्रिएटिन, विटामिन खोजें...' : 'Search whey, creatine, D3, swap...'}
              className="w-full sm:w-60"
            />
          </div>

          {filteredGuides.length === 0 ? (
            <div className="panel p-6">
              <Empty
                icon={<Pill className="size-5" />}
                label={
                  tierFilter === 'saved'
                    ? isHi
                      ? 'अभी कोई पसंदीदा सप्लीमेंट नहीं — दिल आइकन पर टैप करें'
                      : 'No favorite supplements saved yet — tap the heart icon on any card'
                    : isHi
                      ? 'कोई मैचिंग सप्लीमेंट गाइड नहीं मिला'
                      : 'No matching supplement guides'
                }
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
              {filteredGuides.map((g) => {
                const open = expandedGuideId === g.id
                const tierLabel = SUPPLEMENT_TIER_LABELS[g.tier]
                const tierTone =
                  g.tier === 'essential'
                    ? 'border-lime/40 bg-lime/15 text-lime'
                    : g.tier === 'performance'
                      ? 'border-sky/40 bg-sky/15 text-sky'
                      : 'border-amber/45 bg-amber/15 text-amber'
                const shareMsg = supplementGuideShareText({
                  guide: g,
                  memberName,
                  gymName: settings?.gym_name,
                  lang,
                })
                const primaryTitle = isHi ? g.hindiTitle : g.title
                const secondaryTitle = isHi ? g.title : g.hindiTitle

                return (
                  <article key={g.id} className="panel overflow-hidden">
                    {/* Cover Hero Strip */}
                    <div className="relative flex min-h-32 w-full flex-col justify-between gap-3 overflow-hidden border-b border-line-soft bg-ink p-3 sm:p-3.5">
                      <img
                        src={g.image}
                        alt={g.title}
                        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55 transition-transform duration-500 hover:scale-105"
                        loading="lazy"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-coal via-coal/70 to-transparent" />

                      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={cn(
                            'rounded-lg border px-2 py-0.5 font-mono text-[10px] font-bold uppercase backdrop-blur-sm',
                            tierTone,
                          )}
                        >
                          {isHi ? tierLabel.hi : tierLabel.en}
                        </span>
                        <LiquidHeart
                          active={favGuides.includes(g.id)}
                          onToggle={() => toggleFav(g.id)}
                          label={`Save ${g.title} to favorites`}
                        />
                      </div>

                      <div className="relative z-10 min-w-0">
                        <h3 className="font-display text-lg leading-tight font-bold tracking-wide text-white uppercase sm:text-xl">
                          {primaryTitle}
                        </h3>
                        <p className="mt-0.5 truncate text-[11.5px] text-silver/90">{secondaryTitle}</p>
                      </div>
                    </div>

                    <div className="flex flex-col gap-3 p-3.5 sm:p-4">
                      {/* Quick Specs Tiles */}
                      <div className="grid grid-cols-1 gap-2 rounded-xl border border-line-soft bg-ink/70 p-2.5 sm:grid-cols-3">
                        <div className="min-w-0">
                          <div className="font-mono text-[9.5px] text-dim uppercase">
                            {isHi ? 'मात्रा (Dosage)' : 'Dosage'}
                          </div>
                          <div className="mt-0.5 text-xs font-semibold text-lime">
                            {isHi ? g.hindiDosage : g.dosage}
                          </div>
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1 font-mono text-[9.5px] text-dim uppercase">
                            <Clock className="size-2.5" />
                            {isHi ? 'समय' : 'Timing'}
                          </div>
                          <div className="mt-0.5 text-xs font-medium text-silver">
                            {isHi ? g.hindiTiming : g.timing}
                          </div>
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1 font-mono text-[9.5px] text-dim uppercase">
                            <IndianRupee className="size-2.5" />
                            {isHi ? 'मासिक खर्च' : 'Est. Budget'}
                          </div>
                          <div className="num mt-0.5 font-mono text-xs font-bold text-amber">{g.monthlyInr}</div>
                        </div>
                      </div>

                      {/* Bilingual Summary */}
                      <div className="text-xs leading-relaxed text-silver">
                        <p>{isHi ? g.hindiSummary : g.summary}</p>
                        {isBoth && <p className="mt-1 text-[11.5px] text-mute">{g.hindiSummary}</p>}
                      </div>

                      {/* Expand Toggle */}
                      <div className="flex items-center justify-between gap-2 border-t border-line-soft pt-2">
                        <span className="truncate text-[11px] text-mute">
                          🍲 <strong className="text-silver">{isHi ? 'देसी विकल्प:' : 'Food Swap:'}</strong>{' '}
                          {isHi ? g.hindiDesiFoodSwap : g.desiFoodSwap}
                        </span>
                        <button
                          type="button"
                          onClick={() => setExpandedGuideId(open ? null : g.id)}
                          className="inline-flex shrink-0 cursor-pointer items-center gap-1 font-mono text-[11px] font-semibold text-ember hover:text-white"
                        >
                          {open ? (
                            <>
                              <ChevronUp className="size-3.5" />
                              {isHi ? 'छुपाएँ' : 'Hide'}
                            </>
                          ) : (
                            <>
                              <ChevronDown className="size-3.5" />
                              {isHi ? 'फायदे व सावधानी' : 'Benefits & Cautions'}
                            </>
                          )}
                        </button>
                      </div>

                      {open && (
                        <div className="flex flex-col gap-2.5">
                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            <div className="rounded-xl border border-lime/25 bg-lime/[0.05] p-3">
                              <div className="font-mono text-[10px] font-bold tracking-wider text-lime uppercase">
                                {isHi ? 'मुख्य फायदे' : 'Key Benefits'}
                              </div>
                              <ul className="mt-1.5 flex flex-col gap-1.5 text-xs text-silver">
                                {(isHi ? g.hindiBenefits : g.benefits).map((b, i) => (
                                  <li key={i} className="leading-snug">
                                    ✓ {b}
                                    {isBoth && g.hindiBenefits[i] && (
                                      <span className="mt-0.5 block text-[11px] text-mute">{g.hindiBenefits[i]}</span>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            </div>

                            <div className="rounded-xl border border-amber/30 bg-amber/[0.06] p-3">
                              <div className="font-mono text-[10px] font-bold tracking-wider text-amber uppercase">
                                {isHi ? 'सावधानियाँ' : 'Safety & Cautions'}
                              </div>
                              <ul className="mt-1.5 flex flex-col gap-1.5 text-xs text-silver">
                                {(isHi ? g.hindiCautions : g.cautions).map((c, i) => (
                                  <li key={i} className="leading-snug">
                                    • {c}
                                    {isBoth && g.hindiCautions[i] && (
                                      <span className="mt-0.5 block text-[11px] text-mute">{g.hindiCautions[i]}</span>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </div>

                          <div className="rounded-xl border border-primary/30 bg-primary/[0.08] px-3 py-2 text-xs text-silver">
                            <span className="font-semibold text-ember">
                              {isHi ? 'देसी भोजन विकल्प: ' : 'Desi Whole-Food Swap: '}
                            </span>
                            {isHi ? g.hindiDesiFoodSwap : g.desiFoodSwap}
                            {isBoth && (
                              <span className="mt-0.5 block text-[11px] text-mute">{g.hindiDesiFoodSwap}</span>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Share / PDF Action Bar */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 px-2.5 text-xs"
                            loading={busyKey === `${g.id}-view`}
                            onClick={() => void runGuidePdf(g, 'view')}
                          >
                            <ExternalLink className="size-3.5" />
                            {isHi ? 'PDF देखें' : 'View PDF'}
                          </Button>
                          <ProgressButton
                            size="sm"
                            variant="outline"
                            className="h-8 px-2.5 text-xs"
                            onAction={() => runGuidePdf(g, 'pdf')}
                          >
                            <FileText className="size-3.5" />
                            PDF
                          </ProgressButton>
                          <ProgressButton
                            size="sm"
                            variant="outline"
                            className="h-8 px-2.5 text-xs"
                            onAction={() => runGuidePdf(g, 'share')}
                          >
                            <Share2 className="size-3.5" />
                            {isHi ? 'शेयर' : 'Share'}
                          </ProgressButton>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 px-2.5 text-xs"
                            onClick={() => void copyText(g.id, shareMsg)}
                          >
                            {copiedId === g.id ? <Check className="size-3.5 text-lime" /> : <Copy className="size-3.5" />}
                            {copiedId === g.id ? (isHi ? 'कॉपीड' : 'Copied') : isHi ? 'कॉपी' : 'Copy'}
                          </Button>
                          {memberPhone ? (
                            <MessageButtons
                              phone={memberPhone}
                              text={shareMsg}
                              context={`supplement guide ${g.title}`}
                            />
                          ) : (
                            <a
                              href={whatsappShareHref(shareMsg)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex h-8 items-center gap-1.5 rounded-[10px] border border-lime/30 bg-lime/[0.08] px-3 text-xs font-medium text-lime transition-colors hover:border-lime/55 hover:bg-lime/[0.16]"
                            >
                              <Send className="size-3.5" />
                              WhatsApp
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </>
      )}

      {/* SECTION 2: GOAL SUPPLEMENT STACKS (4 CURATED + LOCAL CUSTOM STACKS) */}
      {section === 'stacks' && (
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
          {allStacks.map((st) => {
            const isCustom = st.id.startsWith('custom-stack-')
            const open = expandedStackId === st.id
            const shareMsg = supplementStackShareText({
              stack: st,
              memberName,
              gymName: settings?.gym_name,
              lang,
            })

            return (
              <article key={st.id} className="panel overflow-hidden">
                <div className="relative flex min-h-32 w-full flex-col justify-between gap-3 overflow-hidden border-b border-line-soft bg-ink p-3 sm:p-3.5">
                  <img
                    src={st.image}
                    alt={st.title}
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-50"
                    loading="lazy"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-coal via-coal/75 to-transparent" />

                  <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                      <Stamp status="active">
                        {isHi ? LEVEL_LABELS_HI[st.level] : st.level}
                      </Stamp>
                      {isCustom && (
                        <span className="rounded-md border border-primary/40 bg-primary/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                          <Sparkles className="mr-1 inline size-2.5" />
                          Custom Local
                        </span>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className="num rounded-lg border border-amber/40 bg-ink/85 px-2 py-0.5 font-mono text-[11px] font-bold text-amber">
                        {st.monthlyInr}
                      </span>
                      {isCustom && (
                        <HoldToConfirmButton
                          size="icon"
                          variant="ghost"
                          className="size-7 bg-ink/70"
                          aria-label="Hold to delete custom stack"
                          onConfirm={() => {
                            persistCustomStacks(customStacks.filter((c) => c.id !== st.id))
                            toast.success('Custom stack removed')
                          }}
                        >
                          <Trash2 className="size-3.5" />
                        </HoldToConfirmButton>
                      )}
                    </div>
                  </div>

                  <div className="relative z-10 min-w-0">
                    <h3 className="font-display text-lg leading-tight font-bold tracking-wide text-white uppercase">
                      {isHi ? st.hindiTitle : st.title}
                    </h3>
                    <p className="mt-0.5 truncate text-[11.5px] text-silver/90">
                      {isHi ? st.hindiGoal : st.goal}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-3 p-3.5 sm:p-4">
                  <div className="rounded-xl border border-lime/25 bg-lime/[0.06] px-3 py-2 text-xs text-silver">
                    <span className="font-semibold text-lime">{isHi ? 'डाइट नियम: ' : 'Food-First Rule: '}</span>
                    {isHi ? st.hindiDietNote : st.dietNote}
                    {isBoth && <span className="mt-0.5 block text-[11px] text-mute">{st.hindiDietNote}</span>}
                  </div>

                  {/* Daily Stack Items */}
                  <ol className="flex flex-col gap-2">
                    {st.items.map((item, idx) => (
                      <li
                        key={idx}
                        className="flex items-start justify-between gap-2.5 rounded-xl border border-line-soft bg-ink/70 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-white">
                            {idx + 1}. {isHi ? item.hindiName : item.name}
                          </div>
                          {isBoth && item.hindiName !== item.name && (
                            <div className="text-[11px] text-dim">{item.hindiName}</div>
                          )}
                          <div className="mt-0.5 text-[11px] text-mute">
                            ⏰ {isHi ? item.hindiTiming : item.timing}
                          </div>
                        </div>
                        <span className="num shrink-0 rounded-lg border border-primary/30 bg-primary/10 px-2 py-0.5 font-mono text-[10.5px] font-bold text-ember">
                          {item.dose}
                        </span>
                      </li>
                    ))}
                  </ol>

                  <div className="flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => setExpandedStackId(open ? null : st.id)}
                      className="inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] font-semibold text-ember hover:text-white"
                    >
                      {open ? (
                        <>
                          <ChevronUp className="size-3.5" />
                          {isHi ? 'कोच टिप्स छुपाएँ' : 'Hide Coach Tips'}
                        </>
                      ) : (
                        <>
                          <ChevronDown className="size-3.5" />
                          {isHi ? 'कोच निर्देश देखें' : 'Coach Guidelines'}
                        </>
                      )}
                    </button>
                  </div>

                  {open && (
                    <ul className="flex flex-col gap-1.5 rounded-xl border border-line-soft bg-ink/60 p-3 text-xs text-silver">
                      {(isHi ? st.hindiCoachTips : st.coachTips).map((tip, i) => (
                        <li key={i}>
                          ✓ {tip}
                          {isBoth && st.hindiCoachTips[i] && (
                            <span className="mt-0.5 block text-[11px] text-mute">{st.hindiCoachTips[i]}</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}

                  {/* Share / PDF Action Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 px-2.5 text-xs"
                        loading={busyKey === `${st.id}-view`}
                        onClick={() => void runStackPdf(st, 'view')}
                      >
                        <ExternalLink className="size-3.5" />
                        {isHi ? 'PDF देखें' : 'View PDF'}
                      </Button>
                      <ProgressButton
                        size="sm"
                        variant="outline"
                        className="h-8 px-2.5 text-xs"
                        onAction={() => runStackPdf(st, 'pdf')}
                      >
                        <FileText className="size-3.5" />
                        PDF
                      </ProgressButton>
                      <ProgressButton
                        size="sm"
                        variant="outline"
                        className="h-8 px-2.5 text-xs"
                        onAction={() => runStackPdf(st, 'share')}
                      >
                        <Share2 className="size-3.5" />
                        {isHi ? 'शेयर' : 'Share'}
                      </ProgressButton>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 px-2.5 text-xs"
                        onClick={() => void copyText(st.id, shareMsg)}
                      >
                        {copiedId === st.id ? <Check className="size-3.5 text-lime" /> : <Copy className="size-3.5" />}
                        {copiedId === st.id ? (isHi ? 'कॉपीड' : 'Copied') : isHi ? 'कॉपी' : 'Copy'}
                      </Button>
                      {memberPhone ? (
                        <MessageButtons
                          phone={memberPhone}
                          text={shareMsg}
                          context={`supplement stack ${st.title}`}
                        />
                      ) : (
                        <a
                          href={whatsappShareHref(shareMsg)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-8 items-center gap-1.5 rounded-[10px] border border-lime/30 bg-lime/[0.08] px-3 text-xs font-medium text-lime transition-colors hover:border-lime/55 hover:bg-lime/[0.16]"
                        >
                          <Send className="size-3.5" />
                          WhatsApp
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* SECTION 3: 5-POINT AUTHENTICITY & SAFETY CHECKLIST */}
      {section === 'safety' && (
        <section className="panel flex flex-col gap-4 p-4 sm:p-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <SectionTitle>
              {isHi ? 'असली सप्लीमेंट और FSSAI सुरक्षा गाइड' : 'Fake-Supplement & FSSAI Safety Checklist'}
            </SectionTitle>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => void copyText('safety-checklist', safetyShareText)}
              >
                {copiedId === 'safety-checklist' ? <Check className="size-3.5 text-lime" /> : <Copy className="size-3.5" />}
                {isHi ? 'चेकलिस्ट कॉपी करें' : 'Copy Checklist'}
              </Button>
              {memberPhone ? (
                <MessageButtons
                  phone={memberPhone}
                  text={safetyShareText}
                  context="supplement safety checklist"
                />
              ) : (
                <a
                  href={whatsappShareHref(safetyShareText)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-lime/30 bg-lime/[0.08] px-3 text-xs font-medium text-lime transition-colors hover:border-lime/55 hover:bg-lime/[0.16]"
                >
                  <Send className="size-3.5" />
                  WhatsApp
                </a>
              )}
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-amber/35 bg-amber/[0.08] p-3 text-xs text-silver">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber" />
            <span>
              {isHi
                ? 'यह गाइड केवल सामान्य फिटनेस शिक्षा के लिए है। किडनी, लिवर, थायरॉइड, गर्भावस्था या किसी भी मेडिकल स्थिति में सप्लीमेंट शुरू करने से पहले डॉक्टर की सलाह अवश्य लें।'
                : 'Educational gym guidance only. Members with kidney, liver, thyroid, cardiac conditions, pregnancy, or prescription medications should consult a qualified physician before starting any supplement.'}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {SUPPLEMENT_SAFETY_CHECKLIST.map((item, idx) => (
              <div
                key={item.title}
                className="flex items-start gap-3 rounded-xl border border-line-soft bg-ink/70 p-3.5"
              >
                <div className="grid size-8 shrink-0 place-items-center rounded-lg border border-lime/35 bg-lime/10 font-mono text-xs font-bold text-lime">
                  0{idx + 1}
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-semibold text-white">
                    {isHi ? item.hindiTitle : item.title}
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-silver">
                    {isHi ? item.hindiDetail : item.detail}
                  </p>
                  {isBoth && (
                    <p className="mt-1 text-[11px] leading-relaxed text-mute">
                      {item.hindiTitle}: {item.hindiDetail}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Custom Browser-Saved Coach Stack Composer (0 DB Cost, max 6) */}
      <Dialog
        open={stackModalOpen}
        onOpenChange={setStackModalOpen}
        kicker={`Zero-DB Coach Composer · ${localStackQuota.used}/${localStackQuota.max} Local Stacks`}
        title={isHi ? 'कस्टम सप्लीमेंट स्टैक बनाएँ' : 'Build Custom Supplement Stack'}
        width="max-w-lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setStackModalOpen(false)}>
              {isHi ? 'रद्द करें' : 'Cancel'}
            </Button>
            <Button onClick={saveCustomStack}>
              {isHi ? 'स्टैक सेव करें' : 'Save & Share Stack'}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label={isHi ? 'स्टैक नाम *' : 'Stack Title *'}>
              <Input
                value={stackDraft.title}
                onChange={(e) => setStackDraft((d) => ({ ...d, title: e.target.value }))}
                placeholder="e.g. Rohit's Veg Strength Stack"
              />
            </Field>
            <Field label={isHi ? 'हिंदी नाम (वैकल्पिक)' : 'Hindi Title (optional)'}>
              <Input
                value={stackDraft.hindiTitle}
                onChange={(e) => setStackDraft((d) => ({ ...d, hindiTitle: e.target.value }))}
                placeholder="रोहित का वेज स्ट्रेंथ स्टैक"
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label={isHi ? 'लेवल' : 'Level'}>
              <NativeSelect
                value={stackDraft.level}
                onChange={(e) => setStackDraft((d) => ({ ...d, level: e.target.value as SupplementStack['level'] }))}
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </NativeSelect>
            </Field>
            <Field label={isHi ? 'लक्ष्य' : 'Goal'}>
              <Input
                value={stackDraft.goal}
                onChange={(e) => setStackDraft((d) => ({ ...d, goal: e.target.value }))}
                placeholder="Fat Loss & Strength"
              />
            </Field>
            <Field label={isHi ? 'मासिक बजट' : 'Monthly Est.'}>
              <Input
                value={stackDraft.monthlyInr}
                onChange={(e) => setStackDraft((d) => ({ ...d, monthlyInr: e.target.value }))}
                placeholder="₹2,200/mo"
              />
            </Field>
          </div>

          <Field label={isHi ? 'जल्दी जोड़ें (गाइड टैप करें)' : 'Quick-Insert from Guides'}>
            <div className="flex flex-wrap gap-1.5">
              {SUPPLEMENT_GUIDES.slice(0, 6).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() =>
                    setStackDraft((d) => ({
                      ...d,
                      itemsText: `${d.itemsText.trim()}\n${g.title} | ${g.dosage} | ${g.timing}`.trim(),
                    }))
                  }
                  className="cursor-pointer rounded-lg border border-line-soft bg-ink/80 px-2 py-1 font-mono text-[10.5px] text-silver transition-colors hover:border-primary hover:text-white"
                >
                  + {g.title.split('(')[0]?.trim()}
                </button>
              ))}
            </div>
          </Field>

          <Field label={isHi ? 'आइटम्स (एक लाइन: नाम | मात्रा | समय)' : 'Stack Schedule (1 per line: Name | Dose | Timing)'}>
            <Textarea
              rows={4}
              value={stackDraft.itemsText}
              onChange={(e) => setStackDraft((d) => ({ ...d, itemsText: e.target.value }))}
            />
          </Field>

          <Field label={isHi ? 'डाइट नियम' : 'Food-First Diet Rule'}>
            <Input
              value={stackDraft.dietNote}
              onChange={(e) => setStackDraft((d) => ({ ...d, dietNote: e.target.value }))}
            />
          </Field>

          <Field label={isHi ? 'कोच निर्देश (एक लाइन में एक)' : 'Coach Tips (one per line)'}>
            <Textarea
              rows={2}
              value={stackDraft.coachTipsText}
              onChange={(e) => setStackDraft((d) => ({ ...d, coachTipsText: e.target.value }))}
            />
          </Field>
        </div>
      </Dialog>
    </div>
  )
}
