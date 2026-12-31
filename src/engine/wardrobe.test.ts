import { draftFromGarment, editedGarment } from './draft'
import type { Garment } from './types'
import { NO_FILTERS, colorsIn, filterGarments, groupByCategory } from './wardrobe'

const garment = (id: string, over: Partial<Garment> = {}): Garment => ({
  id,
  name: null,
  category: 'tshirt',
  subcategory: null,
  colorMain: 'black',
  colorSecondary: null,
  pattern: 'solid',
  formality: 3,
  warmth: 'all',
  material: null,
  brand: null,
  size: null,
  status: 'active',
  notes: null,
  pictureUrl: null,
  createdAt: '',
  updatedAt: '',
  ...over,
})

const all = [
  garment('shoes', { category: 'shoes', colorMain: 'white', formality: 3 }),
  garment('tee'),
  garment('washed', { status: 'wash', colorMain: 'navy', colorSecondary: 'white' }),
  garment('cargo', { category: 'pants', status: 'wishlist', colorMain: 'olive' }),
  garment('old', { status: 'retired', formality: 1 }),
]
const ids = (list: Garment[]) => list.map((g) => g.id)

describe('filterGarments', () => {
  it('shows what is owned by default, the wash included', () => {
    expect(ids(filterGarments(all, NO_FILTERS))).toEqual(['shoes', 'tee', 'washed'])
  })
  it.each([
    ['wash', ['washed']],
    ['wishlist', ['cargo']],
    ['retired', ['old']],
  ] as const)('shelf %s', (shelf, expected) => expect(ids(filterGarments(all, { ...NO_FILTERS, shelf }))).toEqual(expected))
  it('matches either colour, and combines filters', () => {
    expect(ids(filterGarments(all, { ...NO_FILTERS, color: 'white' }))).toEqual(['shoes', 'washed'])
    expect(ids(filterGarments(all, { ...NO_FILTERS, color: 'white', formality: 5 }))).toEqual([])
  })
})

it('groups in the fixed category order and leaves out empty groups', () => {
  expect(groupByCategory(all).map((g) => [g.category, ids(g.garments)])).toEqual([
    ['tshirt', ['tee', 'washed', 'old']],
    ['pants', ['cargo']],
    ['shoes', ['shoes']],
  ])
})

it('offers only colours that occur', () => expect(colorsIn(all)).toEqual(['black', 'white', 'navy', 'olive']))

describe('editedGarment', () => {
  const saved = garment('g', { name: 'Tee', size: 'M', status: 'wash' })
  it('is null when nothing really changed', () => {
    expect(editedGarment(draftFromGarment(saved), saved)).toBeNull()
    expect(editedGarment({ ...draftFromGarment(saved), size: ' M ' }, saved)).toBeNull()
  })
  it('returns the change and keeps the current status', () => {
    const edited = editedGarment({ ...draftFromGarment(saved), size: '', colorMain: 'navy', status: 'active' }, saved)
    expect(edited).toMatchObject({ name: 'Tee', size: null, colorMain: 'navy', status: 'wash' })
  })
})
