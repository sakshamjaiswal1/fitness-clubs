import { localReview } from '@config/website'
import client from '#client'
import { supabase } from '@clubs/api/src/supabase'
import { Navigate, Route, Routes } from 'react-router-dom'
import { lazy, Suspense, useEffect } from 'react'
import { Loader2 } from 'lucide-react'
import { useAuth } from '@clubs/auth/src/context'
import { runAutoCheckout } from './lib/queries'
import AppShell from './components/AppShell'
import Login from './pages/Login'
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Leads = lazy(() => import('./pages/Leads'))
const Members = lazy(() => import('./pages/Members'))
const MemberProfile = lazy(() => import('./pages/MemberProfile'))
const Fees = lazy(() => import('./pages/Fees'))
const CheckIn = lazy(() => import('./pages/CheckIn'))
const Programs = lazy(() => import('./pages/Programs'))
const Receipt = lazy(() => import('./pages/Receipt'))
const Website = lazy(() => import('./pages/Website'))
const SettingsPage = lazy(() => import('./pages/Settings'))

const Spinner = () => (
  <div className="grid h-full place-items-center">
    <Loader2 className="size-6 animate-spin text-primary" />
  </div>
)

export default function AdminRoutes() {
  const { session, loading, owner, denied, pending } = useAuth()

  useEffect(() => {
    if (session && !localReview) runAutoCheckout()
  }, [session])

  if (loading) return <Spinner />

  if (pending)
    return (
      <main className="mx-auto flex min-h-full max-w-lg flex-col items-center justify-center gap-5 p-6 text-center">
        <img className="h-16" src={'/' + client.logo} alt="" />
        <h1 className="font-display text-3xl">{client.shortName}</h1>
        <p>Signed in. The club database is awaiting setup.</p>
        <button className="text-ember underline" onClick={() => supabase.auth.signOut({ scope: 'local' })}>
          Sign out
        </button>
      </main>
    )
  if (denied)
    return (
      <div role="alert" className="p-8 text-center">
        Club access unavailable. Check your login ID and club.{' '}
        <a href="/admin" className="underline">
          Try again
        </a>
      </div>
    )
  if (!session)
    return (
      <Routes>
        <Route path="*" element={<Login />} />
      </Routes>
    )

  return (
    <Suspense fallback={<Spinner />}>
      <Routes>
        <Route path="receipt/:no" element={<Receipt />} />
        <Route element={<AppShell />}>
          <Route index element={<Dashboard />} />
          <Route path="leads" element={<Leads />} />
          <Route path="members" element={<Members />} />
          <Route path="members/:id" element={<MemberProfile />} />
          <Route path="fees" element={<Fees />} />
          <Route path="check-in" element={<CheckIn />} />
          <Route path="programs" element={<Programs />} />
          {owner && <Route path="website" element={<Website />} />}
          {owner && <Route path="settings" element={<SettingsPage />} />}
        </Route>
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </Suspense>
  )
}
