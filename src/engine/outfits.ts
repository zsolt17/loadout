import type { Category, Garment } from './types'

export const SLOTS = ['outer', 'mid', 'top', 'base', 'bottom', 'shoes', 'belt', 'tie'] as const
export type Slot = (typeof SLOTS)[number]

// Mirrors the CHECK constraint in 0005_more_occasions.sql (tested).
export const OCCASIONS = [
  'casual',
  'office',
  'meeting',
  'date',
  'evening',
  'formal',
  'wedding',
  'workout',
  'travel',
  'festival',
  'beach',
  'outdoor',
] as const
export type Occasion = (typeof OCCASIONS)[number]

// Garment id per slot, null when the slot is empty.
export type Pieces = Record<Slot, string | null>

export interface Outfit {
  id: string
  name: string | null
  occasion: Occasion | null
  pieces: Pieces
}

export const SLOT_LABEL: Record<Slot, string> = {
  outer: 'Jacket or suit',
  mid: 'Pullover or hoodie',
  top: 'Shirt',
  base: 'T-shirt',
  bottom: 'Pants',
  shoes: 'Shoes',
  belt: 'Belt',
  tie: 'Tie',
}

// What an outfit cannot do without, named by what would fill it.
export type Need = 'top' | 'bottom' | 'shoes'
export const NEED_LABEL: Record<Need, string> = { top: 'a top', bottom: 'pants', shoes: 'shoes' }

export const OCCASION_LABEL: Record<Occasion, string> = {
  casual: 'Casual outing',
  office: 'Office',
  meeting: 'Business meeting',
  date: 'Date night',
  evening: 'Evening out',
  formal: 'Formal occasion',
  wedding: 'Wedding',
  workout: 'Workout',
  travel: 'Travel',
  festival: 'Festival',
  beach: 'Beach day',
  outdoor: 'Winter outdoor',
}

export const SLOT_CATEGORIES: Record<Slot, readonly Category[]> = {
  outer: ['jacket', 'suit'],
  mid: ['pullover', 'hoodie'],
  top: ['shirt'],
  base: ['tshirt'],
  bottom: ['pants', 'sweatpants'],
  shoes: ['shoes'],
  belt: ['belt'],
  tie: ['tie'],
}

export const NO_PIECES: Pieces = { outer: null, mid: null, top: null, base: null, bottom: null, shoes: null, belt: null, tie: null }

// The same for two outfits of the same pieces.
export const outfitKey = (pieces: Pieces) => SLOTS.map((slot) => pieces[slot] ?? '').join('|')

export type Wearing = Partial<Record<Slot, Garment>>

// The garments behind the ids. Ones that no longer exist leave their slot empty.
export function wearing(pieces: Pieces, garments: Garment[]): Wearing {
  const entries = SLOTS.map((slot) => [slot, garments.find((g) => g.id === pieces[slot])] as const)
  return Object.fromEntries(entries.filter(([, g]) => g !== undefined))
}

// A suit brings its own pants.
export const wearsSuit = (worn: Wearing) => worn.outer?.category === 'suit'

// What can go in a slot.
export const choicesFor = (slot: Slot, garments: readonly Garment[]): Garment[] =>
  garments.filter((g) => SLOT_CATEGORIES[slot].includes(g.category))

export function putOn(pieces: Pieces, slot: Slot, garment: Garment | null): Pieces {
  const next = { ...pieces, [slot]: garment?.id ?? null }
  return garment?.category === 'suit' ? { ...next, bottom: null } : next
}

// The neighbour to swipe to. Runs in a circle; from an empty slot it starts at an end.
export function neighbour(choices: Garment[], current: string | null, step: 1 | -1): Garment | null {
  if (choices.length === 0) return null
  const at = choices.findIndex((g) => g.id === current)
  if (at < 0) return choices[step === 1 ? 0 : choices.length - 1]
  return choices[(at + step + choices.length) % choices.length]
}

export function outfitTitle(outfit: Pick<Outfit, 'name' | 'occasion'>): string {
  return outfit.name?.trim() || (outfit.occasion ? OCCASION_LABEL[outfit.occasion] : 'Outfit')
}
