import { CATEGORIES, COLORS, garmentTitle } from './garments'
import type { Category, Color, Formality, Garment } from './types'

export interface Filters {
  category: Category | null
  color: Color | null
  formality: Formality | null
}

export const NO_FILTERS: Filters = { category: null, color: null, formality: null }

// The matching garments by title, A to Z.
export function filterGarments(garments: Garment[], { category, color, formality }: Filters): Garment[] {
  return garments
    .filter(
      (g) =>
        (category === null || g.category === category) &&
        (color === null || g.colorMain === color || g.colorSecondary === color) &&
        (formality === null || g.formality === formality)
    )
    .sort((a, b) => garmentTitle(a).localeCompare(garmentTitle(b), 'en', { sensitivity: 'base', numeric: true }))
}

// Only types and colours worth offering as a filter, in their fixed order.
export const categoriesIn = (garments: Garment[]): Category[] => CATEGORIES.filter((c) => garments.some((g) => g.category === c))

export const colorsIn = (garments: Garment[]): Color[] =>
  COLORS.filter((c) => garments.some((g) => g.colorMain === c || g.colorSecondary === c))
