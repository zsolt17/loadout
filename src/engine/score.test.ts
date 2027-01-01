import { NO_PIECES, putOn, wearing } from './outfits'
import type { Occasion } from './outfits'
import { STAPLES, bestSwap, missingPiece, missingSlots, scoreOutfit, seasonOf, swapText, upgrades } from './score'
import type { Season } from './score'
import { SLOT_CATEGORIES, SLOTS } from './outfits'
import type { Category, Color, Formality, Garment } from './types'

const make = (name: string, category: Category, colorMain: Color, formality: Formality, more: Partial<Garment> = {}): Garment => ({
  id: name, name, category, colorMain, formality, subcategory: null, colorSecondary: null, pattern: 'solid',
  warmth: 'all', surface: null, shade: null, fit: null, material: null, brand: null, size: null, notes: null, pictureUrl: null, look: 'cutout', hasPretty: false, createdAt: '', updatedAt: '', ...more,
})
const suit = make('suit', 'suit', 'charcoal', 5)
const shirt = make('white shirt', 'shirt', 'white', 4, { surface: 'smooth', fit: 'regular' })
const tee = make('white tee', 'tshirt', 'white', 3, { warmth: 'summer', surface: 'smooth', fit: 'regular' })
const green = make('green pullover', 'pullover', 'green', 4, { surface: 'knit', fit: 'regular' })
const denim = make('jeans', 'pants', 'blue', 3, { surface: 'denim', fit: 'regular' })
const blackTee = make('black tee', 'tshirt', 'black', 3)
const pullover = make('grey pullover', 'pullover', 'grey', 4, { warmth: 'winter' })
const olive = make('olive jacket', 'jacket', 'olive', 3)
const jeans = make('grey jeans', 'pants', 'grey', 3)
const blackJeans = make('black jeans', 'pants', 'black', 3)
const chino = make('navy chino', 'pants', 'navy', 4, { surface: 'smooth', fit: 'regular' })
const sweatpants = make('sweatpants', 'sweatpants', 'black', 1)
const sneakers = make('sneakers', 'shoes', 'white', 3)
const boots = make('black boots', 'shoes', 'black', 4)
const oxfords = make('oxfords', 'shoes', 'black', 5)
const runners = make('runners', 'shoes', 'khaki', 1)
const brownBelt = make('brown belt', 'belt', 'brown', 4)
const blackBelt = make('black belt', 'belt', 'black', 4)
const tie = make('tie', 'tie', 'navy', 5)

const dress = (...list: Garment[]) =>
  list.reduce((p, g) => putOn(p, SLOTS.find((s) => SLOT_CATEGORIES[s].includes(g.category))!, g), NO_PIECES)
const score = (list: Garment[], occasion: Occasion | null = null, season: Season = 'mild') =>
  scoreOutfit(wearing(dress(...list), list), occasion, season)
const points = (list: Garment[], occasion?: Occasion | null, season?: Season) =>
  score(list, occasion, season)?.parts.map((p) => p.points)
const reasons = (list: Garment[], occasion?: Occasion | null, season?: Season) =>
  score(list, occasion, season)?.parts.flatMap((p) => p.reasons).join(' | ')

it('waits for a complete outfit', () => {
  expect(score([tee, jeans])).toBeNull()
  expect(missingSlots({ base: tee })).toEqual(['bottom', 'shoes'])
  expect(missingSlots({ outer: suit, top: shirt, shoes: oxfords })).toEqual([])
})

it('gives a correct outfit 8 and explains every part', () => {
  const s = score([shirt, chino, boots, blackBelt], 'office')
  expect(s).toMatchObject({ total: 8, mistake: false })
  expect(s?.parts.map((p) => p.max)).toEqual([3, 2, 2, 1, 2])
  expect(s?.parts.every((p) => p.reasons.length > 0)).toBe(true)
})

describe('formality', () => {
  it('caps sneakers with a suit at 5, however good the rest is', () => {
    const s = score([suit, shirt, sneakers], 'evening')
    expect(s).toMatchObject({ total: 5, mistake: true })
    expect(reasons([suit, shirt, sneakers], 'evening')).toContain('Too casual for a suit: sneakers')
    expect(score([suit, shirt, oxfords, tie], 'evening')).toMatchObject({ total: 8, mistake: false })
  })
  it('takes two points for a gap of two, and calls three a mistake', () => {
    expect(points([tee, jeans, runners])?.[0]).toBe(1)
    expect(score([shirt, chino, runners])).toMatchObject({ mistake: true })
  })
  it('ignores a T-shirt under a shirt', () => {
    expect(score([suit, shirt, tee, oxfords, tie], 'evening')).toMatchObject({ total: 8, mistake: false })
  })
  it('wants a shirt under a tie', () => expect(score([suit, tee, oxfords, tie])?.mistake).toBe(true))
})

describe('colour', () => {
  it('wants contrast between top and pants, unless a jacket gives it', () => {
    expect(points([blackTee, blackJeans, boots])?.[1]).toBe(1)
    expect(points([blackTee, blackJeans, boots, olive])?.[1]).toBe(2)
  })
  it('counts a different T-shirt under an open shirt as contrast', () => {
    const blackShirt = make('black shirt', 'shirt', 'black', 4)
    expect(points([blackShirt, blackJeans, boots])?.[1]).toBe(1)
    expect(points([blackShirt, tee, blackJeans, boots])?.[1]).toBe(2)
    expect(points([blackShirt, blackTee, blackJeans, boots])?.[1]).toBe(1)
  })
  it('spots shades that almost match', () => {
    expect(reasons([blackTee, chino, boots])).toContain('Almost the same shade: black tee and navy chino')
    expect(points([tee, chino, boots])?.[1]).toBe(2)
  })
  it('judges what is visible: the pullover, not the T-shirt under it', () => {
    expect(points([blackTee, pullover, chino, boots])?.[1]).toBe(2)
  })
  it('judges a shirt under a pullover too, because its collar shows', () => {
    const oliveShirt = { ...shirt, id: 'olive shirt', name: 'olive shirt', colorMain: 'olive' as const }
    const oliveTee = { ...tee, name: 'olive tee', colorMain: 'olive' as const }
    const clash = [oliveShirt, green, denim, boots]
    expect(reasons(clash)).toContain('Almost the same shade: green pullover and olive shirt')
    expect(reasons(clash)).toContain('More than one accent colour')
    expect(score(clash)?.total).toBe(8)
    expect(score([shirt, green, denim, boots])?.total).toBe(10)
    expect(score([oliveTee, green, denim, boots])?.total).toBe(10)
  })
  describe('with shades', () => {
    const shaded = (g: Garment, colorMain: Color, shade: Garment['shade']): Garment => ({ ...g, id: `${shade} ${colorMain} ${g.category}`, name: `${shade} ${colorMain} ${g.category}`, colorMain, shade })
    it('a shirt needs to be lighter or darker than a pullover of its colour', () => {
      const under = (shade: Garment['shade']) => [shaded(shirt, 'olive', shade), shaded(green, 'olive', 'dark'), denim, boots]
      expect(reasons(under('dark'))).toContain('The same shade twice')
      expect(points(under('light'))?.[1]).toBe(2)
      expect(points(under(null))?.[1]).toBe(2)
      expect(points([shaded(shirt, 'black', null), shaded(green, 'black', null), denim, boots])?.[1]).toBe(2)
    })
    it('forgives close colours that differ clearly in shade, except olive with green', () => {
      const charcoal = shaded(tee, 'charcoal', null)
      expect(points([charcoal, shaded(denim, 'grey', 'medium'), boots])?.[1]).toBe(2)
      expect(points([charcoal, shaded(denim, 'grey', null), boots])?.[1]).toBe(1)
      expect(points([shaded(shirt, 'olive', 'light'), green, denim, boots])?.[1]).toBe(1)
    })
    it('the same colour above and below the waist works in two shades', () => {
      const on = (shade: Garment['shade']) => [shaded(tee, 'brown', 'dark'), shaded(denim, 'brown', shade), boots]
      expect(points(on('dark'))?.[1]).toBe(1)
      expect(points(on('light'))?.[1]).toBe(2)
      expect(reasons(on('light'))).toContain('Two shades of brown')
    })
    it('a tonal outfit earns the colour point, with black and white around it', () => {
      const greys = (shade: Garment['shade']) => [shaded(green, 'grey', shade), shaded(denim, 'grey', 'medium'), tee, boots]
      expect(reasons(greys('light'))).toContain('Two shades of grey')
      expect(score(greys('light'))?.total).toBe(10)
      expect(reasons(greys(null))).toContain('Shade not filled in')
      expect(reasons(greys('medium'))).toContain('All equally medium')
      expect(reasons([shaded(green, 'grey', 'light'), denim, boots])).toContain('No accent colour')
    })
  })
  it('matches belt and leather shoes, but not sneakers', () => {
    expect(reasons([tee, jeans, boots, brownBelt])).toContain('The belt is brown, the shoes are black')
    expect(points([tee, jeans, sneakers, brownBelt])?.[1]).toBe(2)
  })
  it('allows one pattern and one strong colour', () => {
    const check = { ...shirt, pattern: 'check' as const }
    const red = make('red pullover', 'pullover', 'red', 4)
    expect(points([check, chino, boots])?.[1]).toBe(2)
    expect(points([check, { ...chino, pattern: 'stripe' }, boots])?.[1]).toBe(1)
    expect(points([red, chino, boots])?.[1]).toBe(2)
    expect(points([red, { ...chino, colorMain: 'green' }, boots])?.[1]).toBe(1)
  })
})

describe('style', () => {
  const style = (...list: Garment[]) => score(list)!.parts[4]
  it('gives a point for two different textures, and one for a single accent', () => {
    expect(style(tee, denim, boots)).toMatchObject({ points: 1, reasons: ['Mixed textures: smooth, denim', 'No accent colour above the waist', 'The proportions work'] })
    expect(style(green, denim, boots)).toMatchObject({ points: 2 })
    expect(score([green, shirt, chino, boots], 'office')?.total).toBe(10)
  })
  it('does not count shoes or a hidden T-shirt as texture, nor a shell against cotton', () => {
    expect(style(tee, chino, { ...boots, surface: 'suede' }).points).toBe(0)
    expect(style(green, { ...tee, surface: 'denim' }, { ...chino, surface: 'knit' }, boots).reasons[0]).toContain('Little contrast')
    expect(style(tee, chino, boots, make('shell', 'jacket', 'black', 3, { surface: 'technical' })).points).toBe(0)
  })
  it('wants one accent, or three shades of one family', () => {
    const shade = (category: Category, color: Color) => make(color, category, color, 4, { surface: 'smooth', fit: 'regular' })
    expect(style(green, chino, boots, { ...olive, surface: 'smooth', fit: 'regular' }).reasons[1]).toBe('More than one accent colour')
    expect(style(shade('pullover', 'black'), shade('pants', 'olive'), boots).points).toBe(0)
    expect(style(shade('shirt', 'beige'), shade('pants', 'khaki'), shade('shoes', 'brown')).reasons[1]).toBe('Shades of brown and green')
  })
  it('stops at 9 when the proportions are off or unknown', () => {
    const loose = { ...green, fit: 'loose' as const }
    const top = (...list: Garment[]) => [score(list, 'office')?.total, style(...list).reasons[2]]
    expect(top(loose, { ...denim, fit: 'loose' }, boots)).toEqual([9, 'Loose on loose: green pullover and jeans'])
    expect(top(loose, denim, boots)).toEqual([10, 'The proportions work'])
    expect(top({ ...green, fit: 'slim' }, { ...shirt, fit: 'loose' }, denim, boots)).toEqual([9, 'Slim over loose: green pullover over white shirt'])
    expect(top({ ...green, fit: null }, denim, boots)).toEqual([9, 'Fit not filled in: green pullover'])
  })
  it('counts only once the outfit suits the weather', () => {
    expect(score([green, tee, denim, boots], null, 'warm')?.parts[4].points).toBe(2)
    expect(score([green, tee, olive, denim, boots], null, 'warm')?.parts[4]).toMatchObject({ points: 0, reasons: ['Counts once the outfit suits the weather'] })
  })
  it('says which surface is missing, and takes nothing off for it', () => {
    expect(style(blackTee, jeans, boots)).toMatchObject({ points: 0 })
    expect(style(blackTee, jeans, boots).reasons[0]).toBe('Surface not filled in: black tee, grey jeans')
  })
})

describe('occasion', () => {
  it('accepts jeans and a T-shirt at the office, not sweatpants', () => {
    expect(points([tee, jeans, sneakers], 'office')?.[2]).toBe(2)
    expect(score([tee, sweatpants, sneakers], 'office')).toMatchObject({ mistake: true })
  })
  it('finds a suit slightly too formal for the office', () => {
    expect(points([suit, shirt, oxfords], 'office')?.[2]).toBe(1)
    expect(score([suit, shirt, oxfords], 'office')?.mistake).toBe(false)
  })
  it('names what the outfit suits when none is chosen', () => {
    expect(reasons([tee, jeans, sneakers])).toContain('Suits: daily / casual, smart casual / office')
    expect(reasons([shirt, jeans, boots])).toContain('Suits: smart casual / office, daily / casual, elevated / evening')
  })
  it('wants one smart piece for the evening', () => {
    expect(points([tee, jeans, sneakers], 'evening')?.[2]).toBe(1)
    expect(points([tee, jeans, boots], 'evening')?.[2]).toBe(2)
  })
  it('calls running shoes too sporty for a casual day', () => {
    expect(reasons([tee, jeans, runners], 'casual')).toContain('Too sporty for a casual day: runners')
  })
})

describe('formal and active', () => {
  const blazer = make('blazer', 'jacket', 'grey', 4)
  const parka = make('parka', 'jacket', 'black', 3, { warmth: 'winter' })
  const sportTee = make('sport tee', 'tshirt', 'white', 1, { warmth: 'summer' })
  it('formal wants a suit, and a smart jacket comes closest', () => {
    expect(points([suit, shirt, oxfords], 'formal')?.[2]).toBe(2)
    expect(points([blazer, shirt, chino, boots], 'formal')?.[2]).toBe(1)
    expect(points([shirt, chino, boots], 'formal')?.[2]).toBe(0)
    expect(reasons([blazer, shirt, chino, boots], 'formal')).toContain('calls for a suit')
  })
  it('active takes sports clothes and sturdy ones, not smart ones', () => {
    expect(score([sportTee, sweatpants, runners], 'workout')).toMatchObject({ total: 8 })
    expect(score([tee, sweatpants, runners], 'workout')).toMatchObject({ total: 8 })
    expect(points([tee, parka, jeans, sneakers], 'workout')?.[2]).toBe(2)
    expect(reasons([shirt, sweatpants, runners], 'workout')).toContain('Too smart for an active day: white shirt')
  })
})

describe('season', () => {
  it('follows the calendar', () => {
    expect([0, 3, 6, 9, 11].map((m) => seasonOf(new Date(2026, m, 15)))).toEqual(['cold', 'mild', 'warm', 'mild', 'cold'])
  })
  it('allows a summer T-shirt in winter under a layer', () => {
    expect(points([tee, jeans, boots], null, 'cold')?.[3]).toBe(0)
    expect(points([tee, pullover, olive, chino, boots], null, 'cold')?.[3]).toBe(1)
  })
  it('minds winter pieces and extra layers when it is warm', () => {
    expect(points([tee, pullover, chino, boots], null, 'warm')?.[3]).toBe(0)
    expect(points([tee, chino, boots], null, 'warm')?.[3]).toBe(1)
    expect(reasons([tee, olive, chino, boots], null, 'warm')).toContain('needs no jacket')
  })
  it('wants a jacket in the cold, and something warm under a light one', () => {
    const parka = make('parka', 'jacket', 'black', 3, { warmth: 'winter' })
    expect(reasons([tee, pullover, chino, boots], null, 'cold')).toContain('calls for a jacket')
    expect(reasons([tee, olive, chino, boots], null, 'cold')).toContain('Needs a pullover under it in the cold: olive jacket')
    expect(points([tee, parka, chino, boots], null, 'cold')?.[3]).toBe(1)
    expect(points([tee, parka, chino, boots], null, 'mild')?.[3]).toBe(0)
  })
})

describe('suggestions', () => {
  it('swaps the sneakers for the Oxfords', () => {
    const all = [suit, shirt, sneakers, oxfords, boots]
    const swap = bestSwap(dress(suit, shirt, sneakers), all, 'evening', 'mild')
    expect(swap).toMatchObject({ slot: 'shoes', to: { id: 'oxfords' }, total: 8 })
    expect(swapText(swap!)).toBe('Swap sneakers for oxfords')
  })
  it('adds a layer in the cold and leaves one out in summer', () => {
    const all = [tee, pullover, olive, chino, boots]
    expect(swapText(bestSwap(dress(tee, pullover, chino, boots), all, 'office', 'cold')!)).toBe('Add olive jacket')
    expect(swapText(bestSwap(dress(tee, pullover, chino, boots), all, 'office', 'warm')!)).toBe('Leave out grey pullover')
  })
  it('has nothing to add when no other piece does better', () => {
    expect(bestSwap(dress(shirt, chino, boots), [shirt, chino, boots, jeans], 'office', 'mild')).toBeNull()
  })
  it('finds the piece that lifts a correct outfit, or names one to buy', () => {
    const swap = bestSwap(dress(shirt, chino, boots), [shirt, chino, boots, green], 'office', 'mild')
    expect(swap).toMatchObject({ to: { id: 'green pullover' }, total: 10 })
    expect(missingPiece(dress(shirt, chino, boots), [shirt, chino, boots], 'office', 'mild')).toEqual({ name: 'light blue jeans', total: 9 })
  })
  it('names a missing piece only when nothing owned helps', () => {
    const pieces = dress(suit, shirt, sneakers)
    expect(missingPiece(pieces, [suit, shirt, sneakers], 'evening', 'mild')).toEqual({ name: 'black Oxford shoes', total: 8 })
    expect(missingPiece(pieces, [suit, shirt, sneakers, oxfords], 'evening', 'mild')).toBeNull()
  })
  it('offers the next steps with the reason, one per slot', () => {
    const all = [shirt, chino, boots, green, denim, make('olive pullover', 'pullover', 'olive', 4, { surface: 'knit', fit: 'regular' })]
    const steps = upgrades(dress(shirt, chino, boots), all, 'office', 'mild')
    expect(steps.map((u) => [u.changes.map(swapText), u.total])).toEqual([[['Add green pullover'], 10], [['Swap navy chino for jeans'], 9]])
    expect(steps[0].why).toBe('Mixed textures: knit, smooth')
    expect(upgrades(dress(shirt, green, chino, boots), all, 'office', 'mild')).toEqual([])
  })
  it('combines two changes when one is not enough', () => {
    const black = make('black pullover', 'pullover', 'black', 4, { surface: 'knit', fit: 'regular' })
    const parka = make('parka', 'jacket', 'black', 3, { warmth: 'winter', surface: 'technical', fit: 'regular' })
    const [first, second] = upgrades(dress(tee, black, denim, boots), [tee, black, denim, boots, green, parka], 'casual', 'cold')
    expect(first.changes.map(swapText)).toEqual(['Swap black pullover for green pullover', 'Add parka'])
    expect(first).toMatchObject({ total: 10, why: 'Right for cold weather. Mixed textures: technical, knit, denim' })
    expect(second).toMatchObject({ total: 9 })
  })
  it('never advises a layer when it is warm, nor a second one when it is mild', () => {
    const all = [tee, green, olive, denim, boots, make('olive tee', 'tshirt', 'olive', 3, { surface: 'smooth', fit: 'regular' })]
    const layers = (pieces: Garment[], season: Season) =>
      upgrades(dress(...pieces), all, 'casual', season).flatMap((u) => u.changes).filter((c) => c.to && (c.slot === 'outer' || c.slot === 'mid'))
    expect(layers([tee, denim, boots], 'warm')).toEqual([])
    expect(upgrades(dress(tee, denim, boots), all, 'casual', 'warm')[0].changes.map(swapText)).toEqual(['Swap white tee for olive tee'])
    expect(layers([tee, pullover, denim, boots], 'mild').every((c) => c.slot === 'mid')).toBe(true)
  })
  it('names a suit when a formal outfit needs one', () => {
    const owned = [green, shirt, chino, boots]
    expect(missingPiece(dress(...owned), owned, 'formal', 'mild')?.name).toBe('a charcoal suit')
  })
  it('keeps staples apart from real garments', () => expect(STAPLES.every((g) => g.id.startsWith('staple '))).toBe(true))
})
