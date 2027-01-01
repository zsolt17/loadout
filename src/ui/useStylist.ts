import { useCallback, useEffect, useRef, useState } from 'react'
import { loadSearches, storeSearches } from '../data/look-store'
import { askStylist, getStyleProfile, saveStyleProfile } from '../data/repository'
import { describeLoadError } from '../engine/load-error'
import type { Occasion } from '../engine/outfits'
import type { Season } from '../engine/score'
import { idsOf } from '../engine/style'
import type { StyleProfile } from '../engine/style'
import { addSearch, buildBrief, numbered, removeLook, removeSearch, replaceLooks, toLooks, wearableLooks } from '../engine/stylist'
import type { Look, Search } from '../engine/stylist'
import type { Garment } from '../engine/types'
import { wardrobeSheets } from './sheets'

export type Stylist = ReturnType<typeof useStylist>

// The style profile and the stylist's outfits. Lives above the tabs, so a paid
// answer is not lost by looking at another tab, and kept on the device.
export function useStylist(userId: string) {
  // undefined until loaded: nothing may be saved over a profile not seen yet.
  const [profile, setProfile] = useState<StyleProfile | null | undefined>(undefined)
  const [profileError, setProfileError] = useState('')
  const [searches, setSearches] = useState(() => loadSearches(userId))
  const [openSearch, setOpenSearch] = useState<string | null>(null)
  // The search being answered again, or 'new'.
  const [asking, setAsking] = useState<string | null>(null)
  const [askError, setAskError] = useState<{ about: string; message: string } | null>(null)

  useEffect(() => storeSearches(userId, searches), [userId, searches])

  const load = useCallback(async () => {
    setProfileError('')
    try {
      setProfile(await getStyleProfile())
    } catch (ex) {
      setProfileError(`Your style could not be loaded. ${describeLoadError(ex, navigator.onLine).message}`)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  // One after the other, so the newest is also the last to arrive.
  const saving = useRef<Promise<unknown>>(Promise.resolve())
  const latest = useRef(0)

  // Shows the change at once and takes it back if it cannot be saved.
  async function save(next: StyleProfile): Promise<boolean> {
    if (profile === undefined) return false
    const before = profile
    const mine = ++latest.current
    setProfile(next)
    setProfileError('')
    const work = saving.current.then(() => saveStyleProfile(userId, next))
    saving.current = work.catch(() => undefined)
    try {
      await work
      return true
    } catch (ex) {
      if (mine === latest.current) setProfile(before)
      setProfileError(`Not saved. ${describeLoadError(ex, navigator.onLine).message}`)
      return false
    }
  }

  // With `again`, the answer takes the place of that search's outfits, once it has arrived.
  async function ask(garments: Garment[], occasion: Occasion, season: Season, again?: Search) {
    if (asking) return
    const about = again?.id ?? 'new'
    setAsking(about)
    setAskError(null)
    try {
      if (!navigator.onLine) throw new Error('You are offline.')
      const list = numbered(garments)
      const before = searches.filter((s) => s.occasion === occasion && s.season === season).flatMap((s) => s.looks)
      const seen = wearableLooks(before, garments).map((l) => l.pieces)
      const brief = buildBrief(list, { occasion, season, profile: profile ?? null, seen: seen.map(idsOf) })
      const answer = toLooks(await askStylist(brief, await wardrobeSheets(list)), list, seen)
      if (answer.length === 0) throw new Error('The stylist had no new outfit to offer. You can try again.')
      const id = again?.id ?? crypto.randomUUID()
      const at = Date.now()
      setSearches((all) => (again ? replaceLooks(all, id, answer, at) : addSearch(all, { id, occasion, season, at, looks: answer })))
      setOpenSearch(id)
    } catch (ex) {
      setAskError({ about, message: ex instanceof Error ? ex.message : 'The stylist could not be reached.' })
    }
    setAsking(null)
  }

  const remove = (id: string, look?: Look) => setSearches((all) => (look ? removeLook(all, id, look) : removeSearch(all, id)))

  return { profile, profileError, load, save, searches, openSearch, setOpenSearch, asking, askError, ask, remove }
}
