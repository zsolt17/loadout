import { EMPTY_DRAFT, applyDetails, keepOnlyTouched, missingFields, toNewGarment } from './draft'
import type { GarmentDetails } from './types'

const details: GarmentDetails = {
  name: 'Navy chino',
  category: 'pants',
  subcategory: 'chino',
  colorMain: 'navy',
  colorSecondary: null,
  pattern: 'solid',
  formality: 4,
  warmth: 'mid',
  surface: null,
  fit: null,
  material: null,
  brand: null,
  size: null,
}

it('fills an untouched form from the AI and leaves its own fields alone', () => {
  const draft = applyDetails({ ...EMPTY_DRAFT, notes: 'mine' }, details, new Set())
  expect(draft).toMatchObject({ name: 'Navy chino', colorMain: 'navy', material: '', notes: 'mine' })
  expect(missingFields(draft)).toEqual([])
})

it('never overwrites what the user changed, a cleared field included', () => {
  const draft = applyDetails({ ...EMPTY_DRAFT, colorMain: 'black', name: '' }, details, new Set(['colorMain', 'name'] as const))
  expect(draft).toMatchObject({ colorMain: 'black', name: '', category: 'pants' })
})

it('a retake drops the old AI answer but keeps the user\'s own', () => {
  const touched = new Set(['size'] as const)
  const draft = applyDetails({ ...EMPTY_DRAFT, size: 'L' }, details, touched)
  expect(keepOnlyTouched(draft, touched)).toEqual({ ...EMPTY_DRAFT, size: 'L' })
})

it('names what is missing and refuses to save until it is chosen', () => {
  expect(missingFields(EMPTY_DRAFT)).toEqual(['category', 'main colour', 'pattern', 'formality', 'season'])
  expect(toNewGarment(EMPTY_DRAFT)).toBeNull()
})

it('saves a fit only for what has one', () => {
  const draft = { ...applyDetails(EMPTY_DRAFT, details, new Set()), fit: 'slim' as const, surface: 'denim' as const }
  expect(toNewGarment(draft)).toMatchObject({ fit: 'slim', surface: 'denim' })
  expect(toNewGarment({ ...draft, category: 'shoes' })).toMatchObject({ fit: null, surface: 'denim' })
})

it('saves blank text as null', () => {
  const draft = { ...applyDetails(EMPTY_DRAFT, details, new Set()), brand: '  ', size: ' M ' }
  expect(toNewGarment(draft)).toMatchObject({ brand: null, size: 'M', formality: 4 })
})
