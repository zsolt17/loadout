import { useState } from 'react'
import type { FormEvent } from 'react'
import { signIn } from '../data/supabase'
import { describeLoadError } from '../engine/load-error'
import type { LoadError } from '../engine/load-error'
import { C, btnPrimary, cardStyle, inp, lbl } from './theme'

// On success App swaps this screen out through its auth subscription.
export function Auth() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<LoadError | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await signIn(email.trim(), password)
    } catch (ex) {
      setError(describeLoadError(ex, navigator.onLine))
      setBusy(false)
    }
  }

  return (
    <main
      style={{
        minHeight: '100dvh',
        display: 'grid',
        alignContent: 'center',
        padding: 'calc(16px + env(safe-area-inset-top)) 16px calc(16px + env(safe-area-inset-bottom))',
      }}
    >
      <form onSubmit={submit} style={{ ...cardStyle, width: '100%', maxWidth: 360, margin: '0 auto' }}>
        <h1 style={{ fontSize: 22, fontWeight: 600, marginBottom: 16 }}>Loadout</h1>
        <label style={lbl} htmlFor="auth-email">
          Email
        </label>
        <input id="auth-email" style={inp} type="email" autoComplete="username" required value={email} disabled={busy} onChange={(e) => setEmail(e.target.value)} />
        <label style={{ ...lbl, marginTop: 14 }} htmlFor="auth-password">
          Password
        </label>
        <input id="auth-password" style={inp} type="password" autoComplete="current-password" required value={password} disabled={busy} onChange={(e) => setPassword(e.target.value)} />
        {error && (
          <p role="alert" style={{ color: C.error, fontSize: 14, marginTop: 12 }}>
            {error.kind === 'other' ? error.message : `${error.title}. ${error.message}`}
          </p>
        )}
        <button type="submit" disabled={busy} style={{ ...btnPrimary, width: '100%', marginTop: 18 }}>
          {busy ? 'Signing in…' : error && error.kind !== 'other' ? 'Retry' : 'Sign in'}
        </button>
      </form>
    </main>
  )
}
