import { readFileSync } from 'node:fs'
import { VALUES } from '../../supabase/functions/garment-intake/tags.ts'
import { CATEGORIES, COLORS, FITS, FORMALITIES, PATTERNS, SHADES, SURFACES, WARMTHS, garmentTitle } from './garments'

const sql = ['0001_init', '0002_add_garments', '0008_surface_fit', '0009_shade'].map((f) => readFileSync(`supabase/migrations/${f}.sql`, 'utf8')).join('\n')

function checkValues(column: string): string[] {
  const list = sql.match(new RegExp(`check \\(${column} in \\(([^)]*)\\)`))?.[1] ?? ''
  return [...list.matchAll(/'([^']+)'/g)].map((m) => m[1])
}

describe('value lists match the database constraints', () => {
  it.each([
    ['category', CATEGORIES],
    ['color_main', COLORS],
    ['color_secondary', COLORS],
    ['pattern', PATTERNS],
    ['warmth', WARMTHS],
    ['surface', SURFACES],
    ['shade', SHADES],
    ['fit', FITS],
  ])('%s', (column, values) => expect(checkValues(column)).toEqual([...values]))
})

it('value lists match the edge function', () => {
  expect(VALUES).toEqual({
    category: [...CATEGORIES],
    color: [...COLORS],
    pattern: [...PATTERNS],
    formality: [...FORMALITIES],
    warmth: [...WARMTHS],
    surface: [...SURFACES],
    fit: [...FITS],
  })
})

describe('garmentTitle', () => {
  it('uses the name', () => expect(garmentTitle({ name: 'Field jacket', category: 'jacket' })).toBe('Field jacket'))
  it('falls back to the category when unnamed or blank', () => {
    expect(garmentTitle({ name: null, category: 'tshirt' })).toBe('T-shirt')
    expect(garmentTitle({ name: '  ', category: 'belt' })).toBe('Belt')
  })
})
