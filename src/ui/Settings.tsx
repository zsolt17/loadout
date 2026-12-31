import { useEffect, useState } from 'react'
import { getMonthlyAiSpend } from '../data/repository'
import { signOut } from '../data/supabase'
import { MONTHLY_CAP_USD } from '../engine/ai-spend'
import { describeLoadError } from '../engine/load-error'
import { C, btnSecondary, cardStyle } from './theme'

// On success App returns to the sign-in screen through its auth subscription.
export function Settings({ email }: { email: string }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const [spend, setSpend] = useState('…')

  useEffect(() => {
    let current = true
    getMonthlyAiSpend().then(
      (usd) => current && setSpend(`$${usd.toFixed(2)} of $${MONTHLY_CAP_USD}`),
      () => current && setSpend('Could not load')
    )
    return () => void (current = false)
  }, [])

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
      <p style={{ color: C.muted, fontSize: 14, marginTop: 16 }}>AI spend this month</p>
      <p>{spend}</p>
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
