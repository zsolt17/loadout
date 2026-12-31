import { outfitKey, wearing } from './outfits'
import { scoreOutfit } from './score'
import { GOOD_SCORE, suggestOutfits, unavailable } from './suggest'
import type { Category, Color, Formality, Garment } from './types'

const make = (name: string, category: Category, colorMain: Color, formality: Formality, more: Partial<Garment> = {}): Garment => ({
  id: name, name, category, colorMain, formality, status: 'active', subcategory: null, colorSecondary: null, pattern: 'solid',
  warmth: 'all', material: null, brand: null, size: null, notes: null, pictureUrl: null, createdAt: '', updatedAt: '', ...more,
})
const wardrobe = [
  make('white tee', 'tshirt', 'white', 3), make('black tee', 'tshirt', 'black', 3), make('white shirt', 'shirt', 'white', 4),
  make('grey pullover', 'pullover', 'grey', 4, { warmth: 'winter' }), make('black pullover', 'pullover', 'black', 4, { warmth: 'winter' }),
  make('blue jeans', 'pants', 'blue', 3), make('khaki chino', 'pants', 'khaki', 4), make('grey jeans', 'pants', 'grey', 3),
  make('runners', 'shoes', 'khaki', 1), make('black boots', 'shoes', 'black', 4), make('brown boots', 'shoes', 'brown', 4),
  make('black belt', 'belt', 'black', 4), make('brown belt', 'belt', 'brown', 4),
]
const suit = make('suit', 'suit', 'charcoal', 5)
const tie = make('tie', 'tie', 'navy', 5)
const used = (list: { pieces: object }[]) => new Set(list.flatMap((s) => Object.values(s.pieces)))

it('suggests complete, good outfits whose score is the real one', () => {
  const list = suggestOutfits(wardrobe, 'office', 'cold', 'day', 3)
  expect(list).toHaveLength(3)
  for (const s of list) {
    expect(s.total).toBeGreaterThanOrEqual(GOOD_SCORE)
    expect(scoreOutfit(wearing(s.pieces, wardrobe), 'office', 'cold')?.total).toBe(s.total)
  }
})

it('makes the three differ', () => {
  for (const day of ['1', '2', '3', '4', '5']) {
    const list = suggestOutfits(wardrobe, 'office', 'cold', day, 3)
    expect(new Set(list.map((s) => s.pieces.bottom)).size).toBeGreaterThan(1)
    expect(new Set(list.map((s) => s.pieces.mid)).size).toBe(2)
    expect(new Set(list.map((s) => s.pieces.shoes)).size).toBe(2)
  }
})

it('leans smarter in the evening than on a casual day', () => {
  // Judged by the first suggestion: later ones trade this for variety.
  const formality = (occasion: 'casual' | 'evening') => {
    const worn = ['1', '2', '3', '4', '5'].flatMap((day) =>
      Object.values(wearing(suggestOutfits(wardrobe, occasion, 'cold', day, 1)[0].pieces, wardrobe))
    )
    return worn.reduce((sum, g) => sum + g.formality, 0) / worn.length
  }
  expect(formality('evening')).toBeGreaterThan(formality('casual') + 0.2)
})

it('copes with a very large wardrobe', () => {
  const big = [...Array(12).keys()].flatMap((n) => wardrobe.map((g) => ({ ...g, id: `${g.id} ${n}` })))
  expect(suggestOutfits(big, 'casual', 'cold', 'd', 3)).toHaveLength(3)
})

it('keeps earlier suggestions when asked for more, without repeats', () => {
  const six = suggestOutfits(wardrobe, 'casual', 'mild', 'day', 6)
  expect(six.slice(0, 3)).toEqual(suggestOutfits(wardrobe, 'casual', 'mild', 'day', 3))
  expect(new Set(six.map((s) => outfitKey(s.pieces))).size).toBe(6)
})

it('stays the same within a day and changes over a week', () => {
  const on = (day: string) => JSON.stringify(suggestOutfits(wardrobe, 'office', 'cold', day, 3))
  expect(on('1')).toBe(on('1'))
  expect(new Set(['1', '2', '3', '4', '5', '6', '7'].map(on)).size).toBeGreaterThan(3)
})

it('leaves out the wash, the wishlist and what breaks the dress code', () => {
  const some = wardrobe.map((g) =>
    g.id === 'black boots' ? { ...g, status: 'wash' as const } : g.id === 'blue jeans' ? { ...g, status: 'wishlist' as const } : g
  )
  const ids = used(suggestOutfits(some, 'office', 'cold', 'day', 50))
  expect(ids.has('brown boots')).toBe(true)
  for (const id of ['black boots', 'blue jeans', 'runners']) expect(ids.has(id)).toBe(false)
})

it('dresses for the weather', () => {
  expect(suggestOutfits(wardrobe, 'office', 'cold', 'd', 9).every((s) => s.pieces.mid)).toBe(true)
  expect(suggestOutfits(wardrobe, 'office', 'warm', 'd', 9).every((s) => !s.pieces.mid)).toBe(true)
})

it('matches the belt to the shoes', () => {
  for (const s of suggestOutfits(wardrobe, 'office', 'cold', 'day', 9)) {
    expect(s.pieces.belt).toBe(s.pieces.shoes === 'black boots' ? 'black belt' : 'brown belt')
  }
})

it('adds a tie to a suit in the evening', () => {
  const list = suggestOutfits([suit, tie, ...wardrobe.filter((g) => ['white shirt', 'black boots'].includes(g.id))], 'evening', 'cold', 'd', 3)
  expect(list[0].pieces).toMatchObject({ outer: 'suit', top: 'white shirt', bottom: null, tie: 'tie' })
})

it('says what is not available, and suggests nothing bad', () => {
  expect(unavailable(wardrobe)).toEqual([])
  expect(unavailable(wardrobe.filter((g) => g.category !== 'shoes'))).toEqual(['shoes'])
  expect(suggestOutfits([], 'office', 'cold', 'd', 3)).toEqual([])
  const sporty = wardrobe.filter((g) => g.category !== 'shoes' || g.id === 'runners')
  expect(suggestOutfits(sporty, 'office', 'cold', 'd', 3)).toEqual([])
})
