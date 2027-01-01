import { describe, expect, it } from 'vitest'
import { lightnessOf, proposeShade } from './shade'

const pixels = (...list: number[][]) => new Uint8ClampedArray(list.flat())

describe('shade', () => {
  it('measures the middle of the solid pixels', () => {
    const grey = [119, 119, 119, 255]
    expect(lightnessOf(pixels(grey, grey, [0, 0, 0, 255], [255, 255, 255, 100]))).toBeCloseTo(50, 0)
    expect(lightnessOf(pixels([255, 255, 255, 0]))).toBeNull()
  })
  it('believes the name of the colour before the photo', () => {
    expect(proposeShade('white', 30)).toBe('light')
    expect(proposeShade('black', null)).toBe('dark')
  })
  it('measures colours that come in every shade', () => {
    expect([13, 30, 61].map((l) => proposeShade('brown', l))).toEqual(['dark', 'medium', 'light'])
    expect(proposeShade('brown', null)).toBeNull()
    expect(proposeShade(null, 30)).toBe('medium')
  })
})
