import { toLab } from './prettify'
import type { Color, Garment, Shade } from './types'

// Where the name of the colour already says it. A photo taken in poor light must not
// turn a white shirt medium.
const BY_NAME: Partial<Record<Color, Shade>> = {
  black: 'dark',
  charcoal: 'dark',
  navy: 'dark',
  light_grey: 'light',
  white: 'light',
  cream: 'light',
  light_blue: 'light',
  beige: 'light',
}

// Limits on the CIE lightness scale, 0 to 100, set with 29 cut-outs from the real wardrobe.
// His photos come out darker than the garments: white measures about 72.
const MEDIUM_FROM = 23
const LIGHT_FROM = 50

// The middle lightness of the solid pixels, so a label or a shadow does not count.
export function lightnessOf(rgba: Uint8ClampedArray): number | null {
  const all: number[] = []
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] >= 230) all.push(toLab([rgba[i], rgba[i + 1], rgba[i + 2]])[0])
  }
  return all.length > 0 ? all.sort((a, b) => a - b)[Math.floor(all.length / 2)] : null
}

// A first answer for a new garment. null without a cut-out to measure.
export function proposeShade(color: Color | null, lightness: number | null): Shade | null {
  const named = color && BY_NAME[color]
  if (named) return named
  if (lightness === null) return null
  return lightness < MEDIUM_FROM ? 'dark' : lightness < LIGHT_FROM ? 'medium' : 'light'
}

// What the score goes by: his own choice first.
export const shadeOf = (g: Garment): Shade | null => g.shade ?? BY_NAME[g.colorMain] ?? null
