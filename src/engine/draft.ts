import type { GarmentDetails, GarmentDraft, NewGarment } from './types'

export const EMPTY_DRAFT: GarmentDraft = {
  name: '',
  category: null,
  subcategory: '',
  colorMain: null,
  colorSecondary: null,
  pattern: null,
  formality: null,
  warmth: null,
  material: '',
  brand: '',
  size: '',
  notes: '',
  status: 'active',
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
    pattern,
    formality,
    warmth,
    colorSecondary: draft.colorSecondary,
    status: draft.status,
    name: textOrNull(draft.name),
    subcategory: textOrNull(draft.subcategory),
    material: textOrNull(draft.material),
    brand: textOrNull(draft.brand),
    size: textOrNull(draft.size),
    notes: textOrNull(draft.notes),
  }
}
