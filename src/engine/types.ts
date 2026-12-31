import type { CATEGORIES, COLORS, FORMALITIES, PATTERNS, STATUSES, WARMTHS } from './garments'

export type Category = (typeof CATEGORIES)[number]
export type Status = (typeof STATUSES)[number]
export type Color = (typeof COLORS)[number]
export type Pattern = (typeof PATTERNS)[number]
export type Formality = (typeof FORMALITIES)[number]
export type Warmth = (typeof WARMTHS)[number]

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
  material: string | null
  brand: string | null
  size: string | null
}

export interface NewGarment extends GarmentDetails {
  status: Status
  notes: string | null
}

export interface Garment extends NewGarment {
  id: string
  // Short-lived signed link to the cut-out, or to the photo when there is none.
  pictureUrl: string | null
  createdAt: string
  updatedAt: string
}

// The Add form: required choices start empty, text fields are plain strings.
export interface GarmentDraft {
  name: string
  category: Category | null
  subcategory: string
  colorMain: Color | null
  colorSecondary: Color | null
  pattern: Pattern | null
  formality: Formality | null
  warmth: Warmth | null
  material: string
  brand: string
  size: string
  notes: string
  status: Status
}
