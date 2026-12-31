import { Intake } from './intake'
import type { IntakeSteps, QueuedPhoto } from './intake'
import type { Garment, GarmentDetails, NewGarment } from './types'

const details: GarmentDetails = {
  name: 'Navy chino', category: 'pants', subcategory: null, colorMain: 'navy', colorSecondary: null, pattern: 'solid',
  formality: 4, warmth: 'mid', material: null, brand: null, size: null,
}
const photo = () => new Blob(['photo'])
const temporary = Object.assign(new Error('gone'), { temporary: true })

function setup(overrides: Partial<IntakeSteps> = {}, stored: QueuedPhoto[] = []) {
  const disk = new Map(stored.map((i) => [i.id, i]))
  const saved: (NewGarment & { id: string })[] = []
  const calls = { cutOut: 0, describe: 0, pause: 0, most: 0, now: 0 }
  const steps: IntakeSteps = {
    load: async () => [...disk.values()],
    store: async (i) => void disk.set(i.id, i),
    discard: async (id) => void disk.delete(id),
    cutOut: async () => {
      calls.cutOut++
      calls.most = Math.max(calls.most, ++calls.now)
      await new Promise((r) => setTimeout(r, 1))
      calls.now--
      return new Blob(['cut'])
    },
    describe: async () => (calls.describe++, details),
    save: async (item, garment) => {
      saved.push({ ...garment, id: item.id })
      return { ...garment, id: item.id } as Garment
    },
    online: () => true,
    isTemporary: (ex) => ex === temporary,
    explain: (ex) => (ex as Error).message,
    pause: async () => void calls.pause++,
    ...overrides,
  }
  let items: QueuedPhoto[] = []
  const intake = new Intake(steps, (i) => (items = i), () => undefined)
  return { intake, disk, saved, calls, steps, items: () => items }
}
const settle = () => new Promise((r) => setTimeout(r, 40))

it('saves every photo by itself, two at a time, and empties the queue', async () => {
  const t = setup()
  await t.intake.start()
  await t.intake.add([photo(), photo(), photo(), photo(), photo()], 'u', 'wishlist')
  expect(t.disk.size).toBe(5)
  await settle()
  expect(t.saved).toHaveLength(5)
  expect(t.saved[0]).toMatchObject({ name: 'Navy chino', status: 'wishlist' })
  expect(t.calls.most).toBe(2)
  expect([t.disk.size, t.items().length]).toEqual([0, 0])
})

it('continues after a restart without paying again for what is known', async () => {
  const left: QueuedPhoto = { id: 'a', userId: 'u', addedAt: 1, status: 'active', photo: photo(), cutout: photo(), details: null, problem: null }
  const t = setup({}, [left])
  await t.intake.start()
  await settle()
  expect(t.saved.map((s) => s.id)).toEqual(['a'])
  expect(t.calls).toMatchObject({ cutOut: 0, describe: 1 })
})

it('keeps a failed photo with its reason, and carries on with the others', async () => {
  let refuse = true
  const t = setup({ describe: async () => { if (refuse) { refuse = false; throw new Error('No credit') } return details } })
  await t.intake.start()
  await t.intake.add([photo(), photo()], 'u', 'active')
  await settle()
  expect(t.saved).toHaveLength(1)
  expect(t.items()).toMatchObject([{ problem: 'No credit' }])
  expect([...t.disk.values()]).toMatchObject([{ problem: 'No credit' }])
  const cutouts = t.calls.cutOut
  await t.intake.retry([t.items()[0].id])
  await settle()
  expect(t.saved).toHaveLength(2)
  expect(t.calls.cutOut).toBe(cutouts) // the finished cut-out was reused
})

it('retries a lost connection by itself, but not forever', async () => {
  let failures = 2
  const flaky = setup({ describe: async () => { if (failures-- > 0) throw temporary; return details } })
  await flaky.intake.start()
  await flaky.intake.add([photo()], 'u', 'active')
  await settle()
  expect([flaky.saved.length, flaky.calls.pause, flaky.calls.cutOut]).toEqual([1, 2, 1])

  const down = setup({ describe: async () => { throw temporary } })
  await down.intake.start()
  await down.intake.add([photo()], 'u', 'active')
  await settle()
  expect(down.items()).toMatchObject([{ problem: 'gone' }])
})

it('waits while offline and goes on when told', async () => {
  let online = false
  const t = setup({ online: () => online })
  await t.intake.start()
  await t.intake.add([photo()], 'u', 'active')
  await settle()
  expect([t.calls.describe, t.items().length]).toEqual([0, 1])
  online = true
  t.intake.resume()
  await settle()
  expect(t.saved).toHaveLength(1)
})

it('never saves twice when only the answer to the save was lost', async () => {
  const ids: string[] = []
  const t = setup({ save: async (item, g) => { ids.push(item.id); if (ids.length === 1) throw temporary; return { ...g, id: item.id } as Garment } })
  await t.intake.start()
  await t.intake.add([photo()], 'u', 'active')
  await settle()
  expect(ids).toHaveLength(2)
  expect(ids[0]).toBe(ids[1])
})

it('takes all photos or none when the phone cannot store them', async () => {
  let room = 1
  const t = setup()
  const store = t.steps.store
  t.steps.store = async (i) => { if (room-- <= 0) throw new Error('full'); return store(i) }
  await t.intake.start()
  await expect(t.intake.add([photo(), photo()], 'u', 'active')).rejects.toThrow('full')
  expect([t.disk.size, t.items().length]).toEqual([0, 0])
})

it('does nothing once stopped, and removes on request', async () => {
  const left: QueuedPhoto = { id: 'a', userId: 'u', addedAt: 1, status: 'active', photo: photo(), cutout: null, details: null, problem: 'x' }
  const t = setup({}, [left])
  t.intake.stop()
  await t.intake.start()
  expect(t.saved).toHaveLength(0)
  const u = setup({}, [left])
  await u.intake.start()
  await u.intake.remove('a')
  expect([u.disk.size, u.items().length]).toEqual([0, 0])
})
