import client from '#client'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { supabase, slug } from '@clubs/api/src/supabase'

type Access = {
  session: Session | null
  owner: boolean
  loading: boolean
  denied: boolean
  pending: boolean
  org: string
}
const empty: Access = { session: null, owner: false, loading: false, pending: false, denied: false, org: '' }
const Context = createContext(empty)

function Scope({ children }: { children: ReactNode }) {
  const [cache] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 30000, retry: 1 } } }))
  useEffect(() => () => cache.clear(), [cache])
  return <QueryClientProvider client={cache}>{children}</QueryClientProvider>
}
export function AuthProvider({ children }: { children: ReactNode }) {
  const [access, set] = useState({ ...empty, loading: true })
  useEffect(() => {
    let generation = 0
    let rejected = false
    async function check(session: Session | null) {
      const n = ++generation
      if (!session) {
        set({ ...empty, denied: rejected })
        return
      }
      const { data, error } = await supabase
        .from('organization_users')
        .select('organization_id,role,organizations!inner(slug)')
        .eq('user_id', session.user.id)
        .eq('organizations.slug', slug)
        .maybeSingle()
      if (n !== generation) return
      if (
        (error?.code === 'PGRST106' || error?.code === 'PGRST205') &&
        session.user.app_metadata.club_login?.startsWith(client.prefix + '-')
      ) {
        set({ ...empty, pending: true })
        return
      }
      if (!data) {
        rejected = true
        set({ ...empty, denied: true })
        await supabase.auth.signOut({ scope: 'local' })
      } else
        set({
          session,
          owner: data.role === 'owner',
          org: data.organization_id,
          loading: false,
          pending: false,
          denied: false,
        })
    }
    const { data } = supabase.auth.onAuthStateChange((_, session) => {
      ++generation
      if (!session) set({ ...empty, denied: rejected })
      else set((prev) => (prev.session?.user.id === session.user.id ? prev : { ...empty, loading: true }))
      const token = generation
      setTimeout(() => {
        if (token === generation) void check(session)
      }, 0)
    })
    const timer = setInterval(
      () =>
        void supabase.auth.getSession().then(({ data }) => {
          if (data.session) void check(data.session)
        }),
      60000,
    )
    return () => {
      generation++
      clearInterval(timer)
      data.subscription.unsubscribe()
    }
  }, [])
  return (
    <Context.Provider value={access}>
      <Scope key={[access.org, access.session?.user.id, access.owner].join(':')}>{children}</Scope>
    </Context.Provider>
  )
}
export const useAuth = () => useContext(Context)
