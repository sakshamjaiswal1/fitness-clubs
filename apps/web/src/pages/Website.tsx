import { days, range } from '@config/hours'
import { useRef, useState } from 'react'
import { ArrowUp, ArrowDown, Check, Eye, Globe, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { useSettings, useSaveSettings } from '@/lib/queries'
import { Button, Field, Input, Textarea, SectionTitle } from '@/components/ui'
import { PageHeader } from '@/components/AppShell'
import {
  base,
  localReview,
  reviewKey,
  readDesign,
  imagePath,
  sections,
  photos,
  type Website as Design,
  type Section,
} from '@config/website'
import { useCatalog } from '@clubs/api/src/catalog'
import { Landing } from './Home'

function Switch({ on, label, change }: { on: boolean; label: string; change: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={change}
      className={
        'inline-flex w-11 shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors ' +
        (on ? 'bg-primary' : 'bg-iron')
      }
    >
      <span className={'size-4 rounded-full bg-white transition-transform ' + (on ? 'translate-x-5' : '')} />
    </button>
  )
}
export default function Website() {
  const { data, isLoading } = useSettings()
  if (isLoading) return <p role="status">Loading website…</p>
  if (!data) return <p role="alert">Could not load website settings. Refresh to try again.</p>
  return <Editor key={data.organization_id} org={data.organization_id} initial={readDesign(data.website)} />
}
function Editor({ org, initial }: { org: string; initial: Design }) {
  const [draft, edit] = useState(initial)
  const [saved, remember] = useState(initial)
  const [preview, setPreview] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const catalog = useCatalog()
  const save = useSaveSettings()
  const invalidWeek = draft.week.some((slot) => slot !== '' && !range(slot))
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved)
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
  async function publish() {
    try {
      if (localReview) localStorage.setItem(reviewKey, JSON.stringify(draft))
      else await save.mutateAsync({ organization_id: org, website: draft })
      remember(draft)
      toast.success(localReview ? 'Saved in this browser' : 'Website published')
    } catch {
      toast.error('Could not publish. Your edits are still here.')
    }
  }
  return (
    <>
      <PageHeader
        kicker="Owner tools"
        title="Website"
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => {
                setPreview(true)
                dialog.current?.showModal()
                dialog.current?.scrollTo(0, 0)
              }}
            >
              <Eye size={17} />
              Preview
            </Button>
            <Button
              loading={save.isPending}
              disabled={invalidWeek || !dirty || !draft.headline.trim() || !draft.accent.trim()}
              onClick={publish}
            >
              <Globe size={17} />
              {localReview ? 'Save locally' : 'Publish'}
            </Button>
          </>
        }
      />
      <p className="mb-5 text-sm text-silver">
        {dirty ? 'Unsaved changes' : 'Current website'} · {catalog.site.shortName}.{' '}
        {localReview
          ? 'Local review only. Edits stay in this browser.'
          : 'Publishing updates the homepage and sign-in page.'}
      </p>
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <section className="panel grid gap-5 p-5">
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
              <div className="grid grid-cols-4 gap-2">
                {(Object.keys(photos) as Design['photo'][]).map((id) => (
                  <button
                    key={id}
                    className={
                      'cursor-pointer overflow-hidden rounded-lg border-2 ' +
                      (id === draft[key] ? 'border-ember' : 'border-transparent')
                    }
                    aria-pressed={id === draft[key]}
                    onClick={() => edit({ ...draft, [key]: id })}
                  >
                    <img className="h-16 w-full object-cover" alt={photos[id]} src={imagePath(id)} />
                  </button>
                ))}
              </div>
            </fieldset>
          ))}
        </section>
        <div className="grid gap-5">
          <section className="panel p-5">
            <SectionTitle>Page sections</SectionTitle>
            <p className="my-4 text-sm text-mute">
              Use the arrows to change the order below the hero. Navigation follows visible sections.
            </p>
            <ol>
              {draft.order.map((key, i) => (
                <li key={key} className="flex items-center gap-1 border-t border-line py-2">
                  <span className="mr-auto text-sm">{sections[key]}</span>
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
          <section className="panel p-5">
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
                        <div className="flex min-w-0 flex-1 basis-56 items-center gap-1">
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
          <section className="panel p-5">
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
            <Button variant="outline" disabled={!dirty} onClick={() => edit(saved)}>
              Discard edits
            </Button>
            <Button variant="ghost" onClick={() => edit(base)}>
              <RotateCcw size={15} />
              Restore club defaults
            </Button>
          </div>
        </div>
      </div>
      <dialog
        aria-label="Website preview"
        className="club-dialog fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-auto bg-ink"
        ref={dialog}
        onClose={() => setPreview(false)}
      >
        {preview && <Landing catalog={catalog} design={draft} preview={() => dialog.current?.close()} />}
      </dialog>
    </>
  )
}
