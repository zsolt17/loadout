import { draftFromGarment, editedGarment } from './draft'
import type { Garment } from './types'
import { NO_FILTERS, categoriesIn, colorsIn, filterGarments } from './wardrobe'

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
  surface: null, shade: null,
  fit: null,
  material: null,
  brand: null,
  size: null,
  notes: null,
  pictureUrl: null,
  look: 'cutout',
  hasPretty: false,
  createdAt: '',
  updatedAt: '',
  ...over,
})

const all = [
  garment('white sneakers', { category: 'shoes', colorMain: 'white' }),
  garment('Olive cargo', { category: 'pants', colorMain: 'olive' }),
  garment('black tee', { formality: 1 }),
  garment('Navy tee', { colorMain: 'navy', colorSecondary: 'white' }),
].map((g) => ({ ...g, name: g.id }))
const ids = (list: Garment[]) => list.map((g) => g.id)

describe('filterGarments', () => {
  it('sorts by title, whatever the capitals, and uses the type when unnamed', () => {
    const unnamed = garment('x', { category: 'shirt' })
    expect(ids(filterGarments([...all, unnamed], NO_FILTERS))).toEqual(['black tee', 'Navy tee', 'Olive cargo', 'x', 'white sneakers'])
  })
  it('leaves the original list as it was', () => {
    const before = ids(all)
    filterGarments(all, NO_FILTERS)
    expect(ids(all)).toEqual(before)
  })
  it('filters by type, either colour and formality, combined', () => {
    expect(ids(filterGarments(all, { ...NO_FILTERS, category: 'tshirt' }))).toEqual(['black tee', 'Navy tee'])
    expect(ids(filterGarments(all, { ...NO_FILTERS, color: 'white' }))).toEqual(['Navy tee', 'white sneakers'])
    expect(ids(filterGarments(all, { category: 'tshirt', color: 'white', formality: 1 }))).toEqual([])
  })
})

it('offers only types and colours that occur', () => {
  expect(categoriesIn(all)).toEqual(['tshirt', 'pants', 'shoes'])
  expect(colorsIn(all)).toEqual(['black', 'white', 'navy', 'olive'])
})

describe('editedGarment', () => {
  const saved = garment('g', { name: 'Tee', size: 'M' })
  it('is null when nothing really changed', () => {
    expect(editedGarment(draftFromGarment(saved), saved)).toBeNull()
    expect(editedGarment({ ...draftFromGarment(saved), size: ' M ' }, saved)).toBeNull()
  })
  it('returns the change', () => {
    const edited = editedGarment({ ...draftFromGarment(saved), size: '', colorMain: 'navy' }, saved)
    expect(edited).toMatchObject({ name: 'Tee', size: null, colorMain: 'navy' })
  })
})
