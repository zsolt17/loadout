import { useEffect, useState } from 'react'
import { getMonthlyUsage } from '../data/repository'
import { signOut } from '../data/supabase'
import { MONTHLY_CAP_USD, sumCosts } from '../engine/ai-spend'
import { describeLoadError } from '../engine/load-error'
import { MAX_RUNS_PER_MONTH } from '../engine/prettify'
import { C, btnSecondary, cardStyle } from './theme'

// On success App returns to the sign-in screen through its auth subscription.
export function Settings({ email }: { email: string }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const [spend, setSpend] = useState('…')
  const [prettified, setPrettified] = useState('…')

  useEffect(() => {
    let current = true
    getMonthlyUsage().then(
      (usage) => {
        if (!current) return
        const runs = usage.filter((u) => u.kind === 'prettify')
        setSpend(`$${sumCosts(usage).toFixed(2)} of $${MONTHLY_CAP_USD}`)
        setPrettified(`${runs.length} of ${MAX_RUNS_PER_MONTH}, about $${sumCosts(runs).toFixed(2)}`)
      },
      () => {
        if (!current) return
        setSpend('Could not load')
        setPrettified('Could not load')
      }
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
      <p style={{ color: C.muted, fontSize: 14, marginTop: 16 }}>Of that, prettified pictures</p>
      <p>{prettified}</p>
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
