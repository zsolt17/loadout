import { readFileSync } from 'node:fs'
import { CATEGORIES, STATUSES, garmentTitle } from './garments'

const sql = readFileSync('supabase/migrations/0001_init.sql', 'utf8')

function checkValues(column: string): string[] {
  const list = sql.match(new RegExp(`check \\(${column} in \\(([^)]*)\\)`))?.[1] ?? ''
  return [...list.matchAll(/'([^']+)'/g)].map((m) => m[1])
}

describe('garment lists match the database constraints', () => {
  it('categories', () => expect(checkValues('category')).toEqual([...CATEGORIES]))
  it('statuses', () => expect(checkValues('status')).toEqual([...STATUSES]))
})

describe('garmentTitle', () => {
  it('uses the name', () => expect(garmentTitle({ name: 'Field jacket', category: 'jacket' })).toBe('Field jacket'))
  it('falls back to the category when unnamed or blank', () => {
    expect(garmentTitle({ name: null, category: 'tshirt' })).toBe('T-shirt')
    expect(garmentTitle({ name: '  ', category: 'belt' })).toBe('Belt')
  })
})
