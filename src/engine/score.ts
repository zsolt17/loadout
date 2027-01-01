import { COLOR_LABEL, garmentTitle } from './garments'
import { OCCASION_RULES } from './occasions'
import { OCCASIONS, OCCASION_LABEL, SLOTS, SLOT_LABEL, choicesFor, putOn, wearing, wearsSuit } from './outfits'
import type { Need, Occasion, Pieces, Slot, Wearing } from './outfits'
import type { Color, Formality, Garment } from './types'

export const SEASONS = ['cold', 'mild', 'warm'] as const
export type Season = (typeof SEASONS)[number]

export const SEASON_LABEL: Record<Season, string> = { cold: 'Cold', mild: 'Mild', warm: 'Warm' }

// Northern hemisphere, by calendar month.
export function seasonOf(date: Date): Season {
  const month = date.getMonth() + 1
  if (month >= 6 && month <= 8) return 'warm'
  return month >= 11 || month <= 3 ? 'cold' : 'mild'
}

export interface ScorePart {
  label: string
  points: number
  max: number
  reasons: string[] // what cost points, or one line on why it is fine
}

export interface Score {
  total: number // 0 to 10
  mistake: boolean // a clear mistake, which caps the total
  parts: ScorePart[]
}

// Good colours must not hide something like sneakers with a suit.
const MISTAKE_CAP = 5

const LEVEL: Record<Formality, string> = { 1: 'sporty', 2: 'relaxed', 3: 'casual', 4: 'smart', 5: 'formal' }

// Shades so close that they look like a failed match.
const NEAR_MISSES: readonly (readonly [Color, Color])[] = [
  ['black', 'navy'],
  ['charcoal', 'navy'],
  ['charcoal', 'grey'],
  ['grey', 'light_grey'],
  ['khaki', 'beige'],
  ['beige', 'cream'],
  ['cream', 'white'],
  ['olive', 'green'],
]

// Everything else is a neutral that combines freely.
const STRONG_COLORS: readonly Color[] = ['green', 'burgundy', 'red', 'other']

// Only leather tones have to match. A white sneaker goes with any belt.
const LEATHER: Partial<Record<Color, 'black' | 'brown'>> = {
  black: 'black',
  charcoal: 'black',
  brown: 'brown',
  khaki: 'brown',
  beige: 'brown',
  burgundy: 'brown',
}

// What is still needed before a score says anything.
export function missingSlots(worn: Wearing): Need[] {
  const missing: Need[] = []
  if (!worn.top && !worn.base && !worn.mid) missing.push('top')
  if (!worn.bottom && !wearsSuit(worn)) missing.push('bottom')
  if (!worn.shoes) missing.push('shoes')
  return missing
}

// null while the outfit is incomplete. Without an occasion the outfit only has
// to suit one of them.
export function scoreOutfit(worn: Wearing, occasion: Occasion | null, season: Season): Score | null {
  if (missingSlots(worn).length > 0) return null
  const results = [formalityPart(worn), colorPart(worn), occasionPart(worn, occasion), seasonPart(worn, season)]
  const sum = results.reduce((n, r) => n + r.part.points, 0)
  const mistake = results.some((r) => r.mistake)
  return { total: mistake ? Math.min(sum, MISTAKE_CAP) : sum, mistake, parts: results.map((r) => r.part) }
}

interface Result {
  part: ScorePart
  mistake: boolean
}

// The pieces that set the style. A T-shirt under a shirt is only an undershirt.
const wornList = (worn: Wearing) => SLOTS.flatMap((slot) => (slot === 'base' && worn.top ? [] : (worn[slot] ?? [])))

function result(label: string, max: number, lost: number, problems: string[], fine: string, mistake = false): Result {
  return { part: { label, max, points: Math.max(0, max - lost), reasons: problems.length ? problems : [fine] }, mistake }
}

// A T-shirt goes with sporty pieces too, so next to those it counts as relaxed.
function relaxTees(list: Garment[]): Garment[] {
  const lowest = Math.min(...list.map((g) => g.formality))
  return list.map((g) => (g.category === 'tshirt' && lowest === 1 && g.formality > 2 ? { ...g, formality: 2 } : g))
}

function formalityPart(worn: Wearing): Result {
  const sorted = relaxTees(wornList(worn)).sort((a, b) => a.formality - b.formality)
  const low = sorted[0]
  const high = sorted[sorted.length - 1]
  const gap = high.formality - low.formality
  const problems: string[] = []
  let mistake = gap >= 3

  if (wearsSuit(worn) && worn.shoes && worn.shoes.formality <= 3) {
    problems.push(`Too casual for a suit: ${garmentTitle(worn.shoes)}`)
    mistake = true
  }
  if (worn.tie && !worn.top) {
    problems.push('A tie needs a shirt')
    mistake = true
  }
  if (gap >= 2 && problems.length === 0) {
    problems.push(`Far apart: ${garmentTitle(low)} (${LEVEL[low.formality]}) and ${garmentTitle(high)} (${LEVEL[high.formality]})`)
  }
  return result('Formality', 4, mistake ? 4 : gap >= 2 ? 2 : 0, problems, 'The pieces belong together', mistake)
}

function colorPart(worn: Wearing): Result {
  const problems: string[] = []
  // What meets at the waist. A jacket over it is judged separately.
  const upper = worn.mid ?? worn.top ?? worn.base
  const lower = wearsSuit(worn) ? worn.outer : worn.bottom
  const jacket = wearsSuit(worn) ? undefined : worn.outer

  if (upper && lower) {
    const [a, b] = [upper.colorMain, lower.colorMain]
    // The same colour twice is fine once a different jacket, or a T-shirt under
    // an open shirt, breaks it up.
    const undershirt = !worn.mid && worn.top ? worn.base : undefined
    const brokenUp = [jacket, undershirt].some((g) => g && g.colorMain !== a)
    if (a === b && a !== 'other' && !brokenUp) problems.push(`${COLOR_LABEL[a]} on ${COLOR_LABEL[a].toLowerCase()} has little contrast`)
    else if (nearMiss(a, b) || (isPair(a, b, 'black', 'charcoal') && !brokenUp)) problems.push(almostMatch(upper, lower))
  }
  if (jacket) {
    const close = [upper, lower].find((g) => g && nearMiss(g.colorMain, jacket.colorMain))
    if (close) problems.push(almostMatch(jacket, close))
  }

  const belt = worn.belt && LEATHER[worn.belt.colorMain]
  const shoes = worn.shoes && LEATHER[worn.shoes.colorMain]
  if (belt && shoes && belt !== shoes) problems.push(`The belt is ${belt}, the shoes are ${shoes}`)

  const patterned = wornList(worn).filter((g) => g.pattern !== 'solid')
  if (patterned.length > 1) problems.push(`Too many patterns: ${patterned.map(garmentTitle).join(', ')}`)

  const strong = [...new Set(wornList(worn).map((g) => g.colorMain))].filter((c) => STRONG_COLORS.includes(c))
  if (strong.length > 1) problems.push(`Too many strong colours: ${strong.map((c) => COLOR_LABEL[c].toLowerCase()).join(', ')}`)

  return result('Colour and pattern', 3, problems.length, problems, 'The colours work together')
}

const isPair = (a: Color, b: Color, x: Color, y: Color) => (a === x && b === y) || (a === y && b === x)
const nearMiss = (a: Color, b: Color) => NEAR_MISSES.some(([x, y]) => isPair(a, b, x, y))
const almostMatch = (a: Garment, b: Garment) => `Almost the same shade: ${garmentTitle(a)} and ${garmentTitle(b)}`

// Nobody is overdressed in a T-shirt.
export const tooFormal = (g: Garment, max: number) => g.formality > max && g.category !== 'tshirt'

// How far the least fitting piece is outside what the occasion accepts.
function distance(worn: Wearing, occasion: Occasion): number {
  const [min, max] = OCCASION_RULES[occasion].accepts
  return Math.max(...wornList(worn).map((g) => Math.max(min - g.formality, tooFormal(g, max) ? g.formality - max : 0, 0)))
}

export const averageFormality = (list: Garment[]) => relaxTees(list).reduce((sum, g) => sum + g.formality, 0) / list.length

// The occasions an outfit is right for, best match first.
function suitedTo(worn: Wearing): Occasion[] {
  const average = averageFormality(wornList(worn))
  const away = (o: Occasion) => Math.abs(OCCASION_RULES[o].leansTo - average)
  return OCCASIONS.filter((o) => distance(worn, o) === 0 && !OCCASION_RULES[o].wants?.cost(worn)).sort((a, b) => away(a) - away(b))
}

function occasionPart(worn: Wearing, occasion: Occasion | null): Result {
  if (occasion === null) {
    const suits = suitedTo(worn).slice(0, 3).map((o) => OCCASION_LABEL[o].toLowerCase())
    if (suits.length > 0) return result('Occasion', 2, 0, [], `Suits: ${suits.join(', ')}`)
    return result('Occasion', 2, 1, ['No single occasion suits every piece'], '')
  }
  const { accepts: [min, max], phrase, wants } = OCCASION_RULES[occasion]
  const far = distance(worn, occasion)
  const titles = (list: Garment[]) => list.map(garmentTitle).join(', ')
  const low = titles(wornList(worn).filter((g) => g.formality < min))
  const high = titles(wornList(worn).filter((g) => tooFormal(g, max)))
  const unmet = wants?.cost(worn) ?? 0
  const problems = [
    ...(low ? [`Too ${min <= 2 ? 'sporty' : 'casual'} for ${phrase}: ${low}`] : []),
    ...(high ? [`Too ${max <= 3 ? 'smart' : 'formal'} for ${phrase}: ${high}`] : []),
    ...(wants && unmet > 0 ? [wants.text] : []),
  ]
  return result('Occasion', 2, far + unmet, problems, `Right for ${phrase}`, far >= 2)
}

// Judged by layers: a summer T-shirt under a pullover is fine in winter.
function seasonPart(worn: Wearing, season: Season): Result {
  const titles = (list: (Garment | undefined)[], warmth: Garment['warmth']) =>
    list.flatMap((g) => (g?.warmth === warmth ? [garmentTitle(g)] : [])).join(', ')
  const problems: string[] = []
  if (season === 'cold') {
    if (!worn.outer) problems.push('Cold weather calls for a jacket')
    else if (worn.outer.warmth !== 'winter' && !wearsSuit(worn) && !worn.mid) problems.push(`Needs a pullover under it in the cold: ${garmentTitle(worn.outer)}`)
    const light = titles([worn.outer, worn.mid, worn.bottom, worn.shoes], 'summer')
    if (light) problems.push(`Too light for cold weather: ${light}`)
  } else if (season === 'warm') {
    const heavy = titles(wornList(worn), 'winter')
    if (heavy) problems.push(`Too warm for summer: ${heavy}`)
    else if (worn.outer && !wearsSuit(worn)) problems.push('Warm weather needs no jacket')
    else if (worn.mid && worn.outer) problems.push('One layer too many for warm weather')
  } else if (worn.outer?.warmth === 'winter') {
    problems.push(`Too warm for mild weather: ${garmentTitle(worn.outer)}`)
  }
  return result('Season', 1, problems.length, problems, `Right for ${season} weather`)
}

// ---- Suggestions --------------------------------------------------------------
export interface Swap {
  slot: Slot
  from: Garment | null
  to: Garment | null // null: better without this piece
  total: number
}

// Smaller changes first, so equal scores keep most of the outfit.
const SWAP_ORDER: readonly Slot[] = ['belt', 'shoes', 'tie', 'mid', 'top', 'base', 'outer', 'bottom']

// The single change that raises the score most. It picks from the wardrobe, unless given other options.
export function bestSwap(
  pieces: Pieces,
  garments: Garment[],
  occasion: Occasion | null,
  season: Season,
  options: readonly Garment[] = garments
): Swap | null {
  const worn = wearing(pieces, garments)
  const now = scoreOutfit(worn, occasion, season)
  if (!now) return null
  let best: Swap | null = null
  // Replacing beats adding, and taking off comes last.
  const kinds = [
    (from: Garment | null, to: Garment | null) => from !== null && to !== null,
    (from: Garment | null, to: Garment | null) => from === null && to !== null,
    (from: Garment | null, to: Garment | null) => from !== null && to === null,
  ]
  for (const wanted of kinds) {
    for (const slot of SWAP_ORDER) {
      if (slot === 'bottom' && wearsSuit(worn)) continue
      const from = worn[slot] ?? null
      for (const to of [...choicesFor(slot, options), null]) {
        if (to?.id === from?.id || !wanted(from, to)) continue
        const total = scoreOutfit(wearing(putOn(pieces, slot, to), garments), occasion, season)?.total ?? 0
        if (total > (best?.total ?? now.total)) best = { slot, from, to, total }
      }
    }
  }
  return best
}

// Basics in his palette, only named when nothing he owns helps.
const staple = (name: string, category: Garment['category'], colorMain: Color, formality: Formality): Garment => ({
  id: `staple ${name}`,
  name,
  category,
  colorMain,
  formality,
  subcategory: null,
  colorSecondary: null,
  pattern: 'solid',
  warmth: 'all',
  material: null,
  brand: null,
  size: null,
  notes: null,
  pictureUrl: null,
  look: 'cutout',
  hasPretty: false,
  createdAt: '',
  updatedAt: '',
})

export const STAPLES: readonly Garment[] = [
  staple('a black belt', 'belt', 'black', 4),
  staple('a brown belt', 'belt', 'brown', 4),
  staple('white sneakers', 'shoes', 'white', 3),
  staple('black Oxford shoes', 'shoes', 'black', 5),
  staple('a grey pullover', 'pullover', 'grey', 4),
  staple('a navy pullover', 'pullover', 'navy', 4),
  staple('a white T-shirt', 'tshirt', 'white', 3),
  staple('a white shirt', 'shirt', 'white', 4),
  staple('an olive jacket', 'jacket', 'olive', 3),
  staple('light blue jeans', 'pants', 'light_blue', 3),
  staple('a navy chino', 'pants', 'navy', 4),
]

export interface Missing {
  name: string
  total: number
}

// What to buy for an outfit that is really off, when nothing he owns helps.
export function missingPiece(pieces: Pieces, garments: Garment[], occasion: Occasion | null, season: Season): Missing | null {
  const now = scoreOutfit(wearing(pieces, garments), occasion, season)
  if (!now || now.total > 7 || bestSwap(pieces, garments, occasion, season)) return null
  const swap = bestSwap(pieces, [...garments, ...STAPLES], occasion, season, STAPLES)
  return swap?.to ? { name: garmentTitle(swap.to), total: swap.total } : null
}

export function swapText({ slot, from, to }: Swap): string {
  if (!to) return `Leave out ${from ? garmentTitle(from) : SLOT_LABEL[slot]}`
  return from ? `Swap ${garmentTitle(from)} for ${garmentTitle(to)}` : `Add ${garmentTitle(to)}`
}
