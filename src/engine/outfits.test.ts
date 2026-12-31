import { readFileSync } from 'node:fs'
import { CATEGORIES } from './garments'
import { NO_PIECES, OCCASIONS, SLOTS, SLOT_CATEGORIES, choicesFor, neighbour, outfitNotes, outfitTitle, putOn, wearing, wearsSuit } from './outfits'
import type { Category, Garment, Status } from './types'

const garment = (id: string, category: Category, status: Status = 'active'): Garment => ({
  id, category, status, name: id, subcategory: null, colorMain: 'black', colorSecondary: null, pattern: 'solid',
  formality: 3, warmth: 'all', material: null, brand: null, size: null, notes: null, pictureUrl: null, createdAt: '', updatedAt: '',
})
const jacket = garment('jacket', 'jacket')
const suit = garment('suit', 'suit')
const jeans = garment('jeans', 'pants')
const chino = garment('chino', 'pants')
const washed = garment('washed', 'pants', 'wash')
const cargo = garment('cargo', 'pants', 'wishlist')
const old = garment('old', 'pants', 'retired')
const all = [jacket, suit, jeans, chino, washed, cargo, old]
const ids = (list: Garment[]) => list.map((g) => g.id)

describe('matches 0003_outfits.sql', () => {
  const sql = readFileSync('supabase/migrations/0003_outfits.sql', 'utf8')
  it('occasions', () => {
    const list = sql.match(/check \(occasion in \(([^)]*)\)/)?.[1] ?? ''
    expect([...list.matchAll(/'([^']+)'/g)].map((m) => m[1])).toEqual([...OCCASIONS])
  })
  it('slots', () => {
    const added = readFileSync('supabase/migrations/0004_layered_tops.sql', 'utf8')
    const columns = [...sql.matchAll(/^ {2}(\w+)_id +uuid,/gm), ...added.matchAll(/add column (\w+)_id uuid/g)]
    expect(columns.map((m) => m[1]).sort()).toEqual([...SLOTS].sort())
  })
})

it('gives every category exactly one slot', () => {
  expect(Object.values(SLOT_CATEGORIES).flat().sort()).toEqual([...CATEGORIES].sort())
})

describe('choicesFor', () => {
  it('offers available pieces only', () => expect(ids(choicesFor('bottom', all, false, null))).toEqual(['jeans', 'chino']))
  it('adds the wishlist on request', () => expect(ids(choicesFor('bottom', all, true, null))).toEqual(['jeans', 'chino', 'cargo']))
  it('keeps the current piece whatever its status', () => {
    expect(ids(choicesFor('bottom', all, false, 'washed'))).toEqual(['jeans', 'chino', 'washed'])
  })
})

it('a suit replaces the pants, a jacket does not', () => {
  const pieces = putOn(NO_PIECES, 'bottom', jeans)
  expect(putOn(pieces, 'outer', jacket)).toMatchObject({ outer: 'jacket', bottom: 'jeans' })
  const suited = putOn(pieces, 'outer', suit)
  expect(suited).toMatchObject({ outer: 'suit', bottom: null })
  expect(wearsSuit(wearing(suited, all))).toBe(true)
  expect(putOn(suited, 'outer', null)).toEqual(NO_PIECES)
})

describe('neighbour', () => {
  const list = [jeans, chino, cargo]
  it('moves both ways and wraps', () => {
    expect(neighbour(list, 'jeans', 1)?.id).toBe('chino')
    expect(neighbour(list, 'cargo', 1)?.id).toBe('jeans')
    expect(neighbour(list, 'jeans', -1)?.id).toBe('cargo')
  })
  it('copes with an empty slot and an empty list', () => {
    expect(neighbour(list, null, 1)?.id).toBe('jeans')
    expect(neighbour(list, null, -1)?.id).toBe('cargo')
    expect(neighbour([], null, 1)).toBeNull()
  })
})

it('leaves the slot of a deleted garment empty', () => {
  expect(wearing({ ...NO_PIECES, bottom: 'gone', outer: 'jacket' }, all)).toEqual({ outer: jacket })
})

it('says why an outfit cannot be worn', () => {
  expect(outfitNotes({ outer: jacket, bottom: washed })).toEqual(['In the wash: washed'])
  expect(outfitNotes({ outer: jacket, bottom: jeans })).toEqual([])
})

it('titles an outfit by name, then occasion', () => {
  expect(outfitTitle({ name: ' Monday ', occasion: 'office' })).toBe('Monday')
  expect(outfitTitle({ name: ' ', occasion: 'office' })).toBe('Office outfit')
  expect(outfitTitle({ name: null, occasion: null })).toBe('Outfit')
})
