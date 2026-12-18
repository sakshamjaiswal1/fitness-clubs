import { days, range } from '@config/hours'
import {
  MAX_CLUB_REELS,
  canonicalInstagramReelUrl,
  formatReelDate,
  instagramReelsTabUrl,
  normalizeInstagramHandle,
  validateInstagramHandle,
  type ClubReel,
} from '@config/instagram'
import { useRef, useState, type ChangeEvent } from 'react'
import {
  ArrowUp,
  ArrowDown,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  Film,
  Globe,
  Link2,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react'
import InstagramIcon from '@modules/components/InstagramIcon'
import { toast } from 'sonner'
import { useInstagramSyncStatus, useSettings, useSaveSettings, useSyncInstagramReels } from '@/lib/queries'
import { uploadClubReelVideo } from '@/lib/mediaUpload'
import { Button, Field, Input, Textarea, SectionTitle } from '@/components/ui'
import { ProgressButton, SquashToggle } from '@/components/interactions'
import { PageHeader } from '@/components/AppShell'
import {
  base,
  localReview,
  reviewKey,
  reviewInstagramKey,
  readDesign,
  readLocalInstagramHandle,
  imagePath,
  sections,
  photos,
  type Website as Design,
  type Section,
} from '@config/website'
import { site as clientDefaults } from '@config/site'
import { useCatalog } from '@clubs/api/src/catalog'
import { Landing } from './Home'

function Switch({ on, label, change }: { on: boolean; label: string; change: () => void }) {
  return <SquashToggle checked={on} onChange={() => change()} label={label} size="sm" />
}

export default function Website() {
  const { data, isLoading } = useSettings()
  if (isLoading) return <p role="status">Loading website…</p>
  if (!data) return <p role="alert">Could not load website settings. Refresh to try again.</p>
  const localIg = readLocalInstagramHandle()
  const initialIg = localIg !== null ? localIg : normalizeInstagramHandle(data.instagram_handle ?? '')
  return (
    <Editor
      key={data.organization_id}
      org={data.organization_id}
      initial={readDesign(data.website)}
      initialInstagram={initialIg}
    />
  )
}

function Editor({ org, initial, initialInstagram }: { org: string; initial: Design; initialInstagram: string }) {
  const [draft, edit] = useState(initial)
  const [saved, remember] = useState(initial)
  const [igHandle, setIgHandle] = useState(initialInstagram)
  const [savedIg, setSavedIg] = useState(initialInstagram)
  const [reelUrlInput, setReelUrlInput] = useState('')
  const [reelTitleInput, setReelTitleInput] = useState('')
  const [reelTagInput, setReelTagInput] = useState('')
  const [reelDateInput, setReelDateInput] = useState(() => new Date().toISOString().slice(0, 10))
  const [uploadingReel, setUploadingReel] = useState(false)
  const [preview, setPreview] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const catalog = useCatalog()
  const save = useSaveSettings()
  const { data: syncStatus } = useInstagramSyncStatus(!localReview)
  const runSync = useSyncInstagramReels()

  const normalizedIg = normalizeInstagramHandle(igHandle)
  const igError = validateInstagramHandle(igHandle)
  const defaultIg = normalizeInstagramHandle(clientDefaults.instagramHandle ?? '')
  const effectiveIg = normalizedIg || defaultIg
  const invalidWeek = draft.week.some((slot) => slot !== '' && !range(slot))
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved) || normalizedIg !== savedIg

  function move(i: number, delta: number) {
    const order = [...draft.order]
    const [item] = order.splice(i, 1)
    order.splice(i + delta, 0, item)
    edit({ ...draft, order })
  }

  function toggle(key: Section) {
    edit({
      ...draft,
      hidden: draft.hidden.includes(key) ? draft.hidden.filter((id) => id !== key) : [...draft.hidden, key],
    })
  }

  function addReelByUrl() {
    if (draft.reels.length >= MAX_CLUB_REELS) {
      toast.error(`Maximum ${MAX_CLUB_REELS} reels per club`)
      return
    }
    const cleanUrl = canonicalInstagramReelUrl(reelUrlInput)
    if (!cleanUrl) {
      toast.error('Paste a valid Instagram Reel URL (e.g. https://www.instagram.com/reel/...)')
      return
    }
    const next: ClubReel = {
      id: 'reel-' + crypto.randomUUID().slice(0, 8),
      title: reelTitleInput.trim().slice(0, 80) || 'Club highlight reel',
      ...(reelTagInput.trim() ? { tag: reelTagInput.trim().slice(0, 28) } : {}),
      ...(reelDateInput ? { postedOn: reelDateInput } : {}),
      source: 'manual',
      instagramUrl: cleanUrl,
    }
    edit({ ...draft, reels: [...draft.reels, next] })
    setReelUrlInput('')
    setReelTitleInput('')
    setReelTagInput('')
    toast.success('Instagram Reel added to draft')
  }

  async function handleVideoUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (draft.reels.length >= MAX_CLUB_REELS) {
      toast.error(`Maximum ${MAX_CLUB_REELS} reels per club`)
      return
    }
    if (localReview) {
      toast.error('HD video uploads to Supabase Storage are disabled in local review mode. Paste a Reel URL to preview locally or upload on the hosted site.')
      return
    }
    setUploadingReel(true)
    try {
      const { videoUrl, posterUrl } = await uploadClubReelVideo(org, file)
      const cleanIgUrl = canonicalInstagramReelUrl(reelUrlInput)
      const defaultTitle = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim().slice(0, 80)
      const next: ClubReel = {
        id: 'vid-' + crypto.randomUUID().slice(0, 8),
        title: reelTitleInput.trim().slice(0, 80) || defaultTitle || 'Club training reel',
        ...(reelTagInput.trim() ? { tag: reelTagInput.trim().slice(0, 28) } : {}),
        ...(reelDateInput ? { postedOn: reelDateInput } : {}),
        source: 'manual',
        videoUrl,
        ...(posterUrl ? { posterUrl } : {}),
        ...(cleanIgUrl ? { instagramUrl: cleanIgUrl } : {}),
      }
      edit((d) => ({ ...d, reels: [...d.reels, next] }))
      setReelUrlInput('')
      setReelTitleInput('')
      setReelTagInput('')
      toast.success('HD Reel video uploaded — click Publish to go live')
    } catch (err) {
      toast.error((err as Error).message || 'Could not upload reel video')
    } finally {
      setUploadingReel(false)
    }
  }

  function moveReel(i: number, delta: number) {
    const next = [...draft.reels]
    const [item] = next.splice(i, 1)
    next.splice(i + delta, 0, item)
    edit({ ...draft, reels: next })
  }

  function updateReel(id: string, patch: Partial<ClubReel>) {
    edit({
      ...draft,
      reels: draft.reels.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    })
  }

  function removeReel(id: string) {
    edit({ ...draft, reels: draft.reels.filter((r) => r.id !== id) })
  }

  async function syncFromInstagram() {
    if (localReview) {
      toast.error('Instagram auto-sync writes to hosted club storage — run it on the hosted site or Settings.')
      return
    }
    try {
      const res = await runSync.mutateAsync(draft)
      edit((d) => ({ ...d, reels: res.reels }))
      remember((s) => ({ ...s, reels: res.reels }))
      toast.success(`Synced ${res.synced} autoplaying Instagram ${res.synced === 1 ? 'reel' : 'reels'}`)
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  async function publish() {
    if (igError) {
      toast.error(igError)
      throw new Error(igError)
    }
    try {
      if (localReview) {
        localStorage.setItem(reviewKey, JSON.stringify(draft))
        localStorage.setItem(reviewInstagramKey, normalizedIg)
      } else {
        await save.mutateAsync({
          organization_id: org,
          website: draft,
          instagram_handle: normalizedIg,
        })
      }
      remember(draft)
      setIgHandle(normalizedIg)
      setSavedIg(normalizedIg)
      toast.success(localReview ? 'Saved in this browser' : 'Website published')
    } catch {
      toast.error('Could not publish. Your edits are still here.')
      throw new Error('Could not publish')
    }
  }

  return (
    <>
      <PageHeader
        kicker="Owner tools"
        title="Website"
        actions={
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
            <Button
              variant="outline"
              className="w-full sm:w-auto"
              onClick={() => {
                setPreview(true)
                dialog.current?.showModal()
                dialog.current?.scrollTo(0, 0)
              }}
            >
              <Eye size={17} />
              Preview
            </Button>
            <ProgressButton
              size="md"
              variant="primary"
              doneLabel="Published"
              className="w-full sm:w-auto"
              disabled={invalidWeek || Boolean(igError) || !dirty || !draft.headline.trim() || !draft.accent.trim()}
              onAction={publish}
            >
              <Globe size={17} />
              {localReview ? 'Save locally' : 'Publish'}
            </ProgressButton>
          </div>
        }
      />
      <p className="mb-5 text-sm text-silver">
        {dirty ? 'Unsaved changes' : 'Current website'} · {catalog.site.shortName}.{' '}
        {localReview
          ? 'Local review only. Edits stay in this browser.'
          : 'Publishing updates the homepage and sign-in page.'}
      </p>
      <div className="grid min-w-0 items-start gap-5 xl:grid-cols-2">
        <div className="grid min-w-0 gap-5">
          <section className="panel grid min-w-0 gap-5 p-4 sm:p-5">
            <SectionTitle>Look and feel</SectionTitle>
            <div className="grid grid-cols-2 gap-3">
              {(['arena', 'studio'] as const).map((layout) => (
                <button
                  key={layout}
                  onClick={() => edit({ ...draft, layout })}
                  aria-pressed={layout === draft.layout}
                  className={
                    'cursor-pointer rounded-xl border-2 p-3 text-left ' +
                    layout +
                    (layout === draft.layout ? ' border-ember' : ' border-transparent')
                  }
                  style={{ background: 'var(--paper)', color: 'var(--pen)' }}
                >
                  <span className="flex items-center justify-between text-sm font-semibold capitalize">
                    {layout}
                    {layout === draft.layout && <Check size={17} />}
                  </span>
                  <span
                    className="mt-3 block text-2xl"
                    style={{ fontFamily: layout === 'arena' ? 'Anton' : 'Fraunces Variable', fontStyle: 'italic' }}
                  >
                    {layout === 'arena' ? 'TRAIN HARD' : 'Move well'}
                  </span>
                </button>
              ))}
            </div>
            <Field label="Headline">
              <Input
                value={draft.headline}
                maxLength={32}
                onChange={(e) => edit({ ...draft, headline: e.target.value })}
              />
            </Field>
            <Field label="Highlighted line">
              <Input value={draft.accent} maxLength={32} onChange={(e) => edit({ ...draft, accent: e.target.value })} />
            </Field>
            <Field label="Introduction">
              <Textarea value={draft.intro} maxLength={180} onChange={(e) => edit({ ...draft, intro: e.target.value })} />
            </Field>
            {(['photo', 'loginPhoto'] as const).map((key) => (
              <fieldset key={key}>
                <legend className="label-caps mb-3">{key === 'photo' ? 'Homepage photo' : 'Sign-in photo'}</legend>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {(Object.keys(photos) as Design['photo'][]).map((id) => (
                    <button
                      key={id}
                      type="button"
                      title={photos[id]}
                      className={
                        'group relative cursor-pointer overflow-hidden rounded-lg border-2 text-left ' +
                        (id === draft[key] ? 'border-ember' : 'border-transparent')
                      }
                      aria-pressed={id === draft[key]}
                      onClick={() => edit({ ...draft, [key]: id })}
                    >
                      <img className="h-16 w-full object-cover" alt={photos[id]} src={imagePath(id)} />
                      <span className="block truncate bg-ink/85 px-1.5 py-1 text-[10px] font-medium text-silver">
                        {photos[id]}
                      </span>
                    </button>
                  ))}
                </div>
              </fieldset>
            ))}
          </section>

          <section className="panel grid min-w-0 gap-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SectionTitle>Instagram &amp; Reels</SectionTitle>
              <div className="flex items-center gap-2">
                {syncStatus?.connected && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    loading={runSync.isPending}
                    onClick={syncFromInstagram}
                  >
                    <RefreshCw size={14} />
                    Sync Reels
                  </Button>
                )}
                <span className="font-mono text-xs text-mute">
                  {draft.reels.filter((r) => !r.hidden).length}/{MAX_CLUB_REELS} visible
                </span>
              </div>
            </div>
            <p className="text-sm text-mute">
              White-labeled for your club. Add your Instagram username (also editable in Settings) to show the optional
              Reels section, and upload up to {MAX_CLUB_REELS} vertical HD MP4 clips for automatic muted playback on your
              homepage.
            </p>
            <Field label="Instagram username">
              <div className="relative">
                <InstagramIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-mute" />
                <Input
                  value={igHandle}
                  onChange={(e) => setIgHandle(e.target.value)}
                  placeholder={defaultIg ? `@${defaultIg} or paste Instagram link` : 'e.g. yourclub.fitness'}
                  className="pl-10 font-mono"
                  autoCapitalize="none"
                />
              </div>
              {igError ? (
                <span role="alert" className="text-xs text-danger">
                  {igError}
                </span>
              ) : (
                effectiveIg && (
                  <a
                    href={instagramReelsTabUrl(effectiveIg)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-xs text-ember hover:underline"
                  >
                    @{effectiveIg} · Open Instagram Reels
                    <ExternalLink size={12} />
                  </a>
                )
              )}
            </Field>

            <div className="grid gap-3 rounded-xl border border-line-soft bg-ink/60 p-3.5">
              <div className="label-caps">Add a featured reel</div>
              <div className="grid gap-2.5 sm:grid-cols-3">
                <Field label="Short caption" className="sm:col-span-2">
                  <Input
                    value={reelTitleInput}
                    maxLength={80}
                    placeholder="e.g. 180 kg deadlift PR"
                    onChange={(e) => setReelTitleInput(e.target.value)}
                  />
                </Field>
                <Field label="Date">
                  <Input type="date" value={reelDateInput} onChange={(e) => setReelDateInput(e.target.value)} />
                </Field>
                <Field label="Tag (optional)" className="sm:col-span-3">
                  <Input
                    value={reelTagInput}
                    maxLength={28}
                    placeholder="e.g. Coaching, PR Lift"
                    onChange={(e) => setReelTagInput(e.target.value)}
                  />
                </Field>
              </div>
              <Field label="Instagram Reel link (optional when uploading MP4)">
                <div className="relative">
                  <Link2 className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-mute" />
                  <Input
                    value={reelUrlInput}
                    placeholder="https://www.instagram.com/reel/..."
                    className="pl-10 font-mono text-xs"
                    onChange={(e) => setReelUrlInput(e.target.value)}
                  />
                </div>
              </Field>
              <div className="flex flex-wrap gap-2">
                <input
                  ref={fileInput}
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime"
                  className="hidden"
                  onChange={handleVideoUpload}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  loading={uploadingReel}
                  disabled={draft.reels.length >= MAX_CLUB_REELS}
                  onClick={() => fileInput.current?.click()}
                >
                  <Upload size={15} />
                  Upload HD MP4 (Autoplay)
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!reelUrlInput.trim() || draft.reels.length >= MAX_CLUB_REELS}
                  onClick={addReelByUrl}
                >
                  <Plus size={15} />
                  Add Reel URL
                </Button>
              </div>
            </div>

            {draft.reels.length > 0 && (
              <ul className="grid gap-2.5">
                {draft.reels.map((reel, idx) => (
                  <li
                    key={reel.id}
                    className={
                      'flex flex-wrap items-center gap-3 rounded-xl border border-line bg-ink/70 p-2.5 ' +
                      (reel.hidden ? 'opacity-55' : '')
                    }
                  >
                    <div className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg border border-line-soft bg-coal text-ember">
                      {reel.posterUrl ? (
                        <img src={reel.posterUrl} alt="" className="size-full object-cover" />
                      ) : (
                        <Film size={18} />
                      )}
                    </div>
                    <div className="grid min-w-0 flex-1 gap-1.5">
                      <Input
                        value={reel.title}
                        maxLength={80}
                        aria-label={`Caption for reel ${idx + 1}`}
                        onChange={(e) => updateReel(reel.id, { title: e.target.value })}
                      />
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-mute">
                        <span>
                          {reel.source === 'instagram'
                            ? 'Synced from Instagram'
                            : reel.videoUrl
                              ? 'HD Autoplay Video'
                              : 'Instagram Reel Link'}
                        </span>
                        {reel.postedOn && <span>· {formatReelDate(reel.postedOn)}</span>}
                        {reel.hidden && <span className="text-ember">· Hidden</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={reel.hidden ? `Show reel ${idx + 1}` : `Hide reel ${idx + 1}`}
                        title={reel.hidden ? 'Show on website' : 'Hide from website'}
                        onClick={() => updateReel(reel.id, { hidden: !reel.hidden })}
                      >
                        {reel.hidden ? <EyeOff size={15} /> : <Eye size={15} />}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Move reel ${idx + 1} up`}
                        disabled={idx === 0}
                        onClick={() => moveReel(idx, -1)}
                      >
                        <ArrowUp size={15} />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Move reel ${idx + 1} down`}
                        disabled={idx === draft.reels.length - 1}
                        onClick={() => moveReel(idx, 1)}
                      >
                        <ArrowDown size={15} />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Remove reel ${idx + 1}`}
                        onClick={() => removeReel(reel.id)}
                      >
                        <Trash2 size={15} />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="grid min-w-0 gap-5">
          <section className="panel min-w-0 p-4 sm:p-5">
            <SectionTitle>Page sections</SectionTitle>
            <p className="my-4 text-sm text-mute">
              Use the arrows to change the order below the hero. Navigation follows visible sections. Instagram Reels is
              optional and appears only when toggled on with an Instagram username or featured reels.
            </p>
            <ol>
              {draft.order.map((key, i) => (
                <li key={key} className="flex items-center gap-1 border-t border-line py-2">
                  <div className="mr-auto min-w-0">
                    <span className="text-sm">{sections[key]}</span>
                    {key === 'reels' && !effectiveIg && draft.reels.length === 0 && (
                      <span className="ml-2 font-mono text-[11px] text-mute">(add Instagram username)</span>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={'Move ' + sections[key] + ' up'}
                    disabled={!i}
                    onClick={() => move(i, -1)}
                  >
                    <ArrowUp size={16} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={'Move ' + sections[key] + ' down'}
                    disabled={i === draft.order.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    <ArrowDown size={16} />
                  </Button>
                  <Switch label={sections[key]} on={!draft.hidden.includes(key)} change={() => toggle(key)} />
                </li>
              ))}
            </ol>
          </section>
          <section className="panel min-w-0 p-4 sm:p-5">
            <SectionTitle>Visiting hours</SectionTitle>
            <p className="mt-3 mb-4 text-sm text-mute">
              Public schedule in India time. This does not change attendance checkout.
            </p>
            {draft.week.length === 0 ? (
              <Button variant="outline" onClick={() => edit({ ...draft, week: days.map(() => '') })}>
                Add schedule
              </Button>
            ) : (
              <>
                {days.map((day, i) => {
                  const slot = draft.week[i]
                  const [start, end] = slot.split('-')
                  const change = (text: string) =>
                    edit({ ...draft, week: draft.week.map((old, j) => (j === i ? text : old)) })
                  return (
                    <div key={day} className="flex flex-wrap items-center gap-2 border-t border-line py-3">
                      <div className="flex w-28 items-center gap-3">
                        <Switch on={!!slot} label={'Open ' + day} change={() => change(slot ? '' : '09:00-17:00')} />
                        <span>{day.slice(0, 3)}</span>
                      </div>
                      {slot ? (
                        <div className="flex min-w-0 flex-1 basis-48 items-center gap-1">
                          <Input
                            aria-label={day + ' opens'}
                            className="px-1.5"
                            type="time"
                            value={start}
                            onChange={(e) => change(e.target.value + '-' + end)}
                          />
                          –
                          <Input
                            aria-label={day + ' closes'}
                            className="px-1.5"
                            type="time"
                            value={end}
                            onChange={(e) => change(start + '-' + e.target.value)}
                          />
                        </div>
                      ) : (
                        <span className="text-sm text-mute">Closed</span>
                      )}
                    </div>
                  )
                })}
                {invalidWeek && (
                  <p role="alert" className="text-danger">
                    Choose a closing time later than opening on the same day.
                  </p>
                )}
                <Button variant="ghost" onClick={() => edit({ ...draft, week: [] })}>
                  Hide schedule
                </Button>
              </>
            )}
          </section>
          <section className="panel min-w-0 p-4 sm:p-5">
            <SectionTitle>Display options</SectionTitle>
            {(
              [
                ['showLogo', 'Logo beside club name'],
                ['showChat', 'WhatsApp links'],
                ['showTrial', 'Free trial & callback booking'],
                ['motion', 'Animations and interactive 3D'],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="mt-5 flex items-center justify-between gap-3 text-sm">
                {label}
                <Switch label={label} on={draft[key]} change={() => edit({ ...draft, [key]: !draft[key] })} />
              </div>
            ))}
            <p className="mt-5 text-sm text-mute">
              WhatsApp needs a phone number in Settings. Contact details appear only when available. Reduced motion
              preferences take priority.
            </p>
          </section>
          <div className="flex flex-wrap justify-between gap-2">
            <Button
              variant="outline"
              disabled={!dirty}
              onClick={() => {
                edit(saved)
                setIgHandle(savedIg)
              }}
            >
              Discard edits
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                edit(base)
                setIgHandle(defaultIg)
              }}
            >
              <RotateCcw size={15} />
              Restore club defaults
            </Button>
          </div>
        </div>
      </div>
      <dialog
        aria-label="Website preview"
        className="club-dialog fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-x-hidden overflow-y-auto bg-ink"
        ref={dialog}
        onClose={() => setPreview(false)}
      >
        {preview && (
          <Landing
            catalog={catalog}
            design={draft}
            instagramHandleOverride={effectiveIg}
            preview={() => dialog.current?.close()}
          />
        )}
      </dialog>
    </>
  )
}
