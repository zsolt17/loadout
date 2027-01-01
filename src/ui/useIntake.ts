import { useEffect, useRef, useState } from 'react'
import { discardQueued, loadQueue, storeQueued } from '../data/intake-store'
import { describePhoto, removeBackground, saveGarment } from '../data/repository'
import { Intake } from '../engine/intake'
import type { QueuedPhoto } from '../engine/intake'
import { describeLoadError } from '../engine/load-error'
import { proposeShade } from '../engine/shade'
import type { Garment } from '../engine/types'
import { measureLightness, trimCutout } from './photo'

export interface IntakeQueue {
  items: QueuedPhoto[]
  add: (photos: Blob[]) => Promise<void>
  retry: (ids: string[]) => void
  remove: (id: string) => void
}

const RETRY_PAUSE_MS = 5000

// Runs the photo queue for as long as the user is signed in, on every screen.
export function useIntake(userId: string, onSaved: (garment: Garment) => void): IntakeQueue {
  const [items, setItems] = useState<QueuedPhoto[]>([])
  const intake = useRef<Intake | null>(null)
  const latestOnSaved = useRef(onSaved)
  useEffect(() => {
    latestOnSaved.current = onSaved
  })

  useEffect(() => {
    const queue = new Intake(
      {
        load: () => loadQueue(userId),
        store: storeQueued,
        discard: discardQueued,
        cutOut: async (photo) => trimCutout(await removeBackground(photo)),
        describe: describePhoto,
        save: async (item, garment) => {
          const shade = proposeShade(garment.colorMain, item.cutout && (await measureLightness(item.cutout)))
          return saveGarment(item.id, userId, { ...garment, shade }, { photo: item.photo, cutout: item.cutout })
        },
        online: () => navigator.onLine,
        isTemporary: (ex) =>
          (ex as { temporary?: boolean }).temporary === true || describeLoadError(ex, true).kind === 'unreachable',
        explain: (ex) => describeLoadError(ex, true).message,
        pause: () => new Promise((resolve) => setTimeout(resolve, RETRY_PAUSE_MS)),
      },
      setItems,
      (garment) => latestOnSaved.current(garment)
    )
    intake.current = queue

    // One window at a time, or two would pay for the same photo.
    let release = () => {}
    const closed = new Promise<void>((resolve) => (release = resolve))
    const run = async () => {
      await queue.start().catch((ex) => console.error('Could not read the photo queue', ex))
      await closed
    }
    void (navigator.locks ? navigator.locks.request('loadout-intake', run) : run())

    const resume = () => queue.resume()
    window.addEventListener('online', resume)
    document.addEventListener('visibilitychange', resume)
    return () => {
      window.removeEventListener('online', resume)
      document.removeEventListener('visibilitychange', resume)
      queue.stop()
      release()
    }
  }, [userId])

  return {
    items,
    add: async (photos) => intake.current?.add(photos, userId),
    retry: (ids) => void intake.current?.retry(ids),
    remove: (id) => void intake.current?.remove(id),
  }
}
