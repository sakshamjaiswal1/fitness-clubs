import { useCatalog } from '@clubs/api/src/catalog'
import { imagePath } from '@config/website'
import { Brand } from '@modules/components/Brand'
import { useReducedMotion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { useState, type FormEvent } from 'react'
import { ArrowRight, Eye, EyeOff } from 'lucide-react'
import { supabase } from '@clubs/api/src/supabase'
import { Button, Field, Input } from '@/components/ui'

export default function Login() {
  const { design } = useCatalog()
  const reduce = useReducedMotion()
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const id = login.trim().toLowerCase()
      const { error } = await supabase.auth.signInWithPassword({ email: id, password })
      if (error) throw error
    } catch {
      setError('Check your email, club and password.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className={'club-login ' + design.layout + (design.motion && !reduce ? ' moving' : ' still')}>
      <div className="login-art">
        <img alt="" src={imagePath(design.loginPhoto)} />
        <strong>
          {design.headline}
          <em>{design.accent}</em>
        </strong>
      </div>
      <div className="login-panel">
        <Link to="/">
          <Brand design={design} />
        </Link>
        <form onSubmit={submit} className="login-form">
          <small>Staff access</small>
          <h1 className="login-heading">Welcome back.</h1>
          <Field label="Email">
            <Input
              type="email"
              placeholder="Your email address"
              autoCapitalize="none"
              autoComplete="username"
              value={login}
              onChange={(e) => setLogin(e.target.value)}
              required
            />
          </Field>
          <Field label="Password">
            <div className="relative">
              <Input
                type={show ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pr-12"
                placeholder="Your password"
                required
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                className="absolute top-1/2 right-1 grid size-10 -translate-y-1/2 cursor-pointer place-items-center rounded-lg text-mute hover:text-white"
                aria-label={show ? 'Hide password' : 'Show password'}
              >
                {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </Field>
          {error ? (
            <div className="rounded-xl border border-primary/40 bg-primary/10 px-3 py-2.5 text-sm text-ember">
              {error}
            </div>
          ) : null}
          <Button type="submit" size="lg" loading={busy} className="login-submit mt-1 w-full">
            Sign in <ArrowRight className="size-4" />
          </Button>
        </form>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link className="login-back" to="/">
            ← Back to the club
          </Link>
          <div className="login-legal">
            <span>Zero sensitive data</span>
            <span aria-hidden="true">·</span>
            <Link to="/data-protection">Data Protection</Link>
            <span aria-hidden="true">·</span>
            <Link to="/terms">Terms</Link>
          </div>
        </div>
      </div>
    </main>
  )
}
