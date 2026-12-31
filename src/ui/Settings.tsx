import { useState } from 'react'
import { signOut } from '../data/supabase'
import { describeLoadError } from '../engine/load-error'
import { C, btnSecondary, cardStyle } from './theme'

// On success App returns to the sign-in screen through its auth subscription.
export function Settings({ email }: { email: string }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function onSignOut() {
    setBusy(true)
    setError('')
    try {
      await signOut()
    } catch (ex) {
      setError(describeLoadError(ex, navigator.onLine).message)
      setBusy(false)
    }
  }

  return (
    <section style={cardStyle}>
      <p style={{ color: C.muted, fontSize: 14 }}>Signed in as</p>
      <p style={{ overflowWrap: 'anywhere' }}>{email}</p>
      <button onClick={onSignOut} disabled={busy} style={{ ...btnSecondary, width: '100%', marginTop: 16 }}>
        {busy ? 'Signing out…' : error ? 'Retry sign out' : 'Sign out'}
      </button>
      {error && (
        <p role="alert" style={{ color: C.error, fontSize: 14, marginTop: 12 }}>
          {error}
        </p>
      )}
    </section>
  )
}
