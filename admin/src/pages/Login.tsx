import { useState, type FormEvent } from 'react'
import { ArrowRight, Eye, EyeOff } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { Button, Field, Input } from '@/components/ui'

export default function Login() {
  const [email, setEmail] = useState('admin@example.com')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) setError(error.message === 'Invalid login credentials' ? 'Wrong email or password' : error.message)
    setBusy(false)
  }

  return (
    <div className="grain relative flex min-h-full items-center justify-center overflow-hidden px-4 py-8">
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-blood/20 blur-[120px]" />
      <div className="knurl pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_10%,transparent_70%)]" />

      <div className="relative w-full max-w-[400px] animate-rise">
        <div className="mb-6 flex flex-col items-center text-center">
          <img src="/emblem.png" alt="" className="h-16 w-auto drop-shadow-[0_8px_24px_rgb(208_36_63/0.35)]" />
          <div className="mt-3 font-display text-[34px] leading-none font-bold tracking-wide text-chrome uppercase">All Fitness</div>
          <div className="mt-2 font-display text-[11px] tracking-[0.4em] text-blood uppercase">Admin</div>
        </div>

        <form onSubmit={submit} className="panel panel-hairline flex flex-col gap-4 p-5 shadow-[0_30px_60px_-30px_rgb(0_0_0/0.9)] sm:p-6">
          <Field label="Email">
            <Input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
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
                autoFocus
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
          {error ? <div className="rounded-xl border border-blood/40 bg-blood/10 px-3 py-2.5 text-sm text-ember">{error}</div> : null}
          <Button type="submit" size="lg" loading={busy} className="mt-1 w-full">
            Sign in <ArrowRight className="size-4" />
          </Button>
        </form>
      </div>
    </div>
  )
}
