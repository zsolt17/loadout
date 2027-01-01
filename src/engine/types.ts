import type { CATEGORIES, COLORS, FITS, FORMALITIES, PATTERNS, SHADES, SURFACES, WARMTHS } from './garments'

export type Category = (typeof CATEGORIES)[number]
export type Color = (typeof COLORS)[number]
export type Shade = (typeof SHADES)[number]
export type Pattern = (typeof PATTERNS)[number]
export type Formality = (typeof FORMALITIES)[number]
export type Warmth = (typeof WARMTHS)[number]
export type Surface = (typeof SURFACES)[number]
export type Fit = (typeof FITS)[number]

// Which picture of a garment is shown. "cutout" is the original look.
export type Look = 'cutout' | 'pretty'

// What describes a garment, apart from its pictures. Shared by saved garments
// and by what the AI returns.
export interface GarmentDetails {
  name: string | null
  category: Category
  subcategory: string | null
  colorMain: Color
  colorSecondary: Color | null
  pattern: Pattern
  formality: Formality
  warmth: Warmth
  surface: Surface | null // null: not known yet
  fit: Fit | null // null: not known yet, or the category has none
  material: string | null
  brand: string | null
  size: string | null
}

export interface NewGarment extends GarmentDetails {
  shade: Shade | null // measured from the cut-out, not by the AI. null: not known yet
  notes: string | null
}

export interface Garment extends NewGarment {
  id: string
  // Short-lived signed link to the picture to show: the accepted prettified one or the
  // cut-out, as `look` says, or the photo when there is no cut-out.
  pictureUrl: string | null
  look: Look
  hasPretty: boolean
  createdAt: string
  updatedAt: string
}

// The Add form: required choices start empty, text fields are plain strings.
export interface GarmentDraft {
  name: string
  category: Category | null
  subcategory: string
  colorMain: Color | null
  shade: Shade | null
  colorSecondary: Color | null
  pattern: Pattern | null
  formality: Formality | null
  warmth: Warmth | null
  surface: Surface | null
  fit: Fit | null
  material: string
  brand: string
  size: string
  notes: string
}
