import { COLOR_LABEL, SURFACE_LABEL, garmentTitle, hasFit } from './garments'
import { OCCASION_RULES } from './occasions'
import { OCCASIONS, OCCASION_LABEL, SLOTS, SLOT_LABEL, choicesFor, putOn, wearing, wearsSuit } from './outfits'
import type { Need, Occasion, Pieces, Slot, Wearing } from './outfits'
import { proposeShade, shadeOf } from './shade'
import type { Color, Formality, Garment, Surface } from './types'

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

export const MAX_SCORE = 10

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

// Colours that stand out. Brown does not: like navy or khaki it goes with everything.
const ACCENTS: readonly Color[] = [...STRONG_COLORS, 'olive', 'light_blue']

// Shades of one family look as deliberate as one accent.
const FAMILIES: readonly { name: string; shades: readonly Color[] }[] = [
  { name: 'brown and green', shades: ['olive', 'khaki', 'beige', 'brown'] },
  { name: 'blue', shades: ['navy', 'blue', 'light_blue'] },
  { name: 'grey', shades: ['charcoal', 'grey', 'light_grey'] },
]

// These calm a tonal outfit instead of breaking it.
const BUFFERS: readonly Color[] = ['black', 'white', 'cream']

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
  const weather = seasonPart(worn, season)
  const style = weather.part.points > 0 ? stylePart(worn) : WEATHER_FIRST
  const results = [formalityPart(worn), colorPart(worn), occasionPart(worn, occasion), weather, style]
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
  return result('Formality', 3, mistake ? 3 : gap >= 2 ? 2 : 0, problems, 'The pieces belong together', mistake)
}

function colorPart(worn: Wearing): Result {
  const problems: string[] = []
  // What meets at the waist. A jacket over it is judged separately.
  const upper = worn.mid ?? worn.top ?? worn.base
  const lower = wearsSuit(worn) ? worn.outer : worn.bottom
  const jacket = wearsSuit(worn) ? undefined : worn.outer

  if (upper && lower) {
    const a = upper.colorMain
    // The same colour twice is fine once a different jacket, or a T-shirt under
    // an open shirt, breaks it up.
    const undershirt = !worn.mid && worn.top ? worn.base : undefined
    const brokenUp = [jacket, undershirt].some((g) => g && g.colorMain !== a)
    if (a === lower.colorMain && a !== 'other' && !brokenUp && !differInShade(upper, lower)) problems.push(`${COLOR_LABEL[a]} on ${COLOR_LABEL[a].toLowerCase()} has little contrast`)
    else if (nearMiss(upper, lower) || (isPair(a, lower.colorMain, 'black', 'charcoal') && !brokenUp)) problems.push(almostMatch(upper, lower))
  }
  if (jacket) {
    const close = [upper, lower].find((g) => g && nearMiss(g, jacket))
    if (close) problems.push(almostMatch(jacket, close))
  }
  const shirt = clashingShirt(worn)
  if (shirt && worn.mid) {
    const same = shirt.colorMain === worn.mid.colorMain
    problems.push(same ? `The same shade twice: ${garmentTitle(worn.mid)} and ${garmentTitle(shirt)}` : almostMatch(worn.mid, shirt))
  }

  const belt = worn.belt && LEATHER[worn.belt.colorMain]
  const shoes = worn.shoes && LEATHER[worn.shoes.colorMain]
  if (belt && shoes && belt !== shoes) problems.push(`The belt is ${belt}, the shoes are ${shoes}`)

  const patterned = wornList(worn).filter((g) => g.pattern !== 'solid')
  if (patterned.length > 1) problems.push(`Too many patterns: ${patterned.map(garmentTitle).join(', ')}`)

  const strong = [...new Set(wornList(worn).map((g) => g.colorMain))].filter((c) => STRONG_COLORS.includes(c))
  if (strong.length > 1) problems.push(`Too many strong colours: ${strong.map((c) => COLOR_LABEL[c].toLowerCase()).join(', ')}`)

  return result('Colour and pattern', 2, problems.length, problems, 'The colours work together')
}

const isPair = (a: Color, b: Color, x: Color, y: Color) => (a === x && b === y) || (a === y && b === x)
const differInShade = (a: Garment, b: Garment) => shadeOf(a) !== null && shadeOf(b) !== null && shadeOf(a) !== shadeOf(b)
// Clearly lighter or darker looks intended. Olive and green clash at any shade: one is
// a warm colour, the other a cool one.
const nearMiss = (a: Garment, b: Garment) =>
  NEAR_MISSES.some(([x, y]) => isPair(a.colorMain, b.colorMain, x, y)) &&
  (isPair(a.colorMain, b.colorMain, 'olive', 'green') || !differInShade(a, b))
// All black is a look of its own, and "other" can be any two colours.
const sameTwice = (a: Garment, b: Garment) =>
  a.colorMain === b.colorMain && a.colorMain !== 'black' && a.colorMain !== 'other' && shadeOf(a) !== null && shadeOf(a) === shadeOf(b)
// The collar and hem of a shirt show under a pullover. A T-shirt hardly does.
const clashingShirt = ({ top, mid }: Wearing) => (top && mid && (nearMiss(top, mid) || sameTwice(top, mid)) ? top : undefined)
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

// Outdoor shells look as plain as cotton from a distance.
const look = (s: Surface): Surface => (s === 'technical' ? 'smooth' : s)

const WEATHER_FIRST: Result = { mistake: false, part: { label: 'Style', max: 2, points: 0, reasons: ['Counts once the outfit suits the weather'] } }

// A correct outfit gets 8. These two points are for more than that: one for
// contrast of texture, one for a deliberate colour, and both only when the
// proportions work. What is not known costs nothing, but earns nothing either.
function stylePart(worn: Wearing): Result {
  const upper = worn.mid ?? worn.top ?? worn.base
  // What shows. Shoes are left out: almost any pair would count as another texture.
  const layers = [worn.outer, upper, wearsSuit(worn) ? undefined : worn.bottom].filter((g) => g !== undefined)
  const texture = textureReason(layers)
  // An olive collar spoils a green pullover as the one accent.
  const accent = accentReason([...layers, worn.tie, clashingShirt(worn)].filter((g) => g !== undefined), worn.shoes)
  const fit = fitProblem(worn, layers)
  const earned = Number(texture.earned) + Number(accent.earned)
  return {
    mistake: false,
    part: {
      label: 'Style',
      max: 2,
      points: fit ? Math.min(earned, 1) : earned,
      reasons: [texture.text, accent.text, fit ?? 'The proportions work'],
    },
  }
}

interface Earned {
  earned: boolean
  text: string
}

function textureReason(layers: Garment[]): Earned {
  const surfaces = [...new Set(layers.flatMap((g) => g.surface ?? []))]
  if (new Set(surfaces.map(look)).size > 1) {
    return { earned: true, text: `Mixed textures: ${surfaces.map((s) => SURFACE_LABEL[s].toLowerCase()).join(', ')}` }
  }
  const unknown = layers.filter((g) => !g.surface)
  if (unknown.length > 0) return { earned: false, text: `Surface not filled in: ${unknown.map(garmentTitle).join(', ')}` }
  return { earned: false, text: 'Little contrast in texture, such as denim with knit' }
}

function accentReason(visible: Garment[], shoes: Garment | undefined): Earned {
  const accents = visible.filter((g) => ACCENTS.includes(g.colorMain))
  const [only] = accents
  if (accents.length === 1 && only.category !== 'pants' && only.category !== 'sweatpants') {
    return { earned: true, text: `One accent: ${garmentTitle(only)}` }
  }
  const shades = new Set([...visible, ...(shoes ? [shoes] : [])].map((g) => g.colorMain))
  const family = FAMILIES.find((f) => f.shades.filter((c) => shades.has(c)).length >= 3 && accents.every((g) => f.shades.includes(g.colorMain)))
  if (family) return { earned: true, text: `Shades of ${family.name}` }
  const tonal = tonalReason(visible)
  if (tonal) return tonal
  return { earned: false, text: accents.length > 1 ? 'More than one accent colour' : 'No accent colour above the waist' }
}

// Everything but black and white from one family, in more than one shade. null when it is not tonal at all.
function tonalReason(visible: Garment[]): Earned | null {
  const pieces = visible.filter((g) => !BUFFERS.includes(g.colorMain))
  const family = FAMILIES.find((f) => pieces.every((g) => f.shades.includes(g.colorMain)))
  if (!family || pieces.length < 2) return null
  if (new Set(pieces.flatMap((g) => shadeOf(g) ?? [])).size > 1) {
    const colors = [...new Set(pieces.map((g) => g.colorMain))]
    return { earned: true, text: colors.length === 1 ? `Two shades of ${COLOR_LABEL[colors[0]].toLowerCase()}` : `Shades of ${family.name}` }
  }
  const unknown = pieces.filter((g) => shadeOf(g) === null)
  if (unknown.length > 0) return { earned: false, text: `Shade not filled in: ${unknown.map(garmentTitle).join(', ')}` }
  return { earned: false, text: `All equally ${shadeOf(pieces[0])}: shades of ${family.name} need a lighter or darker piece` }
}

// What keeps an outfit from a 10, or null when the proportions work.
function fitProblem(worn: Wearing, layers: Garment[]): string | null {
  const upper = worn.mid ?? worn.top ?? worn.base
  const pairs: [Garment | undefined, Garment | undefined][] = [
    [worn.outer, upper],
    [worn.mid, worn.top ?? worn.base],
  ]
  const tight = pairs.find(([over, under]) => over?.fit === 'slim' && under?.fit === 'loose')
  if (tight) return `Slim over loose: ${tight.map((g) => garmentTitle(g!)).join(' over ')}`
  if (upper?.fit === 'loose' && worn.bottom?.fit === 'loose' && !wearsSuit(worn)) {
    return `Loose on loose: ${garmentTitle(upper)} and ${garmentTitle(worn.bottom)}`
  }
  const unknown = layers.filter((g) => hasFit(g.category) && !g.fit)
  return unknown.length > 0 ? `Fit not filled in: ${unknown.map(garmentTitle).join(', ')}` : null
}

// ---- Suggestions --------------------------------------------------------------
export interface Change {
  slot: Slot
  from: Garment | null
  to: Garment | null // null: better without this piece
}

export interface Swap extends Change {
  total: number
}

// Smaller changes first, so equal scores keep most of the outfit.
const SWAP_ORDER: readonly Slot[] = ['belt', 'shoes', 'tie', 'mid', 'top', 'base', 'outer', 'bottom']

// Everything that could be changed about an outfit. Replacing comes before adding,
// and taking off comes last.
function possibleChanges(worn: Wearing, options: readonly Garment[]): Change[] {
  const all = SWAP_ORDER.filter((slot) => slot !== 'bottom' || !wearsSuit(worn)).flatMap((slot) => {
    const from = worn[slot] ?? null
    return [...choicesFor(slot, options), null].filter((to) => to?.id !== from?.id).map((to) => ({ slot, from, to }))
  })
  const kind = (c: Change) => (c.to === null ? 2 : c.from === null ? 1 : 0)
  return all.sort((a, b) => kind(a) - kind(b))
}

// His rules for layers, as in suggest.ts: none when warm, one when mild.
const LAYERS: Record<Season, number> = { cold: 2, mild: 1, warm: 0 }
const layerCount = (worn: Wearing) => [wearsSuit(worn) ? undefined : worn.outer, worn.mid].filter(Boolean).length

// The score after some changes, or null when they are no advice for this weather.
function scoreAfter(changes: Change[], pieces: Pieces, garments: Garment[], occasion: Occasion | null, season: Season): Score | null {
  const isLayer = (c: Change) => c.to !== null && c.to.category !== 'suit' && (c.slot === 'outer' || c.slot === 'mid')
  if (season === 'warm' && changes.some(isLayer)) return null
  const after = wearing(changes.reduce((p, c) => putOn(p, c.slot, c.to), pieces), garments)
  if (layerCount(after) > Math.max(LAYERS[season], layerCount(wearing(pieces, garments)))) return null
  return scoreOutfit(after, occasion, season)
}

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
  for (const change of possibleChanges(worn, options)) {
    const total = scoreAfter([change], pieces, garments, occasion, season)?.total ?? 0
    if (total > (best?.total ?? now.total)) best = { ...change, total }
  }
  return best
}

// A way to a better score, in one change or two.
export interface Upgrade {
  changes: Change[]
  total: number
  why: string
}

const MAX_UPGRADES = 3

// The next steps for an outfit, best first and one per slot. Two changes at once only
// when no single one reaches a 10 and they get further together.
export function upgrades(pieces: Pieces, garments: Garment[], occasion: Occasion | null, season: Season): Upgrade[] {
  const worn = wearing(pieces, garments)
  const now = scoreOutfit(worn, occasion, season)
  if (!now || now.total === MAX_SCORE) return []
  const scored = (changes: Change[]) => scoreAfter(changes, pieces, garments, occasion, season)
  const toUpgrade = (changes: Change[], score: Score): Upgrade => ({ changes, total: score.total, why: improvement(now, score) })

  const possible = possibleChanges(worn, garments)
  const found: Upgrade[] = []
  for (const change of possible) {
    const score = scored([change])
    if (score && score.total > now.total) found.push(toUpgrade([change], score))
  }
  found.sort((a, b) => b.total - a.total)
  const singles = found.filter((u, i) => found.findIndex((other) => other.changes[0].slot === u.changes[0].slot) === i)
  let most = singles[0]?.total ?? now.total
  if (most === MAX_SCORE) return singles.slice(0, MAX_UPGRADES)

  let pair: Upgrade | null = null
  search: for (const [i, first] of possible.entries()) {
    for (const second of possible.slice(i + 1)) {
      if (first.slot === second.slot) continue
      const score = scored([first, second])
      if (!score || score.total <= most) continue
      pair = toUpgrade([first, second], score)
      most = score.total
      if (most === MAX_SCORE) break search
    }
  }
  return [...(pair ? [pair] : []), ...singles].slice(0, MAX_UPGRADES)
}

// What the better outfit has that this one lacks, in the words of the score.
function improvement(now: Score, better: Score): string {
  const gains = better.parts.flatMap((part, i) =>
    part.points > now.parts[i].points ? (part.reasons.find((reason) => !now.parts[i].reasons.includes(reason)) ?? []) : []
  )
  return gains.length > 0 ? gains.join('. ') : 'No clear mistake any more'
}

// Basics in his palette, only named when nothing he owns helps.
const staple = (name: string, category: Garment['category'], colorMain: Color, formality: Formality, surface: Surface): Garment => ({
  id: `staple ${name}`,
  name,
  category,
  colorMain,
  shade: proposeShade(colorMain, null) ?? 'medium',
  formality,
  subcategory: null,
  colorSecondary: null,
  pattern: 'solid',
  warmth: 'all',
  surface,
  fit: hasFit(category) ? 'regular' : null,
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
  staple('a black belt', 'belt', 'black', 4, 'leather'),
  staple('a brown belt', 'belt', 'brown', 4, 'leather'),
  staple('white sneakers', 'shoes', 'white', 3, 'leather'),
  staple('black Oxford shoes', 'shoes', 'black', 5, 'leather'),
  staple('a grey pullover', 'pullover', 'grey', 4, 'knit'),
  staple('a navy pullover', 'pullover', 'navy', 4, 'knit'),
  staple('a white T-shirt', 'tshirt', 'white', 3, 'smooth'),
  staple('a white shirt', 'shirt', 'white', 4, 'smooth'),
  staple('an olive jacket', 'jacket', 'olive', 3, 'smooth'),
  staple('light blue jeans', 'pants', 'light_blue', 3, 'denim'),
  staple('a navy chino', 'pants', 'navy', 4, 'smooth'),
  staple('a charcoal suit', 'suit', 'charcoal', 5, 'smooth'),
]

export interface Missing {
  name: string
  total: number
}

// What to buy, when nothing he owns makes the outfit better.
export function missingPiece(pieces: Pieces, garments: Garment[], occasion: Occasion | null, season: Season): Missing | null {
  const now = scoreOutfit(wearing(pieces, garments), occasion, season)
  if (!now || now.total === MAX_SCORE || upgrades(pieces, garments, occasion, season).length > 0) return null
  const swap = bestSwap(pieces, [...garments, ...STAPLES], occasion, season, STAPLES)
  return swap?.to ? { name: garmentTitle(swap.to), total: swap.total } : null
}

export function swapText({ slot, from, to }: Change): string {
  if (!to) return `Leave out ${from ? garmentTitle(from) : SLOT_LABEL[slot]}`
  return from ? `Swap ${garmentTitle(from)} for ${garmentTitle(to)}` : `Add ${garmentTitle(to)}`
}
