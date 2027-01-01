import { describe, expect, it } from 'vitest'
import { prettifyPrompt } from '../../supabase/functions/garment-prettify/prompt.ts'
import { CATEGORIES } from './garments'

const prompt = (category: string, subcategory: string | null = null, colorMain = 'black') =>
  prettifyPrompt({ category, subcategory, colorMain })

describe('prettifyPrompt', () => {
  it('names the garment from its tags', () => {
    expect(prompt('jacket', 'bomber jacket', 'light_blue')).toMatch(/this exact light blue bomber jacket, front view, flat lay/)
  })

  it('leaves out what is not known', () => {
    expect(prompt('tshirt', null, 'charcoal')).toContain('this exact charcoal T-shirt,')
    expect(prompt('tshirt', '  ', 'other')).toContain('this exact T-shirt,')
  })

  it.each([...CATEGORIES])('has complete wording for %s', (category) => {
    const text = prompt(category)
    expect(text).not.toMatch(/undefined|null|  /)
    expect(text).toContain('Keep the garment itself identical')
  })

  // Listing these for every garment made the model put quilting and a patch on plain boots.
  it.each([...CATEGORIES])('does not suggest details to add to %s', (category) => {
    expect(prompt(category)).not.toMatch(/quilt|label|logo|patch/i)
  })

  it('asks for both shoes', () => {
    expect(prompt('shoes', 'combat boot')).toContain('this exact pair of black combat boots,')
    expect(prompt('shoes')).toContain('this exact pair of black shoes,')
  })

  it('does not contradict itself for pairs and sets', () => {
    for (const category of ['shoes', 'suit']) expect(prompt(category)).not.toContain('One item only')
    for (const category of ['shoes', 'belt']) expect(prompt(category)).not.toMatch(/steamed|wrinkles/)
  })
})
