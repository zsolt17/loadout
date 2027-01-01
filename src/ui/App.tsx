import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { getSessionUser, onAuthChange } from '../data/supabase'
import type { SessionUser } from '../data/supabase'
import { PICTURE_LINK_SECONDS, getGarments } from '../data/repository'
import { describeLoadError } from '../engine/load-error'
import type { LoadError } from '../engine/load-error'
import type { Garment } from '../engine/types'
import { NO_FILTERS } from '../engine/wardrobe'
import { AddGarment } from './AddGarment'
import { Auth } from './Auth'
import { GarmentDetail } from './GarmentDetail'
import { IntakeCard } from './IntakeCard'
import { Outfits } from './Outfits'
import { PrettifyCard } from './PrettifyCard'
import { Settings } from './Settings'
import { Suggest } from './Suggest'
import { Wardrobe } from './Wardrobe'
import type { GarmentsState } from './Wardrobe'
import { DevBanner, ErrorNotice, Loading, Page, Placeholder, UpdateNotice } from './components'
import { BottomNav, TopBar } from './nav'
import type { View } from './nav'
import { useIntake } from './useIntake'
import { usePrettify } from './usePrettify'
import { useStylist } from './useStylist'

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
  const [openId, setOpenId] = useState<string | null>(null)
  // Kept here so the wardrobe looks the same after visiting a garment.
  const [filters, setFilters] = useState(NO_FILTERS)
  const wardrobeScroll = useRef(0)
  // The garment whose page led to the Suggest tab.
  const [aroundId, setAroundId] = useState<string | null>(null)

  function setView(next: View, around: string | null = null) {
    if (next === view) return
    if (unsaved && !window.confirm(view === 'add' ? 'Discard what you have not added yet?' : 'Discard your changes?')) return
    wardrobeScroll.current = view === 'wardrobe' && next === 'garment' ? window.scrollY : view === 'garment' ? wardrobeScroll.current : 0
    setAroundId(around)
    setViewNow(next)
  }

  useLayoutEffect(() => {
    window.scrollTo(0, view === 'wardrobe' ? wardrobeScroll.current : 0)
  }, [view])

  // A quiet load keeps showing the current list, also when it fails.
  const loadGarments = useCallback(async (quiet = false) => {
    const load = ++latestLoad.current
    if (!quiet) setGarments({ status: 'loading' })
    let next: GarmentsState
    try {
      next = { status: 'ready', garments: await getGarments() }
    } catch (ex) {
      next = { status: 'error', error: describeLoadError(ex, navigator.onLine) }
    }
    if (load !== latestLoad.current) return
    if (next.status === 'ready') loadedAt.current = Date.now()
    else if (quiet) return
    setGarments(next)
  }, [])

  useEffect(() => {
    void loadGarments()
  }, [loadGarments])

  // An installed app can stay open for days, but its picture links expire.
  useEffect(() => {
    const refresh = () => {
      const age = Date.now() - loadedAt.current
      if (!document.hidden && loadedAt.current > 0 && age > PICTURE_LINK_SECONDS * 1000 * 0.8) void loadGarments(true)
    }
    document.addEventListener('visibilitychange', refresh)
    return () => document.removeEventListener('visibilitychange', refresh)
  }, [loadGarments])

  // Applies a saved change to the list without loading it again.
  function changeList(change: (list: Garment[]) => Garment[]) {
    if (garments.status !== 'ready') return void loadGarments()
    latestLoad.current++ // a load still under way would bring back the old list
    setGarments((g) => (g.status === 'ready' ? { status: 'ready', garments: change(g.garments) } : g))
  }

  // A reload may have brought the garment already.
  const listGarment = (garment: Garment) => changeList((list) => [garment, ...list.filter((g) => g.id !== garment.id)])

  const onSaved = (garment: Garment) => {
    setUnsaved(false)
    listGarment(garment)
  }

  const [justAdded, setJustAdded] = useState<string[]>([])
  const intake = useIntake(user.id, (garment) => {
    listGarment(garment)
    setJustAdded((ids) => [garment.id, ...ids.filter((id) => id !== garment.id)])
  })
  const stylist = useStylist(user.id)
  const adding = intake.items.some((i) => i.problem === null)

  const onChanged = (id: string, change: Partial<Garment>) =>
    changeList((list) => list.map((g) => (g.id === id ? { ...g, ...change } : g)))

  const prettify = usePrettify(user.id, ({ id, pictureUrl, look, hasPretty }) => onChanged(id, { pictureUrl, look, hasPretty }))

  const list = garments.status === 'ready' ? garments.garments : []
  const open = list.find((g) => g.id === openId)
  const onOpen = (id: string) => {
    setOpenId(id)
    setView('garment')
  }

  return (
    <>
      <TopBar view={view} setView={setView} />
      <Page>
        {/* Updating reloads the page, which would throw unsaved work away. */}
        {!unsaved && !adding && !stylist.asking && <UpdateNotice />}
        {view === 'wardrobe' && (
          <Wardrobe
            state={garments}
            filters={filters}
            setFilters={setFilters}
            onRetry={() => loadGarments()}
            onAdd={() => setView('add')}
            onOpen={onOpen}
            intake={
              <>
                <IntakeCard
                  queue={intake}
                  added={justAdded.flatMap((id) => list.find((g) => g.id === id) ?? [])}
                  onOpen={onOpen}
                  onDismiss={() => setJustAdded([])}
                />
                <PrettifyCard prettify={prettify} garments={list} onOpen={onOpen} />
              </>
            }
          />
        )}
        {view === 'garment' &&
          (open ? (
            <GarmentDetail
              key={open.id}
              garment={open}
              userId={user.id}
              prettify={prettify}
              onDirtyChange={setUnsaved}
              onChanged={(change) => onChanged(open.id, change)}
              onOutfits={() => setView('suggest', open.id)}
              onDeleted={() => {
                changeList((list) => list.filter((g) => g.id !== open.id))
                setUnsaved(false)
                setViewNow('wardrobe')
                void prettify.load()
              }}
              onClose={() => setView('wardrobe')}
            />
          ) : (
            <Placeholder>This garment no longer exists.</Placeholder>
          ))}
        {view === 'add' && (
          <AddGarment
            userId={user.id}
            onDirtyChange={setUnsaved}
            onSaved={onSaved}
            onOpen={onOpen}
            onAddMany={intake.add}
            onQueued={() => {
              setUnsaved(false)
              setViewNow('wardrobe')
            }}
            onClose={() => setView('wardrobe')}
          />
        )}
        {view === 'outfits' && (
          <Outfits garments={garments} onRetryGarments={() => loadGarments()} unsaved={unsaved} onDirtyChange={setUnsaved} />
        )}
        {view === 'suggest' && (
          <Suggest
            stylist={stylist}
            startWith={aroundId}
            onBackToGarment={onOpen}
            garments={garments}
            onRetryGarments={() => loadGarments()}
            unsaved={unsaved}
            onDirtyChange={setUnsaved}
            onSaved={() => {
              setUnsaved(false)
              setViewNow('outfits')
            }}
          />
        )}
        {view === 'settings' && <Settings email={user.email} />}
      </Page>
      <BottomNav view={view} setView={setView} />
    </>
  )
}
