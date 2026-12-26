import { useState } from 'react'
import { Snowflake } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@clubs/auth/src/context'
import { Button, Dialog, Field, Input } from '@/components/ui'
import { MessageButtons } from '@/components/MessageButtons'
import { addDaysISO, fmtDate, todayISO } from '@/lib/format'
import { freezeNoticeText } from '@/lib/messaging'
import { useFreezeMembership, useMemberFreezes } from '@/lib/queries'
import { validateFreezeDays, validateSafeText } from '@/lib/validation'
import type { MembershipStatus } from '@/lib/types'

interface FreezeDialogProps {
  open: boolean
  onOpenChange: (o: boolean) => void
  membership: MembershipStatus | null
  memberName: string
  memberPhone: string
  gymName?: string
}

export function FreezeDialog(props: FreezeDialogProps) {
  if (!props.open || !props.membership) return null
  return <FreezeDialogBody key={props.membership.id} {...props} membership={props.membership} />
}

function FreezeDialogBody({
  onOpenChange,
  membership,
  memberName,
  memberPhone,
  gymName,
}: Omit<FreezeDialogProps, 'membership'> & { membership: MembershipStatus }) {
  const { owner } = useAuth()
  const freezes = useMemberFreezes(membership.member_id)
  const freeze = useFreezeMembership()
  const [requestId] = useState(() => crypto.randomUUID())
  const [days, setDays] = useState('7')
  const [reason, setReason] = useState('')
  const [savedEnd, setSavedEnd] = useState<string | null>(null)

  const usedDays = (freezes.data ?? [])
    .filter((f) => f.membership_id === membership.id)
    .reduce((sum, f) => sum + f.days, 0)
  const roleLimit = owner ? 90 : 30
  const remainingDays = Math.max(0, roleLimit - usedDays)
  const isExpired = membership.validity === 'expired' || membership.end_date <= todayISO()
  const canFreeze = !isExpired && remainingDays > 0

  const numDays = Math.floor(Number(days) || 0)
  const validDays = canFreeze && numDays >= 1 && numDays <= remainingDays
  const previewEnd = validDays ? addDaysISO(membership.end_date, numDays) : null

  const submit = async () => {
    if (isExpired) {
      toast.error('Cannot freeze an expired membership — renew the membership instead')
      return
    }
    if (numDays > remainingDays) {
      toast.error(
        owner
          ? `Maximum ${remainingDays} freeze days remaining (90d cap per membership)`
          : `Staff can freeze up to 30 days total (${remainingDays}d remaining). Ask the owner for longer holds.`,
      )
      return
    }
    const err = validateFreezeDays(numDays) ?? validateSafeText(reason, 240, 'Reason')
    if (err) {
      toast.error(err)
      return
    }
    try {
      const res = await freeze.mutateAsync({
        membershipId: membership.id,
        days: numDays,
        reason: reason.trim() || 'Membership hold',
        requestId,
      })
      setSavedEnd(res.new_end_date)
      toast.success(`Extended validity by ${numDays} days till ${fmtDate(res.new_end_date)}`)
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  return (
    <Dialog
      open
      onOpenChange={onOpenChange}
      kicker="Membership Freeze / Hold"
      title={memberName}
      width="max-w-md"
      footer={
        savedEnd ? (
          <>
            <MessageButtons
              variant="labeled"
              showLangToggle
              phone={memberPhone}
              context="freeze confirmation"
              getText={(lang) =>
                freezeNoticeText({
                  memberName,
                  days: numDays,
                  newEndDate: savedEnd,
                  reason: reason.trim() || undefined,
                  gymName,
                  lang,
                })
              }
            />
            <Button onClick={() => onOpenChange(false)}>Done</Button>
          </>
        ) : (
          <>
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={submit} loading={freeze.isPending} disabled={!previewEnd}>
              <Snowflake className="size-4" />
              Extend by {validDays ? numDays : 0}d
            </Button>
          </>
        )
      }
    >
      <div className="flex flex-col gap-4">
        <div className="rounded-xl border border-line-soft bg-ink/70 p-3.5 text-[13px]">
          <div className="font-medium text-white">{membership.plan_name}</div>
          <div className="mt-1 flex items-center justify-between text-mute">
            <span>Current expiry</span>
            <span className="font-mono text-silver">{fmtDate(membership.end_date)}</span>
          </div>
          <div className="mt-1 flex items-center justify-between text-mute">
            <span>Freeze days used</span>
            <span className="font-mono text-silver">
              {usedDays}d / {roleLimit}d{!owner ? ' (staff cap)' : ''}
            </span>
          </div>
          {previewEnd && (
            <div className="mt-1 flex items-center justify-between text-sky">
              <span>New expiry</span>
              <span className="font-mono font-semibold">{fmtDate(savedEnd ?? previewEnd)}</span>
            </div>
          )}
        </div>

        {!savedEnd && isExpired && (
          <div role="alert" className="rounded-xl border border-danger/35 bg-danger/10 px-3.5 py-2.5 text-xs text-danger">
            Expired memberships cannot be frozen. Renew the member&apos;s plan instead.
          </div>
        )}

        {!savedEnd && !isExpired && remainingDays <= 0 && (
          <div role="alert" className="rounded-xl border border-amber/35 bg-amber/10 px-3.5 py-2.5 text-xs text-amber">
            {owner
              ? 'This membership has reached the 90-day cumulative freeze cap.'
              : 'Staff 30-day freeze limit reached for this membership. Ask the club owner to approve up to 90 days.'}
          </div>
        )}

        {!savedEnd && canFreeze && (
          <>
            <Field label={`Freeze days (1–${remainingDays})`}>
              <div className="flex flex-wrap gap-2">
                {[7, 14, 21, 30]
                  .filter((d) => d <= remainingDays)
                  .map((d) => (
                    <Button key={d} size="sm" variant={numDays === d ? 'primary' : 'outline'} onClick={() => setDays(String(d))}>
                      +{d}d
                    </Button>
                  ))}
              </div>
              <Input
                type="number"
                min={1}
                max={remainingDays}
                value={days}
                onChange={(e) => setDays(e.target.value)}
                className="num mt-2 font-mono"
              />
            </Field>
            <Field label="Reason">
              <Input
                maxLength={240}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Out of station, medical rest, exam break..."
              />
            </Field>
          </>
        )}
      </div>
    </Dialog>
  )
}
