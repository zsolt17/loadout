// What Claude is asked, and the check on what it answers. The value lists mirror
// src/engine/garments.ts, which this function cannot import (tested there).
export const VALUES = {
  category: ['tshirt', 'shirt', 'pullover', 'hoodie', 'jacket', 'pants', 'sweatpants', 'suit', 'shoes', 'belt', 'tie'],
  color: [
    'black', 'charcoal', 'grey', 'light_grey', 'white', 'cream', 'navy', 'blue', 'light_blue',
    'olive', 'green', 'khaki', 'beige', 'brown', 'burgundy', 'red', 'other',
  ],
  pattern: ['solid', 'stripe', 'check', 'print', 'other'],
  formality: [1, 2, 3, 4, 5],
  warmth: ['summer', 'mid', 'winter', 'all'],
  surface: ['smooth', 'knit', 'denim', 'leather', 'suede', 'fleece', 'quilted', 'technical'],
  fit: ['slim', 'regular', 'loose'],
}

const pick = (values: string[], description: string) => ({ type: 'string', enum: values, description })
const optionalPick = (values: string[], description: string) => ({
  anyOf: [{ type: 'string', enum: values }, { type: 'null' }],
  description,
})
const optionalText = (description: string) => ({ type: ['string', 'null'], description })

const properties = {
  category: pick(VALUES.category, 'Kind of garment'),
  subcategory: optionalText('More specific kind, such as chino, oxford, chelsea boot or field jacket'),
  name: optionalText('Short plain name, two to four words, such as "Olive field jacket"'),
  color_main: pick(VALUES.color, 'Colour covering most of the garment'),
  color_secondary: optionalPick(VALUES.color, 'Clearly visible second colour of the garment, else null'),
  pattern: pick(VALUES.pattern, 'Surface pattern'),
  formality: {
    type: 'integer',
    enum: VALUES.formality,
    description:
      '1 sweatpants and sporty tees; 2 hoodie; 3 jeans, T-shirt, white sneakers; 4 chino or suit pants, shirt, pullover, Chelsea boots; 5 suit and tie',
  },
  warmth: pick(VALUES.warmth, 'Season it suits by its weight; all when it does not depend on season'),
  surface: optionalPick(
    VALUES.surface,
    'How the outside looks: smooth for jersey, sweatshirt fabric, shirting, chino and suiting; knit for visible stitches; technical for outdoor and sports shells; suede also for faux suede'
  ),
  fit: optionalPick(
    VALUES.fit,
    'Cut of the garment compared with its own length. Null for shoes, belts and ties, and when folding or the angle hides it'
  ),
  material: optionalText('Only when a label or the texture makes it clear'),
  brand: optionalText('Only when readable in the photo'),
  size: optionalText('Only when readable in the photo'),
}

export const TAG_SCHEMA = {
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
}

export const TAG_PROMPT = `Describe the main garment in this photo for a digital wardrobe.

Judge the garment only. Ignore the background, hangers, hands and other items.

Take particular care with dark colours. Navy, black and charcoal look alike in poor light: allow for the white balance of the photo, and look for a blue cast in the lit folds before you choose black.

Use null for a brand, size, material, surface or fit you cannot actually see. The owner checks every answer, so a null is better than a guess.`

export interface Tags {
  category: string
  subcategory: string | null
  name: string | null
  color_main: string
  color_secondary: string | null
  pattern: string
  formality: number
  warmth: string
  surface: string | null
  fit: string | null
  material: string | null
  brand: string | null
  size: string | null
}

// Returns null unless every field is present and allowed.
export function parseTags(json: string): Tags | null {
  let t: Record<string, unknown>
  try {
    t = JSON.parse(json)
  } catch {
    return null
  }
  if (typeof t !== 'object' || t === null) return null
  const optional = (values: string[], v: unknown) => v === null || values.includes(v as string)
  const text = (v: unknown) => v === null || typeof v === 'string'
  const ok =
    VALUES.category.includes(t.category as string) &&
    VALUES.color.includes(t.color_main as string) &&
    optional(VALUES.color, t.color_secondary) &&
    VALUES.pattern.includes(t.pattern as string) &&
    VALUES.formality.includes(t.formality as number) &&
    VALUES.warmth.includes(t.warmth as string) &&
    optional(VALUES.surface, t.surface) &&
    optional(VALUES.fit, t.fit) &&
    [t.subcategory, t.name, t.material, t.brand, t.size].every(text)
  return ok ? (t as unknown as Tags) : null
}
