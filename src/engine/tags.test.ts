import { TAG_SCHEMA, parseTags } from '../../supabase/functions/garment-intake/tags.ts'

const good = {
  category: 'shoes',
  subcategory: 'chelsea boot',
  name: null,
  color_main: 'black',
  color_secondary: null,
  pattern: 'solid',
  formality: 4,
  warmth: 'all',
  surface: 'leather',
  fit: null,
  material: 'leather',
  brand: null,
  size: null,
}

it('accepts a complete answer', () => expect(parseTags(JSON.stringify(good))).toEqual(good))

it.each([
  ['an unknown colour', { ...good, color_main: 'pink' }],
  ['formality off the scale', { ...good, formality: 6 }],
  ['an unknown surface', { ...good, surface: 'velvet' }],
  ['an unknown fit', { ...good, fit: 'baggy' }],
  ['a missing field', { ...good, brand: undefined }],
])('rejects %s', (_, answer) => expect(parseTags(JSON.stringify(answer))).toBeNull())

it.each(['{"category":', 'null', '[]', ''])('rejects %j', (text) => expect(parseTags(text)).toBeNull())

it('requires every property, as structured outputs should', () => {
  expect(TAG_SCHEMA.required).toEqual(Object.keys(good).sort((a, b) => TAG_SCHEMA.required.indexOf(a) - TAG_SCHEMA.required.indexOf(b)))
})
