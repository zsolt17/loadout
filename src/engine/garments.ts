import type { Category, Garment } from './types'

// Both lists mirror the CHECK constraints in supabase/migrations (tested).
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

export const STATUSES = ['active', 'wash', 'retired', 'wishlist'] as const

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

// A name is optional, so fall back to the category.
export function garmentTitle(g: Pick<Garment, 'name' | 'category'>): string {
  return g.name?.trim() || CATEGORY_LABEL[g.category]
}
