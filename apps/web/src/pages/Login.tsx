import { Link } from 'react-router-dom'
import client from '#client'
import { useState, type FormEvent } from 'react'
import { ArrowRight, Eye, EyeOff } from 'lucide-react'
import { supabase } from '@clubs/api/src/supabase'
import { Button, Field, Input } from '@/components/ui'

export default function Login() {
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
    <div className="grain relative flex min-h-full items-center justify-center overflow-hidden px-4 py-8">
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-primary/20 blur-[120px]" />
      <div className="knurl pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,var(--color-black)_10%,transparent_70%)]" />

      <div className="relative w-full max-w-[400px] animate-rise">
        <div className="mb-6 flex flex-col items-center text-center">
          <img
            src={`/${client.logo}`}
            alt=""
            className="h-16 w-auto drop-shadow-[0_8px_24px_color-mix(in_srgb,var(--color-primary)_35%,transparent)]"
          />
          <div className="mt-3 font-display text-[34px] leading-none font-bold tracking-wide text-chrome uppercase">
            {client.shortName}
          </div>
          <div className="mt-2 font-display text-[11px] tracking-[0.4em] text-ember uppercase">Staff access</div>
        </div>

        <form
          onSubmit={submit}
          className="panel panel-hairline flex flex-col gap-4 p-5 shadow-[0_30px_60px_-30px_color-mix(in_srgb,var(--color-black)_90%,transparent)] sm:p-6"
        >
          <h1 className="font-display text-2xl text-white">Sign in to your club</h1>
          <Field label="Email">
            <Input
              type="email"
              autoCapitalize="none"
              autoComplete="username"
              value={login}
              onChange={(e) => setLogin(e.target.value)}
              required
              autoFocus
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
          <Button type="submit" size="lg" loading={busy} className="mt-1 w-full">
            Sign in <ArrowRight className="size-4" />
          </Button>
        </form>
        <Link className="mt-5 block text-center text-sm text-mute hover:text-white" to="/">
          Back to the club
        </Link>
      </div>
    </div>
  )
}
