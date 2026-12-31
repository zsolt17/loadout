import { NO_PIECES, SLOTS, choicesFor, outfitKey, wearing, wearsSuit } from './outfits'
import type { Need, Occasion, Pieces, Slot } from './outfits'
import { ACCEPTS, scoreOutfit } from './score'
import type { Season } from './score'
import type { Garment } from './types'

export interface Suggestion {
  pieces: Pieces
  total: number
}

// Below this an outfit is not worth suggesting.
export const GOOD_SCORE = 7

// Most good outfits suit every occasion, so each one leans its own way: the
// average formality it prefers, and how many points a full step away costs.
const LEANS_TO: Record<Occasion, number> = { casual: 3, office: 3.5, evening: 4.5 }
const LEAN = 2

// Keeps a large wardrobe quick on a phone. Which pieces take part changes with the seed.
const MAX_PER_SLOT = 7

interface Candidate extends Suggestion {
  formality: number
}

// What every outfit needs and no available piece can fill.
export function unavailable(garments: Garment[]): Need[] {
  const has = (slot: Slot) => choicesFor(slot, garments, false, null).length > 0
  const suit = choicesFor('outer', garments, false, null).some((g) => g.category === 'suit')
  return [
    ...(has('top') || has('base') || has('mid') ? [] : ['top' as const]),
    ...(has('bottom') || suit ? [] : ['bottom' as const]),
    ...(has('shoes') ? [] : ['shoes' as const]),
  ]
}

// The best outfits that also differ from each other. Asking for more keeps the
// first ones the same. The seed decides between equals, so a new day brings new ones.
export function suggestOutfits(garments: Garment[], occasion: Occasion, season: Season, seed: string, count: number): Suggestion[] {
  const all = candidates(garments, occasion, season, seed)
  const best = all.reduce((max, c) => Math.max(max, c.total), 0)
  // Variety may cost a point, not more.
  const pool = all
    .filter((c) => c.total >= Math.max(GOOD_SCORE, best - 1))
    .map((c) => ({ ...c, order: hash(seed + occasion + outfitKey(c.pieces)) }))
    .sort((a, b) => b.total - a.total || a.order - b.order)

  const picked: Suggestion[] = []
  const used = new Map<string, number>()
  while (picked.length < count && pool.length > 0) {
    let at = 0
    let top = -Infinity
    pool.forEach((c, i) => {
      const value = c.total - repetition(c.pieces, used) - LEAN * Math.abs(c.formality - LEANS_TO[occasion])
      if (value > top) [top, at] = [value, i]
    })
    const [{ pieces, total }] = pool.splice(at, 1)
    for (const slot of SLOTS) {
      const id = pieces[slot]
      if (id) used.set(id, (used.get(id) ?? 0) + 1)
    }
    picked.push({ pieces: { ...pieces, ...accessories(pieces, garments, occasion, season, total) }, total })
  }
  return picked
}

// How much of an outfit was already suggested. What is under a pullover hardly shows.
function repetition(pieces: Pieces, used: Map<string, number>): number {
  return SLOTS.reduce((sum, slot) => {
    const times = used.get(pieces[slot] ?? '') ?? 0
    return sum + times * ((slot === 'top' || slot === 'base') && pieces.mid ? 0.25 : slot === 'shoes' ? 0.5 : 1)
  }, 0)
}

function candidates(garments: Garment[], occasion: Occasion, season: Season, seed: string): Candidate[] {
  const [min, max] = ACCEPTS[occasion]
  // Pieces outside the dress code only when a slot has nothing else.
  const choices = (...slots: Slot[]) => {
    const available = slots.flatMap((slot) => choicesFor(slot, garments, false, null))
    const fitting = available.filter((g) => g.formality >= min && g.formality <= max)
    const list = fitting.length > 0 ? fitting : available
    if (list.length <= MAX_PER_SLOT) return list
    return [...list].sort((a, b) => hash(seed + a.id) - hash(seed + b.id)).slice(0, MAX_PER_SLOT)
  }
  const orNone = (list: Garment[]) => [null, ...list]
  const mids = season === 'warm' ? [null] : orNone(choices('mid'))
  const outers = orNone(choices('outer').filter((g) => season !== 'warm' || g.category === 'suit'))
  const tops = choices('top', 'base') // one or the other: layering them is his own touch
  const shoeChoices = choices('shoes')
  const found: Candidate[] = []

  for (const outer of outers) {
    const bottoms = outer?.category === 'suit' ? [null] : choices('bottom')
    for (const mid of mids) {
      if (season === 'cold' && !mid && !outer) continue
      for (const top of tops.length > 0 ? tops : [null]) {
        for (const bottom of bottoms) {
          for (const shoes of shoeChoices) {
            const list = [outer, mid, top, bottom, shoes].filter((g) => g !== null)
            const score = scoreOutfit(
              { outer: outer ?? undefined, mid: mid ?? undefined, ...(top && { [topSlot(top)]: top }), bottom: bottom ?? undefined, shoes },
              occasion,
              season
            )
            if (!score || score.mistake) continue
            const id = (g: Garment | null) => g?.id ?? null
            found.push({
              total: score.total,
              formality: list.reduce((sum, g) => sum + g.formality, 0) / list.length,
              pieces: { ...NO_PIECES, outer: id(outer), mid: id(mid), ...(top && { [topSlot(top)]: top.id }), bottom: id(bottom), shoes: id(shoes) },
            })
          }
        }
      }
    }
  }
  return found
}

const topSlot = (g: Garment) => (g.category === 'shirt' ? 'top' : 'base')

// A belt, and a tie with a suit in the evening, when they cost no points.
function accessories(pieces: Pieces, garments: Garment[], occasion: Occasion, season: Season, total: number): Partial<Pieces> {
  const worn = wearing(pieces, garments)
  const fits = (slot: Slot) =>
    choicesFor(slot, garments, false, null).find(
      (g) => (scoreOutfit({ ...worn, [slot]: g }, occasion, season)?.total ?? 0) >= total
    )?.id ?? null
  return {
    belt: worn.bottom?.category === 'sweatpants' ? null : fits('belt'),
    tie: wearsSuit(worn) && !worn.mid && occasion === 'evening' ? fits('tie') : null,
  }
}

// FNV-1a: small, and the same on every device.
function hash(text: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
  return h >>> 0
}
