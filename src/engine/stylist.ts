import { CATEGORIES, COLOR_LABEL, FIT_LABEL, SURFACE_LABEL, WARMTH_LABEL, garmentTitle } from './garments'
import { NO_PIECES, OCCASION_EXAMPLES, OCCASION_LABEL, SLOTS, SLOT_CATEGORIES, currentOccasion, outfitKey, wearing, wearsSuit } from './outfits'
import type { Occasion, Pieces } from './outfits'
import { SEASONS, missingSlots } from './score'
import type { Season } from './score'
import { BOLDNESS_LABEL, STYLE_LABEL } from './style'
import type { StyleProfile } from './style'
import type { Garment } from './types'

// An outfit from the stylist, with its reasoning.
export interface Look {
  name: string
  why: string
  tip: string
  pieces: Pieces
}

// Per occasion and weather, newest first.
export type LooksByKey = Record<string, Look[]>

export const lookKey = (occasion: Occasion, season: Season) => `${occasion} ${season}`

const MAX_KEPT = 15

export const addLooks = (all: LooksByKey, key: string, looks: Look[]): LooksByKey => ({
  ...all,
  [key]: [...looks, ...(all[key] ?? [])].slice(0, MAX_KEPT),
})

export const removeLook = (all: LooksByKey, key: string, look: Look): LooksByKey => ({
  ...all,
  [key]: (all[key] ?? []).filter((l) => outfitKey(l.pieces) !== outfitKey(look.pieces)),
})

// Leaves out looks with a garment that is no longer in the wardrobe.
export function wearableLooks(looks: Look[], garments: Garment[]): Look[] {
  const ids = new Set(garments.map((g) => g.id))
  return looks.filter((l) => SLOTS.every((slot) => l.pieces[slot] === null || ids.has(l.pieces[slot])))
}

// Reads what the device kept, dropping whatever this version cannot use. Looks for an
// occasion of an earlier version join the one it belongs to now.
export function parseLooksByKey(value: unknown): LooksByKey {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {}
  const isLook = (l: Partial<Look> | null) =>
    typeof l === 'object' &&
    l !== null &&
    [l.name, l.why, l.tip].every((t) => typeof t === 'string') &&
    typeof l.pieces === 'object' &&
    l.pieces !== null &&
    SLOTS.every((slot) => l.pieces![slot] === null || typeof l.pieces![slot] === 'string')
  const all: LooksByKey = {}
  for (const [key, looks] of Object.entries(value)) {
    const [occasion, season] = key.split(' ')
    const now = currentOccasion(occasion)
    if (!now || !SEASONS.some((s) => s === season) || !Array.isArray(looks)) continue
    const target = lookKey(now, season as Season)
    const known = new Set((all[target] ?? []).map((l) => outfitKey(l.pieces)))
    all[target] = [...(all[target] ?? []), ...looks.filter((l) => isLook(l) && !known.has(outfitKey(l.pieces)))].slice(0, MAX_KEPT)
  }
  return all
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

// His own rules for layers, the same as in suggest.ts.
const LAYERS: Record<Season, string> = {
  cold: 'Every outfit must include a jacket. Under a light jacket or blazer he also wears a pullover or hoodie.',
  mild: 'One extra layer: either a light jacket or a hoodie or sweater, a heavy one is fine. No winter jackets.',
  warm: 'No jackets at all, no blazer either. Only a suit is allowed, for a formal occasion.',
}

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
      g.surface && `${SURFACE_LABEL[g.surface].toLowerCase()} surface`,
      g.fit && `${FIT_LABEL[g.fit].toLowerCase()} fit`,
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
    `Occasion: ${OCCASION_LABEL[occasion]} (${OCCASION_EXAMPLES[occasion]})\nWeather: ${season}. ${LAYERS[season]}`,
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
