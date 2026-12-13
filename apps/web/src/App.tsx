import { lazy, Suspense, useEffect } from 'react'
import { Link, Navigate, Route, Routes, useMatch } from 'react-router-dom'
import client from '#client'
import Home from './pages/Home'

const Admin =
  import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
    ? lazy(() => import('./Admin'))
    : Setup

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
  useEffect(() => {
    window.scrollTo(0, 0)
    document.title = staff ? client.shortName + ' · Admin' : client.name
  }, [staff])

  return (
    <Suspense
      fallback={
        <div role="status" className="p-6">
          Loading…
        </div>
      }
    >
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/admin/*" element={<Admin />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}
