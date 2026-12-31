import { EMPTY_DRAFT, applyDetails, toNewGarment } from './draft'
import type { Garment, GarmentDetails, NewGarment } from './types'

// A photographed garment on its way into the wardrobe. The AI answers are kept
// with it, so nothing that was paid for is asked twice.
export interface QueuedPhoto {
  id: string // becomes the garment's id, so a repeated save cannot duplicate it
  userId: string
  addedAt: number
  status: 'active' | 'wishlist'
  photo: Blob
  cutout: Blob | null
  details: GarmentDetails | null
  problem: string | null // set when it needs the user
}

export interface IntakeSteps {
  load: () => Promise<QueuedPhoto[]>
  store: (item: QueuedPhoto) => Promise<void>
  discard: (id: string) => Promise<void>
  cutOut: (photo: Blob) => Promise<Blob>
  describe: (photo: Blob) => Promise<GarmentDetails>
  save: (item: QueuedPhoto, garment: NewGarment) => Promise<Garment>
  online: () => boolean
  isTemporary: (error: unknown) => boolean
  explain: (error: unknown) => string
  pause: () => Promise<void>
}

const AT_ONCE = 2
const MAX_ATTEMPTS = 3

// Works through the queue: cut out, describe, save, forget.
export class Intake {
  private items: QueuedPhoto[] = []
  private busy = new Set<string>()
  private attempts = new Map<string, number>()
  private workers = 0
  private state: 'new' | 'running' | 'stopped' = 'new'

  constructor(
    private steps: IntakeSteps,
    private onChange: (items: QueuedPhoto[]) => void,
    private onSaved: (garment: Garment) => void
  ) {}

  // Picks up what an earlier visit left behind.
  async start() {
    const stored = await this.steps.load()
    if (this.state !== 'new') return
    this.state = 'running'
    const known = new Set(this.items.map((i) => i.id))
    this.items = [...stored.filter((i) => !known.has(i.id)), ...this.items].sort((a, b) => a.addedAt - b.addedAt)
    this.changed()
    this.resume()
  }

  stop() {
    this.state = 'stopped'
  }

  // Resolves once the photos are safely stored, before any of them is processed.
  async add(photos: Blob[], userId: string, status: QueuedPhoto['status']) {
    const now = Date.now()
    const added = photos.map((photo, i) => ({
      id: crypto.randomUUID(), userId, addedAt: now + i, status, photo, cutout: null, details: null, problem: null,
    }))
    try {
      for (const item of added) await this.steps.store(item)
    } catch (ex) {
      // All or nothing: the caller still has the photos and can try again.
      await Promise.allSettled(added.map((item) => this.steps.discard(item.id)))
      throw ex
    }
    this.items = [...this.items, ...added]
    this.changed()
    this.resume()
  }

  // Also called when the connection returns.
  resume() {
    while (this.workers < AT_ONCE && this.next()) {
      this.workers++
      void this.work().finally(() => {
        this.workers--
        this.resume() // for a photo that arrived in this very moment
      })
    }
  }

  async retry(ids: string[]) {
    for (const id of ids) {
      this.attempts.delete(id)
      await this.update(id, { problem: null })
    }
    this.resume()
  }

  async remove(id: string) {
    if (this.busy.has(id)) return
    await this.steps.discard(id)
    this.items = this.items.filter((i) => i.id !== id)
    this.changed()
  }

  private next() {
    if (this.state !== 'running' || !this.steps.online()) return undefined
    return this.items.find((i) => i.problem === null && !this.busy.has(i.id))
  }

  private async work() {
    for (let item = this.next(); item; item = this.next()) {
      const { id } = item
      this.busy.add(id)
      try {
        const garment = await this.process(id)
        this.items = this.items.filter((i) => i.id !== id)
        this.onSaved(garment)
        this.changed()
        // The garment is saved. If this fails, the next visit saves the same one again.
        await this.steps.discard(id).catch(() => undefined)
      } catch (ex) {
        await this.failed(id, ex)
      } finally {
        this.busy.delete(id)
      }
    }
  }

  private async process(id: string): Promise<Garment> {
    const { photo, cutout, details } = this.get(id)
    const answers = await Promise.allSettled([
      cutout ? null : this.steps.cutOut(photo).then((c) => this.update(id, { cutout: c })),
      details ? null : this.steps.describe(photo).then((d) => this.update(id, { details: d })),
    ])
    const refused = answers.find((a) => a.status === 'rejected')
    if (refused) throw refused.reason
    const item = this.get(id)
    const garment = item.details && toNewGarment(applyDetails({ ...EMPTY_DRAFT, status: item.status }, item.details, new Set()))
    if (!garment) throw new Error('The photo could not be described.')
    return this.steps.save(item, garment)
  }

  private async failed(id: string, ex: unknown) {
    if (this.steps.isTemporary(ex) || !this.steps.online()) {
      if (!this.steps.online()) return // resume() continues it
      const attempts = (this.attempts.get(id) ?? 0) + 1
      this.attempts.set(id, attempts)
      if (attempts < MAX_ATTEMPTS) return this.steps.pause()
    }
    await this.update(id, { problem: this.steps.explain(ex) })
  }

  private get(id: string): QueuedPhoto {
    const item = this.items.find((i) => i.id === id)
    if (!item) throw new Error('This photo is no longer in the queue.')
    return item
  }

  private async update(id: string, change: Partial<QueuedPhoto>) {
    const item = { ...this.get(id), ...change }
    this.items = this.items.map((i) => (i.id === id ? item : i))
    this.changed()
    // A full disk must not stop the queue: the item is still in memory.
    await this.steps.store(item).catch(() => undefined)
  }

  private changed() {
    if (this.state !== 'stopped') this.onChange(this.items)
  }
}
