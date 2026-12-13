import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { supabase } from '@clubs/api/src/supabase'
import { AccountStatus } from '@clubs/ui/src/AccountStatus'
import { Button, SectionTitle } from '@/components/ui'

export default function Accounts() {
  const cache = useQueryClient()

  const [busy, setBusy] = useState(false)
  const staff = useQuery({
    queryKey: ['staff'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('organization_users')
        .select('user_id,login_id,active')
        .eq('role', 'staff')
        .order('login_id')
      if (error) throw error
      return data
    },
  })
  const audit = useQuery({
    queryKey: ['audit'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('audit_logs')
        .select('id,actor,action,subject,created_at')
        .order('id', { ascending: false })
        .limit(50)
      if (error) throw error
      return data
    },
  })
  async function manage(action: string, user_id: string) {
    if (!window.confirm(action === 'enable' ? 'Enable this staff account?' : 'Disable this staff account?')) return
    setBusy(true)
    try {
      const { error } = await supabase.rpc('set_staff_active', { target_id: user_id, enabled: action === 'enable' })
      if (error) throw error

      await cache.invalidateQueries()
      toast.success('Account updated')
    } catch {
      toast.error('Could not update this account. Check its status before retrying.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="panel mb-5 p-5">
      <SectionTitle>Staff access</SectionTitle>
      {staff.isError && <p role="alert">Staff unavailable</p>}
      {staff.data?.map((s) => (
        <div className="flex flex-wrap items-center gap-3 py-3" key={s.user_id}>
          <AccountStatus login={s.login_id} active={s.active} />
          <Button
            disabled={busy}
            variant={s.active ? 'danger' : 'outline'}
            onClick={() => manage(s.active ? 'disable' : 'enable', s.user_id)}
          >
            {s.active ? 'Disable' : 'Enable'}
          </Button>
        </div>
      ))}
      <details className="mt-3">
        <summary className="cursor-pointer text-silver">Recent audit history</summary>
        {audit.isError && <p role="alert">Audit history unavailable</p>}
        {audit.data?.map((a) => (
          <p key={a.id} className="border-b border-line py-2 text-sm break-all">
            {new Date(a.created_at).toLocaleString()} · {a.action} · {a.subject} · {a.actor ?? 'System'}
          </p>
        ))}
      </details>
    </section>
  )
}
