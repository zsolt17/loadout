import { outfitKey, wearing } from './outfits'
import { scoreOutfit } from './score'
import { GOOD_SCORE, startFor, suggestOutfits, unavailable } from './suggest'
import type { Category, Color, Formality, Garment } from './types'

const make = (name: string, category: Category, colorMain: Color, formality: Formality, more: Partial<Garment> = {}): Garment => ({
  id: name, name, category, colorMain, formality, subcategory: null, colorSecondary: null, pattern: 'solid',
  warmth: 'all', surface: null, shade: null, fit: null, material: null, brand: null, size: null, notes: null, pictureUrl: null, look: 'cutout', hasPretty: false, createdAt: '', updatedAt: '', ...more,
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

it('leaves out what breaks the dress code', () => {
  const ids = used(suggestOutfits(wardrobe, 'office', 'cold', 'day', 50))
  expect(ids.has('brown boots')).toBe(true)
  expect(ids.has('runners')).toBe(false)
})

it('dresses for the weather', () => {
  expect(suggestOutfits(wardrobe, 'office', 'cold', 'd', 9).every((s) => s.pieces.mid)).toBe(true)
  expect(suggestOutfits(wardrobe, 'office', 'warm', 'd', 9).every((s) => !s.pieces.mid)).toBe(true)
})

describe('layers', () => {
  const parka = make('parka', 'jacket', 'black', 3, { warmth: 'winter' })
  const blazer = make('blazer', 'jacket', 'grey', 4, { warmth: 'mid' })
  const layers = (season: 'cold' | 'mild' | 'warm', extra = [parka, blazer]) =>
    (['casual', 'office', 'evening', 'formal'] as const).flatMap((o) => suggestOutfits([...wardrobe, ...extra], o, season, 'd', 9)).map((s) => s.pieces)
  it('cold: always a jacket, a light one over a pullover', () => {
    const all = layers('cold')
    expect(all.length).toBeGreaterThan(9)
    expect(all.every((p) => p.outer === 'parka' || (p.outer === 'blazer' && p.mid))).toBe(true)
  })
  it('mild: a light jacket or a pullover, never a winter jacket', () => {
    const all = layers('mild')
    expect(all.every((p) => (p.outer === 'blazer') !== (p.mid !== null) && p.outer !== 'parka')).toBe(true)
    expect(new Set(all.map((p) => p.outer)).size).toBe(2)
  })
  it('warm: no jacket and no pullover, also when formal', () => {
    const all = layers('warm')
    expect(all.length).toBeGreaterThan(9)
    expect(all.every((p) => !p.outer && !p.mid)).toBe(true)
  })
  it('still suggests something without a jacket to wear', () => expect(layers('cold', []).every((p) => p.mid)).toBe(true))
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

it('shows the real score when a tie earns a point', () => {
  const red = make('red tie', 'tie', 'burgundy', 5)
  const all = [suit, red, ...wardrobe.filter((g) => ['white shirt', 'black boots'].includes(g.id))]
  const [first] = suggestOutfits(all, 'evening', 'cold', 'd', 1)
  expect(first.pieces.tie).toBe('red tie')
  expect(first.total).toBe(scoreOutfit(wearing(first.pieces, all), 'evening', 'cold')?.total)
})

it('says what is not available, and suggests nothing bad', () => {
  expect(unavailable(wardrobe)).toEqual([])
  expect(unavailable(wardrobe.filter((g) => g.category !== 'shoes'))).toEqual(['shoes'])
  expect(suggestOutfits([], 'office', 'cold', 'd', 3)).toEqual([])
  const sporty = wardrobe.filter((g) => g.category !== 'shoes' || g.id === 'runners')
  expect(suggestOutfits(sporty, 'office', 'cold', 'd', 3)).toEqual([])
})

describe('around one garment', () => {
  const parka = make('parka', 'jacket', 'black', 3, { warmth: 'winter' })
  const blazer = make('blazer', 'jacket', 'grey', 4, { warmth: 'mid' })
  const joggers = make('joggers', 'sweatpants', 'grey', 1)
  const all = [...wardrobe, parka, blazer, joggers, suit, tie]
  const get = (id: string) => all.find((g) => g.id === id)!
  const around = (id: string, season: 'cold' | 'mild' | 'warm' = 'cold') => suggestOutfits(all, 'office', season, 'd', 6, null, get(id))
  it.each(['white tee', 'white shirt', 'grey pullover', 'parka', 'blue jeans', 'black boots', 'brown belt'])('%s is in every outfit', (id) => {
    const list = around(id)
    expect(list.length).toBeGreaterThan(2)
    for (const s of list) {
      expect(Object.values(s.pieces)).toContain(id)
      expect(scoreOutfit(wearing(s.pieces, all), 'office', 'cold')?.total).toBe(s.total)
    }
  })
  it('keeps the rules for layers and never doubles pants with a suit', () => {
    expect(around('parka', 'mild')).toEqual([])
    expect(around('grey pullover', 'warm')).toEqual([])
    expect(around('blazer').every((s) => s.pieces.mid)).toBe(true)
    expect(around('blue jeans').every((s) => s.pieces.outer !== 'suit')).toBe(true)
  })
  it('a tie comes with a shirt', () => {
    const list = suggestOutfits(all, 'evening', 'cold', 'd', 6, null, tie)
    expect(list.length).toBeGreaterThan(0)
    expect(list.every((s) => s.pieces.tie === 'tie' && s.pieces.top === 'white shirt')).toBe(true)
  })
  it('starts with the weather of today when it can, and a fitting occasion', () => {
    expect(startFor(get('white tee'), all, 'warm')).toEqual({ occasion: 'casual', season: 'warm' })
    expect(startFor(parka, all, 'warm')?.season).toBe('cold')
    expect(startFor(get('grey pullover'), all, 'warm')?.season).toBe('mild')
    expect(startFor(joggers, all, 'cold')?.occasion).toBe('workout')
    expect(startFor(get('white tee'), [get('white tee')], 'cold')).toBeNull()
  })
})

describe('variety', () => {
  const gym = [
    make('sport tee', 'tshirt', 'black', 1), make('white tee', 'tshirt', 'white', 3), make('blue tee', 'tshirt', 'light_blue', 3),
    make('fleece', 'hoodie', 'black', 2), make('hoodie', 'hoodie', 'olive', 2),
    make('joggers', 'sweatpants', 'black', 1), make('track pants', 'sweatpants', 'black', 1), make('runners', 'shoes', 'khaki', 1),
  ]
  it('uses every T-shirt for a workout, also with a small wardrobe', () => {
    const list = suggestOutfits(gym, 'workout', 'cold', 'day', 3)
    expect(list).toHaveLength(3)
    expect(new Set(list.map((s) => s.pieces.base)).size).toBeGreaterThan(1)
  })
  it.each(['office', 'casual', 'workout', 'evening'] as const)('%s: any two differ in at least two pieces', (occasion) => {
    const list = suggestOutfits([...wardrobe, ...gym], occasion, 'cold', 'day', 9)
    list.forEach((a, i) =>
      list.slice(i + 1).forEach((b) => {
        const slots = Object.keys(a.pieces) as (keyof typeof a.pieces)[]
        const differ = slots.filter((s) => s !== 'belt' && s !== 'tie' && a.pieces[s] !== b.pieces[s])
        expect(differ.length).toBeGreaterThanOrEqual(2)
      })
    )
  })
  it('gives fewer rather than repeats', () => {
    const few = gym.filter((g) => ['sport tee', 'joggers', 'track pants', 'runners', 'hoodie'].includes(g.id))
    expect(suggestOutfits(few, 'workout', 'warm', 'day', 3)).toHaveLength(1)
  })
})
