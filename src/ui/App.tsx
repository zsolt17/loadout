import { useCallback, useEffect, useRef, useState } from 'react'
import { getSessionUser, onAuthChange } from '../data/supabase'
import type { SessionUser } from '../data/supabase'
import { getGarments } from '../data/repository'
import { describeLoadError } from '../engine/load-error'
import type { LoadError } from '../engine/load-error'
import { Auth } from './Auth'
import { Outfits } from './Outfits'
import { Settings } from './Settings'
import { Suggest } from './Suggest'
import { Wardrobe } from './Wardrobe'
import type { GarmentsState } from './Wardrobe'
import { DevBanner, ErrorNotice, Loading, Page } from './components'
import { BottomNav, TopBar } from './nav'
import type { View } from './nav'

type Session =
  | { status: 'checking' }
  | { status: 'error'; error: LoadError }
  | { status: 'signedOut' }
  | { status: 'signedIn'; user: SessionUser }

const toSession = (user: SessionUser | null): Session => (user ? { status: 'signedIn', user } : { status: 'signedOut' })

export function App() {
  const [session, setSession] = useState<Session>({ status: 'checking' })

  const checkSession = useCallback(async () => {
    setSession({ status: 'checking' })
    try {
      // Offline, an expired session would only fail after a long retry.
      if (!navigator.onLine) throw new Error('Offline')
      setSession(toSession(await getSessionUser()))
    } catch (ex) {
      setSession({ status: 'error', error: describeLoadError(ex, navigator.onLine) })
    }
  }, [])

  useEffect(() => {
    const unsubscribe = onAuthChange((user) => setSession(toSession(user)))
    void checkSession()
    return unsubscribe
  }, [checkSession])

  return (
    <>
      <DevBanner />
      {session.status === 'checking' && <Loading />}
      {session.status === 'error' && <ErrorNotice error={session.error} onRetry={checkSession} />}
      {session.status === 'signedOut' && <Auth />}
      {session.status === 'signedIn' && <SignedIn key={session.user.id} email={session.user.email} />}
    </>
  )
}

// Keyed by user id, so signing out drops everything that was loaded.
function SignedIn({ email }: { email: string }) {
  const [view, setView] = useState<View>('wardrobe')
  const [garments, setGarments] = useState<GarmentsState>({ status: 'loading' })
  const latestLoad = useRef(0)

  const loadGarments = useCallback(async () => {
    const load = ++latestLoad.current
    setGarments({ status: 'loading' })
    let next: GarmentsState
    try {
      next = { status: 'ready', garments: await getGarments() }
    } catch (ex) {
      next = { status: 'error', error: describeLoadError(ex, navigator.onLine) }
    }
    if (load === latestLoad.current) setGarments(next)
  }, [])

  useEffect(() => {
    void loadGarments()
  }, [loadGarments])

  return (
    <>
      <TopBar view={view} setView={setView} />
      <Page>
        {view === 'wardrobe' && <Wardrobe state={garments} onRetry={loadGarments} />}
        {view === 'outfits' && <Outfits />}
        {view === 'suggest' && <Suggest />}
        {view === 'settings' && <Settings email={email} />}
      </Page>
      <BottomNav view={view} setView={setView} />
    </>
  )
}
