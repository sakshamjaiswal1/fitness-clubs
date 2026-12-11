import { Navigate, Route, Routes } from 'react-router-dom'
import { lazy, Suspense, useEffect } from 'react'
import { Loader2 } from 'lucide-react'
import { useAuth } from './lib/auth'
import { runAutoCheckout } from './lib/queries'
import AppShell from './components/AppShell'
import Login from './pages/Login'
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Members = lazy(() => import('./pages/Members'))
const MemberProfile = lazy(() => import('./pages/MemberProfile'))
const Fees = lazy(() => import('./pages/Fees'))
const CheckIn = lazy(() => import('./pages/CheckIn'))
const Receipt = lazy(() => import('./pages/Receipt'))
const SettingsPage = lazy(() => import('./pages/Settings'))

const Spinner = () => (
  <div className="grid h-full place-items-center">
    <Loader2 className="size-6 animate-spin text-blood" />
  </div>
)

export default function App() {
  const { session, loading } = useAuth()

  useEffect(() => {
    if (session) runAutoCheckout()
  }, [session])

  if (loading) return <Spinner />

  if (!session)
    return (
      <Routes>
        <Route path="*" element={<Login />} />
      </Routes>
    )

  return (
    <Suspense fallback={<Spinner />}>
    <Routes>
      <Route path="/receipt/:no" element={<Receipt />} />
      <Route element={<AppShell />}>
        <Route index element={<Dashboard />} />
        <Route path="members" element={<Members />} />
        <Route path="members/:id" element={<MemberProfile />} />
        <Route path="fees" element={<Fees />} />
        <Route path="check-in" element={<CheckIn />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  )
}
