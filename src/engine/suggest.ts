import { NO_PIECES, OCCASIONS, SLOTS, SLOT_CATEGORIES, choicesFor, outfitKey, wearing, wearsSuit } from './outfits'
import type { Need, Occasion, Pieces, Slot } from './outfits'
import { OCCASION_RULES } from './occasions'
import { SEASONS, averageFormality, scoreOutfit, tooFormal } from './score'
import type { Season } from './score'
import type { Garment } from './types'

export interface Suggestion {
  pieces: Pieces
  total: number
}

// Below this an outfit is not worth suggesting. A correct one scores 8, so this allows two small flaws.
export const GOOD_SCORE = 6

// Many good outfits suit several occasions, so each one leans its own way: how many
// points a full step away from its preferred formality costs.
const LEAN = 2

// Few outfits earn 9 or 10, and always the same ones. Counting those points half, with
// a little luck of the day, keeps the plainer good outfits in the rotation.
const CORRECT = 8
const worth = (total: number) => Math.min(total, CORRECT) + Math.max(0, total - CORRECT) / 2
const DAILY = 0.5

// Keeps a large wardrobe quick on a phone. Which pieces take part changes with the seed.
const MAX_PER_SLOT = 7

// Changing one piece does not make another outfit. Fewer suggestions are better than repeats.
const MIN_DIFFERENCES = 2

// Points for how much an outfit is to his liking; null without a style profile.
export type Taste = ((list: Garment[]) => number) | null

interface Candidate extends Suggestion {
  formality: number
}

// What every outfit needs and no available piece can fill.
export function unavailable(garments: Garment[]): Need[] {
  const has = (slot: Slot) => choicesFor(slot, garments).length > 0
  const suit = choicesFor('outer', garments).some((g) => g.category === 'suit')
  return [
    ...(has('top') || has('base') || has('mid') ? [] : ['top' as const]),
    ...(has('bottom') || suit ? [] : ['bottom' as const]),
    ...(has('shoes') ? [] : ['shoes' as const]),
  ]
}

// The best outfits that also differ from each other, so there may be fewer than asked.
// Asking for more keeps the first ones the same. The seed decides between equals, so a
// new day brings new ones. With `around`, every outfit has that garment.
export function suggestOutfits(
  garments: Garment[],
  occasion: Occasion,
  season: Season,
  seed: string,
  count: number,
  taste: Taste = null,
  around: Garment | null = null
): Suggestion[] {
  const all = candidates(garments, occasion, season, seed, around)
  const best = all.reduce((max, c) => Math.max(max, c.total), 0)
  // Variety may cost both style points, not correctness.
  let pool = all
    .filter((c) => c.total >= Math.max(GOOD_SCORE, best - 2))
    .map((c) => ({ ...c, order: hash(seed + occasion + outfitKey(c.pieces)) }))
    .map((c) => ({
      ...c,
      value: worth(c.total) + DAILY * (c.order / 2 ** 32) - LEAN * Math.abs(c.formality - OCCASION_RULES[occasion].leansTo) + (taste?.(Object.values(wearing(c.pieces, garments))) ?? 0),
    }))
    .filter((c) => c.value > -Infinity)
    .sort((a, b) => b.total - a.total || a.order - b.order)

  const picked: Suggestion[] = []
  const used = new Map<string, number>()
  while (picked.length < count && pool.length > 0) {
    let at = 0
    let top = -Infinity
    pool.forEach((c, i) => {
      const value = c.value - repetition(c.pieces, used)
      if (value > top) [top, at] = [value, i]
    })
    const { pieces, total } = pool[at]
    pool = pool.filter((c) => differences(c.pieces, pieces) >= MIN_DIFFERENCES)
    for (const slot of SLOTS) {
      const id = pieces[slot]
      if (id) used.set(id, (used.get(id) ?? 0) + 1)
    }
    const complete = { ...pieces, ...accessories(pieces, garments, occasion, season, total) }
    // A tie can be the accent that earns a point.
    picked.push({ pieces: complete, total: scoreOutfit(wearing(complete, garments), occasion, season)?.total ?? total })
  }
  return picked
}

// Where to start with one garment: today's weather if it suits that, and the occasion
// where it does best. Null when no outfit with it is good enough.
export function startFor(garment: Garment, garments: Garment[], today: Season): { occasion: Occasion; season: Season } | null {
  const nearest = [today, ...(today === 'warm' ? (['mild', 'cold'] as const) : SEASONS.filter((s) => s !== today))]
  const away = (o: Occasion) => Math.abs(OCCASION_RULES[o].leansTo - garment.formality)
  for (const season of nearest) {
    const [best] = OCCASIONS.flatMap((occasion) => {
      const [first] = suggestOutfits(garments, occasion, season, garment.id, 1, null, garment)
      return first ? [{ occasion, total: first.total }] : []
    }).sort((a, b) => b.total - a.total || away(a.occasion) - away(b.occasion))
    if (best) return { occasion: best.occasion, season }
  }
  return null
}

const differences = (a: Pieces, b: Pieces) => SLOTS.filter((slot) => a[slot] !== b[slot]).length

// How much of an outfit was already suggested. What is under a pullover shows less.
function repetition(pieces: Pieces, used: Map<string, number>): number {
  return SLOTS.reduce((sum, slot) => {
    const times = used.get(pieces[slot] ?? '') ?? 0
    return sum + times * ((slot === 'top' || slot === 'base') && pieces.mid ? 0.5 : slot === 'shoes' ? 0.5 : 1)
  }, 0)
}

function candidates(garments: Garment[], occasion: Occasion, season: Season, seed: string, around: Garment | null): Candidate[] {
  const fixed = around && SLOTS.find((slot) => SLOT_CATEGORIES[slot].includes(around.category))
  const [min, max] = OCCASION_RULES[occasion].accepts
  // Pieces outside the dress code only when a slot has nothing else.
  const choices = (slots: Slot[], allowed: (g: Garment) => boolean = () => true) => {
    if (around && fixed && slots.includes(fixed)) return allowed(around) ? [around] : []
    const available = slots.flatMap((slot) => choicesFor(slot, garments)).filter(allowed)
    const fitting = available.filter((g) => g.formality >= min && !tooFormal(g, max))
    const list = fitting.length > 0 ? fitting : available
    if (list.length <= MAX_PER_SLOT) return list
    return [...list].sort((a, b) => hash(seed + a.id) - hash(seed + b.id)).slice(0, MAX_PER_SLOT)
  }
  const orNone = (list: Garment[]) => [null, ...list]
  const midChoices = season === 'warm' ? [] : choices(['mid'])
  const outerChoices = choices(['outer'], (g) => g.category === 'suit' || season === 'cold' || (season === 'mild' && g.warmth !== 'winter'))
  const mids = fixed === 'mid' ? midChoices : orNone(midChoices)
  const outers = fixed === 'outer' ? outerChoices : orNone(outerChoices)
  const hasMid = midChoices.length > 0
  const hasOuter = outerChoices.length > 0
  // Cold: always a jacket, a light one over something warm. Mild: a light jacket or
  // a pullover, not both. What he does not own cannot be asked for.
  const layered = (outer: Garment | null, mid: Garment | null) => {
    const suit = outer?.category === 'suit'
    if (season === 'cold') return hasOuter ? outer !== null && (suit || outer.warmth === 'winter' || mid !== null || !hasMid) : mid !== null
    if (season === 'mild') return (outer === null) !== (mid === null) || (!hasMid && !hasOuter)
    return true
  }
  const tops = choices(['top', 'base']) // one or the other: layering them is his own touch
  const shoeChoices = choices(['shoes'])
  const found: Candidate[] = []

  for (const outer of outers) {
    const suit = outer?.category === 'suit'
    if (suit && fixed === 'bottom') continue
    const bottoms = suit ? [null] : choices(['bottom'])
    for (const mid of mids) {
      if (!layered(outer, mid)) continue
      for (const top of tops.length > 0 ? tops : [null]) {
        for (const bottom of bottoms) {
          for (const shoes of shoeChoices) {
            const extra = fixed === 'belt' || fixed === 'tie' ? { [fixed]: around } : null
            if (fixed === 'belt' && bottom?.category === 'sweatpants') continue
            const list = [outer, mid, top, bottom, shoes].filter((g) => g !== null)
            const score = scoreOutfit(
              { outer: outer ?? undefined, mid: mid ?? undefined, ...(top && { [topSlot(top)]: top }), bottom: bottom ?? undefined, shoes, ...extra },
              occasion,
              season
            )
            if (!score || score.mistake) continue
            const id = (g: Garment | null) => g?.id ?? null
            found.push({
              total: score.total,
              formality: averageFormality(list),
              pieces: { ...NO_PIECES, outer: id(outer), mid: id(mid), ...(top && { [topSlot(top)]: top.id }), bottom: id(bottom), shoes: id(shoes), ...(extra && { [fixed!]: around!.id }) },
            })
          }
        }
      }
    }
  }
  return found
}

const topSlot = (g: Garment) => (g.category === 'shirt' ? 'top' : 'base')

// A belt, and a tie with a suit where formal is welcome, when they cost no points.
function accessories(pieces: Pieces, garments: Garment[], occasion: Occasion, season: Season, total: number): Partial<Pieces> {
  const worn = wearing(pieces, garments)
  const fits = (slot: Slot) =>
    choicesFor(slot, garments).find(
      (g) => (scoreOutfit({ ...worn, [slot]: g }, occasion, season)?.total ?? 0) >= total
    )?.id ?? null
  return {
    belt: pieces.belt ?? (worn.bottom?.category === 'sweatpants' ? null : fits('belt')),
    tie: pieces.tie ?? (wearsSuit(worn) && !worn.mid && OCCASION_RULES[occasion].accepts[1] === 5 ? fits('tie') : null),
  }
}

// FNV-1a: small, and the same on every device.
function hash(text: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
  return h >>> 0
}
