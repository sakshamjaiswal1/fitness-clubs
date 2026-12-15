import { useState } from 'react'
import { Snowflake } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Dialog, Field, Input } from '@/components/ui'
import { MessageButtons } from '@/components/MessageButtons'
import { addDaysISO, fmtDate } from '@/lib/format'
import { freezeNoticeText } from '@/lib/messaging'
import { useFreezeMembership } from '@/lib/queries'
import { validateFreezeDays, validateSafeText } from '@/lib/validation'
import type { MembershipStatus } from '@/lib/types'

export function FreezeDialog({
  open,
  onOpenChange,
  membership,
  memberName,
  memberPhone,
  gymName,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  membership: MembershipStatus | null
  memberName: string
  memberPhone: string
  gymName?: string
}) {
  const freeze = useFreezeMembership()
  const [days, setDays] = useState('7')
  const [reason, setReason] = useState('')
  const [savedEnd, setSavedEnd] = useState<string | null>(null)

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      setDays('7')
      setReason('')
      setSavedEnd(null)
    }
    onOpenChange(next)
  }

  const numDays = Number(days) || 0
  const previewEnd = membership && numDays >= 1 && numDays <= 90 ? addDaysISO(membership.end_date, numDays) : null

  const submit = async () => {
    if (!membership) return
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
      })
      setSavedEnd(res.new_end_date)
      toast.success(`Extended validity by ${numDays} days till ${fmtDate(res.new_end_date)}`)
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={handleOpenChange}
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
            <Button onClick={() => handleOpenChange(false)}>Done</Button>
          </>
        ) : (
          <>
            <Button variant="ghost" onClick={() => handleOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={submit} loading={freeze.isPending} disabled={!previewEnd}>
              <Snowflake className="size-4" />
              Extend by {numDays || 0}d
            </Button>
          </>
        )
      }
    >
      {membership && (
        <div className="flex flex-col gap-4">
          <div className="rounded-xl border border-line-soft bg-ink/70 p-3.5 text-[13px]">
            <div className="text-white font-medium">{membership.plan_name}</div>
            <div className="mt-1 flex items-center justify-between text-mute">
              <span>Current expiry</span>
              <span className="font-mono text-silver">{fmtDate(membership.end_date)}</span>
            </div>
            {previewEnd && (
              <div className="mt-1 flex items-center justify-between text-sky">
                <span>New expiry</span>
                <span className="font-mono font-semibold">{fmtDate(savedEnd ?? previewEnd)}</span>
              </div>
            )}
          </div>

          {!savedEnd && (
            <>
              <Field label="Freeze days (1–90)">
                <div className="flex flex-wrap gap-2">
                  {[7, 14, 21, 30].map((d) => (
                    <Button key={d} size="sm" variant={numDays === d ? 'primary' : 'outline'} onClick={() => setDays(String(d))}>
                      +{d}d
                    </Button>
                  ))}
                </div>
                <Input
                  type="number"
                  min={1}
                  max={90}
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
      )}
    </Dialog>
  )
}
