import { useCallback, useEffect, useRef, useState } from 'react'
import { getSessionUser, onAuthChange } from '../data/supabase'
import type { SessionUser } from '../data/supabase'
import { PICTURE_LINK_SECONDS, getGarments } from '../data/repository'
import { describeLoadError } from '../engine/load-error'
import type { LoadError } from '../engine/load-error'
import type { Garment } from '../engine/types'
import { AddGarment } from './AddGarment'
import { Auth } from './Auth'
import { Outfits } from './Outfits'
import { Settings } from './Settings'
import { Suggest } from './Suggest'
import { Wardrobe } from './Wardrobe'
import type { GarmentsState } from './Wardrobe'
import { DevBanner, ErrorNotice, Loading, Page, UpdateNotice } from './components'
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
      {session.status === 'signedIn' && <SignedIn key={session.user.id} user={session.user} />}
    </>
  )
}

// Keyed by user id, so signing out drops everything that was loaded.
function SignedIn({ user }: { user: SessionUser }) {
  const [view, setViewNow] = useState<View>('wardrobe')
  const [garments, setGarments] = useState<GarmentsState>({ status: 'loading' })
  const latestLoad = useRef(0)
  const loadedAt = useRef(0)
  const [unsaved, setUnsaved] = useState(false)

  function setView(next: View) {
    if (unsaved && next !== 'add' && !window.confirm('Discard this garment?')) return
    setViewNow(next)
    window.scrollTo(0, 0)
  }

  const loadGarments = useCallback(async () => {
    const load = ++latestLoad.current
    setGarments({ status: 'loading' })
    let next: GarmentsState
    try {
      next = { status: 'ready', garments: await getGarments() }
    } catch (ex) {
      next = { status: 'error', error: describeLoadError(ex, navigator.onLine) }
    }
    if (load !== latestLoad.current) return
    if (next.status === 'ready') loadedAt.current = Date.now()
    setGarments(next)
  }, [])

  useEffect(() => {
    void loadGarments()
  }, [loadGarments])

  // An installed app can stay open for days, but its picture links expire.
  useEffect(() => {
    const refresh = () => {
      const age = Date.now() - loadedAt.current
      if (!document.hidden && loadedAt.current > 0 && age > PICTURE_LINK_SECONDS * 1000 * 0.8) void loadGarments()
    }
    document.addEventListener('visibilitychange', refresh)
    return () => document.removeEventListener('visibilitychange', refresh)
  }, [loadGarments])

  const onSaved = (garment: Garment) => {
    setUnsaved(false)
    setGarments((g) => (g.status === 'ready' ? { status: 'ready', garments: [garment, ...g.garments] } : g))
    if (garments.status !== 'ready') void loadGarments()
  }

  return (
    <>
      <TopBar view={view} setView={setView} />
      <Page>
        {/* Not while adding: updating would throw the garment away. */}
        {view !== 'add' && <UpdateNotice />}
        {view === 'wardrobe' && <Wardrobe state={garments} onRetry={loadGarments} onAdd={() => setView('add')} />}
        {view === 'add' && (
          <AddGarment userId={user.id} onDirtyChange={setUnsaved} onSaved={onSaved} onClose={() => setView('wardrobe')} />
        )}
        {view === 'outfits' && <Outfits />}
        {view === 'suggest' && <Suggest />}
        {view === 'settings' && <Settings email={user.email} />}
      </Page>
      <BottomNav view={view} setView={setView} />
    </>
  )
}
