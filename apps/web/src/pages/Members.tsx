import { useDeferredValue, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ChevronRight, Download, UserPlus, Users } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/AppShell'
import { Button, Empty, PlateAvatar, Skeleton, Stamp } from '@/components/ui'
import { ExpandableSearch, MagneticButton, SkeletonHandoff } from '@/components/interactions'
import { MemberDialog } from '@/components/dialogs'
import { downloadCsv } from '@/lib/export'
import { useDirectory } from '@/lib/queries'
import { daysBetween, durationLabel, fmtDate, inr, memberCode, relativeDays, todayISO } from '@/lib/format'
import { cn } from '@/lib/utils'

const filters = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'expiring', label: 'Expiring' },
  { id: 'expired', label: 'Expired' },
  { id: 'dues', label: 'Fees due' },
  { id: 'new', label: 'No plan' },
  { id: 'archived', label: 'Archived' },
] as const
type FilterId = (typeof filters)[number]['id']

export function ValidityBar({ start, end }: { start: string | null; end: string | null }) {
  if (!start || !end) return <div className="h-1 w-full rounded-full bg-ink" />
  const total = Math.max(1, daysBetween(start, end))
  const used = Math.min(total, Math.max(0, daysBetween(start, todayISO())))
  const left = 1 - used / total
  const color = left <= 0 ? 'bg-expired' : left < 0.25 ? 'bg-amber' : 'bg-lime'
  return (
    <div className="h-1 w-full overflow-hidden rounded-full bg-ink">
      <div
        className={cn('h-full rounded-full', color)}
        style={{ width: `${Math.max(left * 100, left > 0 ? 4 : 100)}%` }}
      />
    </div>
  )
}

export default function Members() {
  const [page, setPage] = useState(0)
  const [params, setParams] = useSearchParams()
  const filter = (params.get('f') as FilterId) || 'all'
  const [q, setQ] = useState('')
  const [newOpen, setNewOpen] = useState(false)
  const navigate = useNavigate()

  const { data, isLoading, isError } = useDirectory(useDeferredValue(q), filter, page)
  const counts = data?.counts ?? {}
  const rows = data?.rows ?? []
  return (
    <>
      <PageHeader
        kicker={`${counts.all ?? 0} members`}
        title="Members"
        actions={
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
            <Button
              variant="outline"
              disabled={rows.length === 0}
              className="w-full sm:w-auto"
              onClick={() => {
                downloadCsv(
                  `members-${filter}-${todayISO()}.csv`,
                  ['Code', 'Full Name', 'Phone', 'Gender', 'Status', 'Plan', 'Valid Till', 'Outstanding (INR)', 'Joined On'],
                  rows.map((m) => [
                    memberCode(m.member_no),
                    m.full_name,
                    m.phone,
                    m.gender,
                    m.status,
                    m.plan_name ?? '',
                    m.end_date ?? '',
                    m.outstanding,
                    m.joined_on,
                  ]),
                )
                toast.success(`Exported ${rows.length} members`)
              }}
            >
              <Download className="size-4" />
              Export CSV
            </Button>
            <MagneticButton className="w-full sm:w-auto" onClick={() => setNewOpen(true)}>
              <UserPlus className="size-4" />
              New member
            </MagneticButton>
          </div>
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <ExpandableSearch
          value={q}
          onChange={(next) => {
            setPage(0)
            setQ(next)
          }}
          placeholder="Name, phone or member code"
          className="lg:shrink-0"
        />
        <div className="no-scrollbar -mx-3 flex min-w-0 touch-pan-x gap-1.5 overflow-x-auto px-3 pb-1 lg:mx-0 lg:px-0 lg:pb-0">
          {filters.map((f) => {
            const on = f.id === filter
            return (
              <button
                key={f.id}
                onClick={() => {
                  setPage(0)
                  setParams(f.id === 'all' ? {} : { f: f.id }, { replace: true })
                }}
                className={cn(
                  'flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-xl border px-3.5 text-[13px] font-medium transition-colors',
                  on
                    ? 'border-primary/60 bg-primary/[0.1] text-white'
                    : 'border-line-soft bg-coal text-mute hover:text-silver',
                )}
              >
                {f.label}
                <span className={cn('num font-mono text-[11px]', on ? 'text-ember' : 'text-dim')}>
                  {counts[f.id] ?? 0}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="panel mt-4 overflow-hidden">
        <div className="hidden grid-cols-[minmax(220px,2fr)_minmax(130px,1.1fr)_minmax(150px,1.2fr)_minmax(120px,1fr)_92px_28px] items-center gap-4 border-b border-line-soft px-5 py-3 lg:grid">
          {['Member', 'Plan', 'Valid till', 'Fees', 'Last visit', ''].map((h) => (
            <span key={h} className="label-caps truncate">
              {h}
            </span>
          ))}
        </div>

        {isError ? (
          <p role="alert" className="p-4">
            Member list unavailable.
          </p>
        ) : (
          <SkeletonHandoff
            loading={isLoading}
            skeleton={
              <div className="flex flex-col gap-2 p-4">
                {Array.from({ length: 8 }, (_, i) => (
                  <Skeleton key={i} className="h-14" />
                ))}
              </div>
            }
          >
            {rows.length === 0 ? (
              <Empty icon={<Users className="size-5" />} label="No members" className="py-16" />
            ) : (
              <ul className="divide-y divide-line-soft">
            {rows.map((m) => (
              <li key={m.id}>
                <Link
                  to={`/admin/members/${m.id}`}
                  className="group grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 px-3 py-3 transition-colors hover:bg-white/[0.025] sm:px-5 lg:grid-cols-[minmax(220px,2fr)_minmax(130px,1.1fr)_minmax(150px,1.2fr)_minmax(120px,1fr)_92px_28px] lg:gap-4"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <PlateAvatar name={m.full_name} gender={m.gender} size={40} />
                    <div className="min-w-0">
                      <div className="truncate text-[14.5px] font-medium text-white">{m.full_name}</div>
                      <div className="truncate font-mono text-[11.5px] text-dim">
                        {memberCode(m.member_no)} · {m.phone}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 lg:hidden">
                    <Stamp
                      status={
                        m.status === 'new'
                          ? 'new'
                          : m.outstanding > 0
                            ? m.overdue_amount > 0
                              ? 'overdue'
                              : 'due'
                            : m.status
                      }
                    >
                      {m.status === 'new' ? 'No plan' : m.outstanding > 0 ? inr(m.outstanding) : m.status}
                    </Stamp>
                    <ChevronRight className="size-4 text-dim" />
                  </div>

                  <div className="col-span-2 flex min-w-0 items-center gap-3 pl-[52px] text-[12.5px] text-mute lg:hidden">
                    <span className="truncate">
                      {m.plan_name ? `${m.plan_name} · ${durationLabel(m.months ?? 1)}` : '—'}
                    </span>
                    {m.end_date && <span className="shrink-0">till {fmtDate(m.end_date, 'd MMM')}</span>}
                  </div>

                  <div className="hidden min-w-0 lg:block">
                    <div className="truncate text-[13.5px] text-silver">{m.plan_name ?? '—'}</div>
                    <div className="truncate text-[12px] text-dim">{m.months ? durationLabel(m.months) : ''}</div>
                  </div>

                  <div className="hidden min-w-0 lg:block">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-[13.5px] text-silver">{fmtDate(m.end_date, 'd MMM yy')}</span>
                      {m.days_left !== null && !m.archived && (
                        <span
                          className={cn(
                            'num shrink-0 font-mono text-[11.5px]',
                            m.days_left <= 0 ? 'text-dim' : m.days_left <= 7 ? 'text-amber' : 'text-mute',
                          )}
                        >
                          {m.days_left <= 0 ? 'ended' : `${m.days_left}d`}
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5">
                      <ValidityBar start={m.start_date} end={m.end_date} />
                    </div>
                  </div>

                  <div className="hidden min-w-0 items-center gap-2 lg:flex">
                    {m.status === 'new' ? (
                      <Stamp status="new">No plan</Stamp>
                    ) : m.outstanding > 0 ? (
                      <>
                        <Stamp status={m.overdue_amount > 0 ? 'overdue' : 'due'} />
                        <span className="num truncate font-mono text-[12.5px] text-silver">{inr(m.outstanding)}</span>
                      </>
                    ) : (
                      <Stamp status="paid" />
                    )}
                  </div>

                  <div className="hidden truncate text-[12.5px] text-mute lg:block">
                    {relativeDays(m.last_check_in)}
                  </div>
                  <ChevronRight className="hidden size-4 text-dim transition-transform group-hover:translate-x-0.5 group-hover:text-silver lg:block" />
                </Link>
              </li>
            ))}
          </ul>
            )}
          </SkeletonHandoff>
        )}
      </div>

      {(page > 0 || (data?.total ?? 0) > 50) && (
        <div className="mt-4 flex items-center justify-between">
          <Button variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <span>Page {page + 1}</span>
          <Button variant="outline" disabled={(page + 1) * 50 >= (data?.total ?? 0)} onClick={() => setPage(page + 1)}>
            Next
          </Button>
        </div>
      )}
      <MemberDialog
        open={newOpen}
        onOpenChange={setNewOpen}
        onSaved={(m, isNew) => isNew && navigate(`/admin/members/${m.id}?start=1`)}
      />
    </>
  )
}
