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

// One question to the stylist, with its answer. Newest first in a list.
export interface Search {
  id: string
  occasion: Occasion
  season: Season
  at: number | null // null for outfits from before searches were kept
  looks: Look[]
}

const MAX_SEARCHES = 20

export const addSearch = (all: Search[], search: Search): Search[] => [search, ...all].slice(0, MAX_SEARCHES)

export const replaceLooks = (all: Search[], id: string, looks: Look[], at: number): Search[] =>
  all.map((s) => (s.id === id ? { ...s, looks, at } : s))

export const removeSearch = (all: Search[], id: string): Search[] => all.filter((s) => s.id !== id)

// A search without outfits has nothing left to show.
export const removeLook = (all: Search[], id: string, look: Look): Search[] =>
  all
    .map((s) => (s.id === id ? { ...s, looks: s.looks.filter((l) => outfitKey(l.pieces) !== outfitKey(look.pieces)) } : s))
    .filter((s) => s.looks.length > 0)

// Leaves out looks with a garment that is no longer in the wardrobe.
export function wearableLooks(looks: Look[], garments: Garment[]): Look[] {
  const ids = new Set(garments.map((g) => g.id))
  return looks.filter((l) => SLOTS.every((slot) => l.pieces[slot] === null || ids.has(l.pieces[slot])))
}

function parseLooks(value: unknown): Look[] {
  if (!Array.isArray(value)) return []
  return value.filter(
    (l: Partial<Look> | null): l is Look =>
      typeof l === 'object' &&
      l !== null &&
      [l.name, l.why, l.tip].every((t) => typeof t === 'string') &&
      typeof l.pieces === 'object' &&
      l.pieces !== null &&
      SLOTS.every((slot) => l.pieces![slot] === null || typeof l.pieces![slot] === 'string')
  )
}

// Reads what the device kept, dropping whatever this version cannot use. Earlier versions
// kept an object with the looks per "occasion weather", which becomes one search each.
export function parseSearches(value: unknown): Search[] {
  if (typeof value !== 'object' || value === null) return []
  const entries = Array.isArray(value)
    ? value.filter((s) => typeof s === 'object' && s !== null)
    : Object.entries(value).map(([key, looks]) => ({ id: key, occasion: key.split(' ')[0], season: key.split(' ')[1], at: null, looks }))
  return entries
    .flatMap((s): Search[] => {
      const occasion = currentOccasion(s.occasion)
      const season = SEASONS.find((x) => x === s.season)
      const looks = parseLooks(s.looks)
      if (!occasion || !season || typeof s.id !== 'string' || looks.length === 0) return []
      return [{ id: s.id, occasion, season, at: typeof s.at === 'number' ? s.at : null, looks }]
    })
    .slice(0, MAX_SEARCHES)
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
      g.shade && `${g.shade} shade`,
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
