import { useCallback, useEffect, useRef, useState } from 'react'
import { loadLooks, storeLooks } from '../data/look-store'
import { askStylist, getStyleProfile, saveStyleProfile } from '../data/repository'
import { describeLoadError } from '../engine/load-error'
import { weatherFor } from '../engine/occasions'
import type { Occasion } from '../engine/outfits'
import type { Season } from '../engine/score'
import { idsOf } from '../engine/style'
import type { StyleProfile } from '../engine/style'
import { addLooks, buildBrief, numbered, removeLook, toLooks, wearableLooks } from '../engine/stylist'
import type { Look } from '../engine/stylist'
import type { Garment } from '../engine/types'
import { wardrobeSheets } from './sheets'

export type Stylist = ReturnType<typeof useStylist>

export const lookKey = (occasion: Occasion, season: Season) => `${occasion} ${weatherFor(occasion, season)}`

// The style profile and the stylist's outfits. Lives above the tabs, so a paid
// answer is not lost by looking at another tab, and kept on the device.
export function useStylist(userId: string) {
  // undefined until loaded: nothing may be saved over a profile not seen yet.
  const [profile, setProfile] = useState<StyleProfile | null | undefined>(undefined)
  const [profileError, setProfileError] = useState('')
  const [looks, setLooks] = useState(() => loadLooks(userId))
  const [asking, setAsking] = useState<string | null>(null)
  const [askError, setAskError] = useState<{ key: string; message: string } | null>(null)

  useEffect(() => storeLooks(userId, looks), [userId, looks])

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

  async function ask(garments: Garment[], occasion: Occasion, today: Season) {
    if (asking) return
    const key = lookKey(occasion, today)
    setAsking(key)
    setAskError(null)
    try {
      if (!navigator.onLine) throw new Error('You are offline.')
      const list = numbered(garments)
      const seen = wearableLooks(looks[key] ?? [], garments).map((l) => l.pieces)
      const brief = buildBrief(list, { occasion, season: weatherFor(occasion, today), profile: profile ?? null, seen: seen.map(idsOf) })
      const answer = toLooks(await askStylist(brief, await wardrobeSheets(list)), list, seen)
      if (answer.length === 0) throw new Error('The stylist had no new outfit to offer. You can try again.')
      setLooks((all) => addLooks(all, key, answer))
    } catch (ex) {
      setAskError({ key, message: ex instanceof Error ? ex.message : 'The stylist could not be reached.' })
    }
    setAsking(null)
  }

  const remove = (key: string, look: Look) => setLooks((all) => removeLook(all, key, look))

  return { profile, profileError, load, save, looks, asking, askError, ask, remove }
}
