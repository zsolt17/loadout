import { CATEGORIES, COLORS } from './garments'
import type { Category, Color, Formality, Garment, Status } from './types'

// "owned" is what hangs in the wardrobe or lies in the wash.
export type Shelf = 'owned' | 'wash' | 'wishlist' | 'retired'

export interface Filters {
  shelf: Shelf
  color: Color | null
  formality: Formality | null
}

export const NO_FILTERS: Filters = { shelf: 'owned', color: null, formality: null }

const ON_SHELF: Record<Shelf, readonly Status[]> = {
  owned: ['active', 'wash'],
  wash: ['wash'],
  wishlist: ['wishlist'],
  retired: ['retired'],
}

export const onShelf = (garments: Garment[], shelf: Shelf) =>
  garments.filter((g) => ON_SHELF[shelf].includes(g.status))

export function filterGarments(garments: Garment[], { shelf, color, formality }: Filters): Garment[] {
  return onShelf(garments, shelf).filter(
    (g) =>
      (color === null || g.colorMain === color || g.colorSecondary === color) &&
      (formality === null || g.formality === formality)
  )
}

// Categories in their fixed order, without the empty ones.
export function groupByCategory(garments: Garment[]): { category: Category; garments: Garment[] }[] {
  return CATEGORIES.map((category) => ({ category, garments: garments.filter((g) => g.category === category) })).filter(
    (group) => group.garments.length > 0
  )
}

// Only colours worth offering as a filter, in their fixed order.
export const colorsIn = (garments: Garment[]): Color[] =>
  COLORS.filter((c) => garments.some((g) => g.colorMain === c || g.colorSecondary === c))
