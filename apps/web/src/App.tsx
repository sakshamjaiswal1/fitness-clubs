import { Component, lazy, Suspense, useEffect, type ErrorInfo, type ReactNode } from 'react'
import { Link, Navigate, Route, Routes, useMatch } from 'react-router-dom'
import client from '#client'
import Home from './pages/Home'

const Terms = lazy(() => import('./pages/Terms'))
const DataProtection = lazy(() => import('./pages/DataProtection'))
const PublicUpiPayPage = lazy(() => import('./pages/PublicUpiPayPage'))

const Admin =
  import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
    ? lazy(() => import('./Admin'))
    : Setup

class AppErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    /* Handled gracefully by fallback UI without leaking internals */
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-ink px-6 text-center text-white">
          <img className="h-14" src={'/' + client.logo} alt={client.name} />
          <h1 className="font-display text-2xl font-bold uppercase">Something went wrong</h1>
          <p className="max-w-sm text-sm text-mute">
            An unexpected display error occurred. Reload the page or return to {client.shortName}.
          </p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="cursor-pointer rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white"
            >
              Reload
            </button>
            <a href="/" className="rounded-xl border border-line px-4 py-2 text-sm font-medium text-silver hover:text-white">
              Home
            </a>
          </div>
        </main>
      )
    }
    return this.props.children
  }
}

function Setup() {
  return (
    <main className="flex min-h-full flex-col items-center justify-center gap-5 p-6 text-center">
      <img className="h-16" src={'/' + client.logo} alt="" />
      <h1 className="font-display text-3xl uppercase">{client.shortName} Admin</h1>
      <p className="text-silver">Staff sign-in is awaiting club setup.</p>
      <Link className="text-ember underline" to="/">
        Back to the club
      </Link>
    </main>
  )
}

export default function App() {
  const staff = Boolean(useMatch('/admin/*'))
  const payUpi = Boolean(useMatch('/pay-upi'))
  const terms = Boolean(useMatch('/terms'))
  const dataProtection = Boolean(useMatch('/data-protection'))
  const privacyAlias = Boolean(useMatch('/privacy'))
  const privacy = dataProtection || privacyAlias
  useEffect(() => {
    window.scrollTo(0, 0)
    document.title = staff
      ? client.shortName + ' · Admin'
      : payUpi
        ? client.shortName + ' · Pay via UPI'
        : terms
          ? client.shortName + ' · Terms & Conditions'
          : privacy
            ? client.shortName + ' · Data Protection Policy'
            : client.name
  }, [staff, payUpi, terms, privacy])

  return (
    <AppErrorBoundary>
      <Suspense
        fallback={
          <div role="status" className="p-6">
            Loading…
          </div>
        }
      >
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/pay-upi" element={<PublicUpiPayPage />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/data-protection" element={<DataProtection />} />
          <Route path="/privacy" element={<DataProtection />} />
          <Route path="/admin/*" element={<Admin />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </AppErrorBoundary>
  )
}
