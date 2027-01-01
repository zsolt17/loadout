import type { Category, Color, Fit, Formality, Garment, Pattern, Shade, Surface, Warmth } from './types'

// These lists mirror the CHECK constraints in supabase/migrations and the edge
// function's tags.ts (both tested).
export const CATEGORIES = [
  'tshirt',
  'shirt',
  'pullover',
  'hoodie',
  'jacket',
  'pants',
  'sweatpants',
  'suit',
  'shoes',
  'belt',
  'tie',
] as const

export const COLORS = [
  'black',
  'charcoal',
  'grey',
  'light_grey',
  'white',
  'cream',
  'navy',
  'blue',
  'light_blue',
  'olive',
  'green',
  'khaki',
  'beige',
  'brown',
  'burgundy',
  'red',
  'other',
] as const

// How dark a garment is, whatever its colour.
export const SHADES = ['dark', 'medium', 'light'] as const

export const PATTERNS = ['solid', 'stripe', 'check', 'print', 'other'] as const

export const FORMALITIES = [1, 2, 3, 4, 5] as const

export const WARMTHS = ['summer', 'mid', 'winter', 'all'] as const

// How the outside looks and feels, which is not the same as the fibre.
export const SURFACES = ['smooth', 'knit', 'denim', 'leather', 'suede', 'fleece', 'quilted', 'technical'] as const

export const FITS = ['slim', 'regular', 'loose'] as const

// Shoes, belts and ties have no cut that matters to an outfit.
export const hasFit = (category: Category | null) => category !== 'shoes' && category !== 'belt' && category !== 'tie'

export const CATEGORY_LABEL: Record<Category, string> = {
  tshirt: 'T-shirt',
  shirt: 'Shirt',
  pullover: 'Pullover',
  hoodie: 'Hoodie',
  jacket: 'Jacket',
  pants: 'Pants',
  sweatpants: 'Sweatpants',
  suit: 'Suit',
  shoes: 'Shoes',
  belt: 'Belt',
  tie: 'Tie',
}

export const CATEGORY_GROUP: Record<Category, string> = {
  tshirt: 'T-shirts',
  shirt: 'Shirts',
  pullover: 'Pullovers',
  hoodie: 'Hoodies',
  jacket: 'Jackets',
  pants: 'Pants',
  sweatpants: 'Sweatpants',
  suit: 'Suits',
  shoes: 'Shoes',
  belt: 'Belts',
  tie: 'Ties',
}

export const COLOR_LABEL: Record<Color, string> = {
  black: 'Black',
  charcoal: 'Charcoal',
  grey: 'Grey',
  light_grey: 'Light grey',
  white: 'White',
  cream: 'Cream',
  navy: 'Navy',
  blue: 'Blue',
  light_blue: 'Light blue',
  olive: 'Olive',
  green: 'Green',
  khaki: 'Khaki',
  beige: 'Beige',
  brown: 'Brown',
  burgundy: 'Burgundy',
  red: 'Red',
  other: 'Other',
}

export const SHADE_LABEL: Record<Shade, string> = { dark: 'Dark', medium: 'Medium', light: 'Light' }

export const PATTERN_LABEL: Record<Pattern, string> = {
  solid: 'Solid',
  stripe: 'Stripe',
  check: 'Check',
  print: 'Print',
  other: 'Other',
}

export const FORMALITY_LABEL: Record<Formality, string> = {
  1: '1 Sporty',
  2: '2 Relaxed',
  3: '3 Casual',
  4: '4 Smart',
  5: '5 Suit',
}

export const WARMTH_LABEL: Record<Warmth, string> = {
  summer: 'Summer',
  mid: 'In between',
  winter: 'Winter',
  all: 'All year',
}

export const SURFACE_LABEL: Record<Surface, string> = {
  smooth: 'Smooth',
  knit: 'Knit',
  denim: 'Denim',
  leather: 'Leather',
  suede: 'Suede',
  fleece: 'Fleece',
  quilted: 'Quilted',
  technical: 'Technical',
}

export const FIT_LABEL: Record<Fit, string> = { slim: 'Slim', regular: 'Regular', loose: 'Loose' }

// A name is optional, so fall back to the category.
export function garmentTitle(g: Pick<Garment, 'name' | 'category'>): string {
  return g.name?.trim() || CATEGORY_LABEL[g.category]
}
