import { CATEGORIES, COLOR_LABEL, WARMTH_LABEL, garmentTitle } from './garments'
import { OCCASION_RULES } from './occasions'
import { NO_PIECES, SLOTS, SLOT_CATEGORIES, outfitKey, wearing, wearsSuit } from './outfits'
import type { Occasion, Pieces } from './outfits'
import { missingSlots } from './score'
import type { Season } from './score'
import { BOLDNESS_LABEL, FIT_LABEL, STYLE_LABEL } from './style'
import type { StyleProfile } from './style'
import type { Garment } from './types'

// An outfit from the stylist, with its reasoning.
export interface Look {
  name: string
  why: string
  tip: string
  pieces: Pieces
}

// What the edge function returns: garments by their number on the picture sheet.
export interface RawLook {
  name: string
  why: string
  tip: string
  garments: number[]
}

// The order gives every garment its number, starting at 1.
export const numbered = (garments: Garment[]): Garment[] =>
  [...garments].sort(
    (a, b) => CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category) || garmentTitle(a).localeCompare(garmentTitle(b)) || a.id.localeCompare(b.id)
  )

export interface Request {
  occasion: Occasion
  season: Season
  profile: StyleProfile | null
  seen: string[][] // outfits already suggested, not to be repeated
}

const MAX_EXAMPLES = 12

// Everything the stylist needs to know, as text. `list` must be in numbered order.
export function buildBrief(list: Garment[], { occasion, season, profile, seen }: Request): string {
  const number = new Map(list.map((g, i) => [g.id, i + 1]))
  // Outfits with a garment that is gone say little, so they are left out.
  const outfits = (all: string[][]) =>
    all
      .filter((ids) => ids.length > 0 && ids.every((id) => number.has(id)))
      .slice(-MAX_EXAMPLES)
      .map((ids) => ids.map((id) => number.get(id)).join(' + '))
  const lines = (title: string, items: string[]) => (items.length > 0 ? [`${title}\n${items.map((i) => `- ${i}`).join('\n')}`] : [])
  const describe = (g: Garment, i: number) =>
    [
      `${i + 1}. ${garmentTitle(g)}`,
      [g.category, g.subcategory].filter(Boolean).join(', '),
      [g.colorMain, g.colorSecondary].flatMap((c) => (c ? COLOR_LABEL[c].toLowerCase() : [])).join(' and ') + (g.pattern === 'solid' ? '' : `, ${g.pattern}`),
      `formality ${g.formality} of 5`,
      WARMTH_LABEL[g.warmth].toLowerCase(),
      g.material,
    ]
      .filter(Boolean)
      .join(' | ')
  const style = profile && [
    ...(profile.styles.length > 0 ? [`Styles he likes: ${profile.styles.map((s) => STYLE_LABEL[s]).join(', ')}`] : []),
    ...(profile.fit ? [`Preferred fit: ${FIT_LABEL[profile.fit]}`] : []),
    ...(profile.boldness ? [`Colour: ${BOLDNESS_LABEL[profile.boldness]}`] : []),
    ...(profile.notes.trim() ? [`In his own words: ${profile.notes.trim()}`] : []),
  ]
  return [
    `Occasion: ${OCCASION_RULES[occasion].phrase}\nWeather: ${season}`,
    `Wardrobe\n${list.map(describe).join('\n')}`,
    ...lines('His style', style ?? []),
    ...lines('Outfits he liked', outfits(profile?.liked ?? [])),
    ...lines('Outfits he passed over for others', outfits(profile?.passed ?? [])),
    ...lines('Outfits he did not like', outfits(profile?.disliked ?? [])),
    ...lines('Already suggested, do not repeat', outfits(seen)),
  ].join('\n\n')
}

// Turns the answer into outfits, leaving out repeats and any that cannot be worn.
export function toLooks(raw: RawLook[], list: Garment[], seen: Pieces[] = []): Look[] {
  const known = new Set(seen.map(outfitKey))
  return raw.flatMap(({ name, why, tip, garments }) => {
    const pieces: Pieces = { ...NO_PIECES }
    for (const n of new Set(garments)) {
      const garment = list[n - 1]
      const slot = garment && SLOTS.find((s) => SLOT_CATEGORIES[s].includes(garment.category))
      if (!slot || pieces[slot]) return []
      pieces[slot] = garment.id
    }
    if (wearsSuit(wearing(pieces, list))) pieces.bottom = null
    if (missingSlots(wearing(pieces, list)).length > 0 || known.has(outfitKey(pieces))) return []
    known.add(outfitKey(pieces))
    return [{ name, why, tip, pieces }]
  })
}
