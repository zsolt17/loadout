import { hasFit } from './garments'
import type { Garment, GarmentDetails, GarmentDraft, NewGarment } from './types'

export const EMPTY_DRAFT: GarmentDraft = {
  name: '',
  category: null,
  subcategory: '',
  colorMain: null,
  shade: null,
  colorSecondary: null,
  pattern: null,
  formality: null,
  warmth: null,
  surface: null,
  fit: null,
  material: '',
  brand: '',
  size: '',
  notes: '',
}

type Touched = ReadonlySet<keyof GarmentDraft>

const pickTouched = (draft: GarmentDraft, touched: Touched): Partial<GarmentDraft> =>
  Object.fromEntries([...touched].map((key) => [key, draft[key]]))

// For a retake: drops what the AI said about the previous photo.
export function keepOnlyTouched(draft: GarmentDraft, touched: Touched): GarmentDraft {
  return { ...EMPTY_DRAFT, ...pickTouched(draft, touched) }
}

// Fills the form from the AI's answer, except for fields the user already changed.
export function applyDetails(draft: GarmentDraft, details: GarmentDetails, touched: Touched): GarmentDraft {
  return {
    ...draft,
    ...details,
    name: details.name ?? '',
    subcategory: details.subcategory ?? '',
    material: details.material ?? '',
    brand: details.brand ?? '',
    size: details.size ?? '',
    ...pickTouched(draft, touched),
  }
}

const REQUIRED = [
  ['category', 'category'],
  ['colorMain', 'main colour'],
  ['pattern', 'pattern'],
  ['formality', 'formality'],
  ['warmth', 'season'],
] as const

export function missingFields(draft: GarmentDraft): string[] {
  return REQUIRED.filter(([key]) => draft[key] === null).map(([, label]) => label)
}

const textOrNull = (s: string) => s.trim() || null

// The draft as a garment ready to save, or null while a required choice is open.
export function toNewGarment(draft: GarmentDraft): NewGarment | null {
  const { category, colorMain, pattern, formality, warmth } = draft
  if (!category || !colorMain || !pattern || !formality || !warmth) return null
  return {
    category,
    colorMain,
    shade: draft.shade,
    pattern,
    formality,
    warmth,
    surface: draft.surface,
    fit: hasFit(category) ? draft.fit : null,
    colorSecondary: draft.colorSecondary,
    name: textOrNull(draft.name),
    subcategory: textOrNull(draft.subcategory),
    material: textOrNull(draft.material),
    brand: textOrNull(draft.brand),
    size: textOrNull(draft.size),
    notes: textOrNull(draft.notes),
  }
}

export function draftFromGarment(g: Garment): GarmentDraft {
  return {
    category: g.category,
    colorMain: g.colorMain,
    shade: g.shade,
    colorSecondary: g.colorSecondary,
    pattern: g.pattern,
    formality: g.formality,
    warmth: g.warmth,
    surface: g.surface,
    fit: g.fit,
    name: g.name ?? '',
    subcategory: g.subcategory ?? '',
    material: g.material ?? '',
    brand: g.brand ?? '',
    size: g.size ?? '',
    notes: g.notes ?? '',
  }
}

// The garment as edited, or null when nothing changed.
export function editedGarment(draft: GarmentDraft, saved: Garment): NewGarment | null {
  const edited = toNewGarment(draft)
  const before = toNewGarment(draftFromGarment(saved))
  return JSON.stringify(edited) === JSON.stringify(before) ? null : edited
}
