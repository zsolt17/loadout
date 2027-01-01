import { readFileSync } from 'node:fs'
import { LOOKS_SCHEMA, parseLooks } from '../../supabase/functions/garment-intake/stylist.ts'
import { NO_PIECES } from './outfits'
import { NO_STYLE, QUIZ_LENGTH, answerPair, idsOf, opinionOf, parseProfile, quizPair, remember, tasteFrom, tookQuiz } from './style'
import { addSearch, buildBrief, numbered, parseSearches, removeLook, removeSearch, replaceLooks, toLooks, wearableLooks } from './stylist'
import type { Search } from './stylist'
import { suggestOutfits } from './suggest'
import type { Category, Color, Formality, Garment } from './types'

const make = (name: string, category: Category, colorMain: Color, formality: Formality, more: Partial<Garment> = {}): Garment => ({
  id: name, name, category, colorMain, formality, subcategory: null, colorSecondary: null, pattern: 'solid',
  warmth: 'all', surface: null, shade: null, fit: null, material: null, brand: null, size: null, notes: null, pictureUrl: null, look: 'cutout', hasPretty: false, createdAt: '', updatedAt: '', ...more,
})
const wardrobe = [
  make('white tee', 'tshirt', 'white', 3), make('black tee', 'tshirt', 'black', 3), make('white shirt', 'shirt', 'white', 4),
  make('grey pullover', 'pullover', 'grey', 4), make('olive hoodie', 'hoodie', 'olive', 2), make('field jacket', 'jacket', 'olive', 3),
  make('blue jeans', 'pants', 'blue', 3), make('khaki chino', 'pants', 'khaki', 4), make('grey jeans', 'pants', 'grey', 3),
  make('black boots', 'shoes', 'black', 4), make('white sneakers', 'shoes', 'white', 3),
]
const suit = make('suit', 'suit', 'navy', 5)

describe('style profile', () => {
  it('reads back what was saved and drops what it does not know', () => {
    const profile = { ...NO_STYLE, styles: ['rugged' as const], fit: 'slim' as const, liked: [['a', 'b']] }
    expect(parseProfile(JSON.parse(JSON.stringify(profile)))).toEqual(profile)
    expect(parseProfile({ styles: ['goth', 'classic'], fit: 7, liked: 'x', disliked: [[1], ['a']] })).toEqual({
      ...NO_STYLE, styles: ['classic'], disliked: [['a']],
    })
    expect(parseProfile(null)).toEqual(NO_STYLE)
  })
  it('keeps only the last opinion on an outfit, whatever the order of pieces', () => {
    let p = remember(NO_STYLE, ['a', 'b'], 'liked')
    expect(opinionOf(p, ['b', 'a'])).toBe('liked')
    p = remember(p, ['b', 'a'], 'disliked')
    expect([p.liked, p.disliked]).toEqual([[], [['b', 'a']]])
    expect(opinionOf(remember(p, ['a', 'b'], null), ['a', 'b'])).toBeNull()
  })
  it('forgets the oldest when there are too many', () => {
    const p = [...Array(60).keys()].reduce((q, n) => remember(q, [`${n}`], 'liked'), NO_STYLE)
    expect([p.liked.length, p.liked[0]]).toEqual([40, ['20']])
  })
})

describe('taste', () => {
  const [tee, , shirt, pullover, hoodie, , jeans, chino, , boots, sneakers] = wardrobe
  it('has nothing to say without a profile', () => {
    expect(tasteFrom(null, wardrobe)).toBeNull()
    expect(tasteFrom(NO_STYLE, wardrobe)).toBeNull()
  })
  it('learns from choices, also for outfits not seen before', () => {
    const p = { ...NO_STYLE, liked: [['olive hoodie', 'white tee', 'blue jeans', 'white sneakers']], disliked: [['white shirt', 'khaki chino', 'black boots']] }
    const taste = tasteFrom(p, wardrobe)!
    expect(taste([hoodie, tee, jeans, boots])).toBeGreaterThan(taste([pullover, shirt, chino, boots]))
  })
  it('follows the chosen styles and how bold he is', () => {
    const classic = tasteFrom({ ...NO_STYLE, styles: ['classic'] }, wardrobe)!
    expect(classic([shirt, chino, boots])).toBeGreaterThan(classic([hoodie, tee, jeans, sneakers]))
    const red = make('red tee', 'tshirt', 'red', 3)
    const taste = (boldness: 'quiet' | 'bold') => tasteFrom({ ...NO_STYLE, boldness }, wardrobe)!([red, jeans, boots])
    expect(taste('bold')).toBeGreaterThan(taste('quiet'))
  })
  it('changes what is suggested first', () => {
    const jackets = [...wardrobe, make('navy jacket', 'jacket', 'navy', 3)]
    const week = (style: 'classic' | 'rugged', kind: RegExp) =>
      ['1', '2', '3', '4', '5', '6', '7'].flatMap((day) =>
        idsOf(suggestOutfits(jackets, 'casual', 'mild', day, 1, tasteFrom({ ...NO_STYLE, styles: [style] }, jackets))[0].pieces).filter((id) => kind.test(id))
      ).length
    expect(week('rugged', /olive|field|khaki/)).toBeGreaterThan(week('classic', /olive|field|khaki/))
    expect(week('classic', /shirt|pullover|chino|boots/)).toBeGreaterThan(week('rugged', /shirt|pullover|chino|boots/))
  })
})

it('never suggests an outfit he turned down', () => {
  const first = (disliked: string[][]) =>
    idsOf(suggestOutfits(wardrobe, 'casual', 'mild', 'd', 1, tasteFrom({ ...NO_STYLE, disliked }, wardrobe))[0].pieces)
  const plain = suggestOutfits(wardrobe, 'casual', 'mild', 'd', 200).map((s) => idsOf(s.pieces))
  expect(first(plain.slice(0, 3)).sort()).not.toEqual([...plain[0]].sort())
})

it('a quiz answer likes one and only passes over the other', () => {
  const [a, b] = [{ ...NO_PIECES, base: 'white tee' }, { ...NO_PIECES, base: 'black tee' }]
  expect(answerPair(NO_STYLE, [a, b], a)).toEqual({ ...NO_STYLE, liked: [['white tee']], passed: [['black tee']] })
  expect(answerPair(NO_STYLE, [a, b], null).disliked).toEqual([['white tee'], ['black tee']])
})

it('rating an outfit is not taking the quiz', () => {
  expect([null, remember(NO_STYLE, ['a'], 'liked'), { ...NO_STYLE, fit: 'slim' as const }].map(tookQuiz)).toEqual([false, false, true])
})

it('quiz pairs are two different outfits', () => {
  for (let round = 0; round < QUIZ_LENGTH; round++) {
    const pair = quizPair(wardrobe, round, 'cold', 's')
    expect(pair).not.toBeNull()
    const [a, b] = pair!.outfits.map(idsOf)
    expect(a.filter((id) => !b.includes(id)).length).toBeGreaterThan(0)
  }
  expect(quizPair([], 0, 'cold', 's')).toBeNull()
})

describe('stylist', () => {
  const list = numbered([...wardrobe, suit])
  const n = (name: string) => list.findIndex((g) => g.id === name) + 1
  const raw = (...names: string[]) => ({ name: 'x', why: 'y', tip: 'z', garments: names.map(n) })

  it('describes the wardrobe, the style and past outfits by number', () => {
    const profile = { ...NO_STYLE, styles: ['rugged' as const], notes: 'No ties', liked: [['white tee', 'blue jeans'], ['gone', 'white tee']] }
    const brief = buildBrief(list, { occasion: 'evening', season: 'cold', profile, seen: [['black tee', 'grey jeans']] })
    expect(brief).toContain('Occasion: Elevated / Evening (Nice dinners, drinks, higher-stakes meetings)\nWeather: cold. Every outfit must include a jacket.')
    expect(brief).toContain(`${n('field jacket')}. field jacket | jacket | olive | formality 3 of 5`)
    expect(brief).toContain('In his own words: No ties')
    expect(brief).toContain(`Outfits he liked\n- ${n('white tee')} + ${n('blue jeans')}\n\n`)
    expect(brief).toContain(`do not repeat\n- ${n('black tee')} + ${n('grey jeans')}`)
  })
  it('turns numbers into slots', () => {
    const [look] = toLooks([raw('white shirt', 'white tee', 'blue jeans', 'black boots')], list)
    expect(look.pieces).toEqual({ ...NO_PIECES, top: 'white shirt', base: 'white tee', bottom: 'blue jeans', shoes: 'black boots' })
  })
  it('drops outfits that cannot be worn, keeps the rest', () => {
    const good = raw('white tee', 'blue jeans', 'black boots')
    const bad = [raw('white tee', 'blue jeans'), raw('white tee', 'black tee', 'blue jeans', 'black boots'), { ...good, garments: [99, ...good.garments] }]
    expect(toLooks([...bad, good], list)).toHaveLength(1)
  })
  it('lists every outfit once', () => {
    const look = raw('white tee', 'blue jeans', 'black boots')
    const [first, ...rest] = toLooks([look, look], list)
    expect(rest).toEqual([])
    expect(toLooks([look], list, [first.pieces])).toEqual([])
  })
  describe('searches', () => {
    const [a, b] = toLooks([raw('white tee', 'blue jeans', 'black boots'), raw('black tee', 'blue jeans', 'black boots')], list)
    const search = (id: string, looks = [a]): Search => ({ id, occasion: 'evening', season: 'cold', at: 1, looks })
    it('survive storage, newest first, without what is broken', () => {
      const kept = addSearch(addSearch([], search('1')), search('2', [b, a]))
      expect(kept.map((s) => s.id)).toEqual(['2', '1'])
      expect(parseSearches(JSON.parse(JSON.stringify(kept)))).toEqual(kept)
      const broken = [null, 3, { ...search('x'), season: 'wet' }, { ...search('y'), looks: [] }, { ...search('z'), id: 7 }]
      expect(parseSearches([...broken, { ...search('ok'), looks: [null, { ...a, pieces: {} }, { ...a, why: 1 }, a] }])).toEqual([search('ok')])
      for (const bad of [null, [], {}, 'x', 4]) expect(parseSearches(bad)).toEqual([])
    })
    it('are made from the outfits of earlier versions, old occasions included', () => {
      expect(parseSearches({ 'evening cold': [a], 'wedding mild': [b], x: [a], 'casual warm': 3 })).toEqual([
        { id: 'evening cold', occasion: 'evening', season: 'cold', at: null, looks: [a] },
        { id: 'wedding mild', occasion: 'formal', season: 'mild', at: null, looks: [b] },
      ])
    })
    it('can be answered again in place, or removed in part or whole', () => {
      const all = [search('1', [a, b]), search('2')]
      expect(replaceLooks(all, '2', [b], 9)).toEqual([all[0], { ...search('2', [b]), at: 9 }])
      expect(removeLook(all, '1', a)).toEqual([search('1', [b]), all[1]])
      expect(removeLook(all, '2', a)).toEqual([all[0]])
      expect(removeSearch(all, '1')).toEqual([all[1]])
      expect(wearableLooks([a, b], list.filter((g) => g.id !== 'black tee'))).toEqual([a])
    })
    it('are not kept without end', () => {
      const all = [...Array(30).keys()].reduce((k, n) => addSearch(k, search(`${n}`)), [] as Search[])
      expect([all.length, all[0].id]).toEqual([20, '29'])
    })
  })
  it('a suit needs no pants', () => {
    expect(toLooks([raw('suit', 'white shirt', 'khaki chino', 'black boots')], list)[0].pieces).toMatchObject({ outer: 'suit', bottom: null })
  })
  it('checks the answer of the AI', () => {
    const look = { garments: [1, 2], name: 'a', why: 'b', tip: 'c' }
    expect(parseLooks(JSON.stringify({ outfits: [look] }))).toEqual([look])
    for (const bad of ['', '{}', '{"outfits":[]}', '{"outfits":[{"garments":["1"],"name":"a","why":"b","tip":"c"}]}', '{"outfits":[null]}']) {
      expect(parseLooks(bad)).toBeNull()
    }
    expect(LOOKS_SCHEMA.properties.outfits.items.required.sort()).toEqual(Object.keys(look).sort())
  })
  it('the database accepts the cost of a stylist request', () => {
    expect(readFileSync('supabase/migrations/0006_style.sql', 'utf8')).toContain("kind in ('cutout', 'tags', 'style')")
  })
})
