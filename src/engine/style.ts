import { SLOTS, wearing } from './outfits'
import type { Pieces } from './outfits'
import { averageFormality } from './score'
import type { Season } from './score'
import { suggestOutfits } from './suggest'
import type { Occasion } from './outfits'
import type { Color, Garment } from './types'

export const STYLES = ['classic', 'minimal', 'smart_casual', 'rugged', 'street', 'sporty'] as const
export type Style = (typeof STYLES)[number]
export const STYLE_LABEL: Record<Style, string> = {
  classic: 'Classic',
  minimal: 'Minimal',
  smart_casual: 'Smart casual',
  rugged: 'Rugged',
  street: 'Streetwear',
  sporty: 'Sporty',
}

export const FITS = ['slim', 'regular', 'loose'] as const
export type Fit = (typeof FITS)[number]
export const FIT_LABEL: Record<Fit, string> = { slim: 'Slim', regular: 'Regular', loose: 'Loose' }

export const BOLDNESS = ['quiet', 'some', 'bold'] as const
export type Boldness = (typeof BOLDNESS)[number]
export const BOLDNESS_LABEL: Record<Boldness, string> = { quiet: 'Keep it neutral', some: 'One accent', bold: 'Bring it on' }

export interface StyleProfile {
  styles: Style[]
  fit: Fit | null
  boldness: Boldness | null
  notes: string // his own words, for the stylist
  liked: string[][] // outfits as lists of garment ids, newest last
  disliked: string[][] // never suggested again
  passed: string[][] // lost to a liked one in the quiz, so only a hint
}

export const NO_STYLE: StyleProfile = { styles: [], fit: null, boldness: null, notes: '', liked: [], disliked: [], passed: [] }

export const MAX_NOTES = 400
const MAX_REMEMBERED = 40

// Reads what the database holds, dropping whatever this version does not know.
export function parseProfile(value: unknown): StyleProfile {
  const v = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>
  const one = <T extends string>(list: readonly T[], x: unknown) => list.find((i) => i === x) ?? null
  const outfits = (x: unknown) =>
    Array.isArray(x) ? x.filter((o): o is string[] => Array.isArray(o) && o.every((id) => typeof id === 'string')) : []
  return {
    styles: STYLES.filter((s) => Array.isArray(v.styles) && v.styles.includes(s)),
    fit: one(FITS, v.fit),
    boldness: one(BOLDNESS, v.boldness),
    notes: typeof v.notes === 'string' ? v.notes.slice(0, MAX_NOTES) : '',
    liked: outfits(v.liked),
    disliked: outfits(v.disliked),
    passed: outfits(v.passed),
  }
}

export const idsOf = (pieces: Pieces): string[] => SLOTS.flatMap((slot) => pieces[slot] ?? [])
const sameOutfit = (a: string[], b: string[]) => a.length === b.length && a.every((id) => b.includes(id))

export function opinionOf(profile: StyleProfile, ids: string[]): 'liked' | 'disliked' | null {
  if (profile.liked.some((o) => sameOutfit(o, ids))) return 'liked'
  return profile.disliked.some((o) => sameOutfit(o, ids)) ? 'disliked' : null
}

// The last opinion counts; null takes it back. Old ones make room for new ones.
export function remember(profile: StyleProfile, ids: string[], opinion: 'liked' | 'disliked' | null): StyleProfile {
  const others = (list: string[][]) => list.filter((o) => !sameOutfit(o, ids))
  const next = { ...profile, liked: others(profile.liked), disliked: others(profile.disliked) }
  if (opinion) next[opinion] = [...next[opinion], ids].slice(-MAX_REMEMBERED)
  return next
}

// Rating a suggestion also makes a profile, so having one does not mean having done the quiz.
export const tookQuiz = (p: StyleProfile | null): p is StyleProfile =>
  p !== null && (p.styles.length > 0 || p.fit !== null || p.boldness !== null || p.notes !== '' || p.passed.length > 0)

// A quiz answer: the chosen outfit is liked, the other passed over. Null is neither.
export function answerPair(profile: StyleProfile, outfits: Pieces[], chosen: Pieces | null): StyleProfile {
  if (!chosen) return outfits.reduce((p, o) => remember(p, idsOf(o), 'disliked'), profile)
  const passed = outfits.filter((o) => o !== chosen).map(idsOf)
  return { ...remember(profile, idsOf(chosen), 'liked'), passed: [...profile.passed, ...passed].slice(-MAX_REMEMBERED) }
}

// ---- Taste ---------------------------------------------------------------------
const EARTHY: readonly Color[] = ['olive', 'khaki', 'brown', 'beige', 'green']
const NEUTRAL: readonly Color[] = ['black', 'charcoal', 'grey', 'light_grey', 'white', 'cream', 'navy', 'beige']
const LOUD: readonly Color[] = ['green', 'burgundy', 'red', 'other']

const FITS_STYLE: Record<Style, (g: Garment) => boolean> = {
  classic: (g) => g.formality >= 4 && g.pattern !== 'print',
  minimal: (g) => NEUTRAL.includes(g.colorMain) && g.pattern === 'solid',
  smart_casual: (g) => g.formality === 3 || g.formality === 4,
  rugged: (g) => EARTHY.includes(g.colorMain) || /combat|field|bomber|denim|tactical|shearling|parka/i.test(`${g.name} ${g.subcategory}`),
  street: (g) => g.category === 'hoodie' || g.pattern === 'print' || /graphic|cargo|bomber|sneaker/i.test(`${g.name} ${g.subcategory}`),
  sporty: (g) => g.formality <= 2,
}

// What can be liked or disliked about an outfit, from single pieces to the whole.
function traits(list: Garment[]): string[] {
  const colors = [...new Set(list.map((g) => g.colorMain))]
  return [
    ...list.map((g) => `piece ${g.id}`),
    ...list.map((g) => `type ${g.category}`),
    ...colors.map((c) => `colour ${c}`),
    `layers ${list.filter((g) => !['shoes', 'belt', 'tie', 'pants', 'sweatpants'].includes(g.category)).length}`,
    `smart ${Math.round(averageFormality(list))}`,
  ]
}

const TASTE_POINTS = 2

// How much an outfit is to his taste, -2 to 2, or -Infinity for one he turned down.
// Null without anything to go by.
export function tasteFrom(profile: StyleProfile | null, garments: Garment[]): ((list: Garment[]) => number) | null {
  if (!profile) return null
  const byId = new Map(garments.map((g) => [g.id, g]))
  const count = (outfits: string[][]) => {
    const counts = new Map<string, number>()
    for (const outfit of outfits) {
      const list = outfit.flatMap((id) => byId.get(id) ?? [])
      if (list.length > 0) for (const t of new Set(traits(list))) counts.set(t, (counts.get(t) ?? 0) + 1)
    }
    return counts
  }
  const liked = count(profile.liked)
  const disliked = count([...profile.disliked, ...profile.passed])
  if (liked.size + disliked.size + profile.styles.length === 0 && profile.boldness === null) return null

  return (list) => {
    if (opinionOf(profile, list.map((g) => g.id)) === 'disliked') return -Infinity
    // The 2 keeps a single answer from deciding much.
    const learned = traits(list).map((t) => {
      const [yes, no] = [liked.get(t) ?? 0, disliked.get(t) ?? 0]
      return (yes - no) / (yes + no + 2)
    })
    const average = learned.reduce((a, b) => a + b, 0) / learned.length
    const share = (test: (g: Garment) => boolean) => list.filter(test).length / list.length
    const styled = profile.styles.length > 0 ? share((g) => profile.styles.some((s) => FITS_STYLE[s](g))) - 0.5 : 0
    const loud = share((g) => LOUD.includes(g.colorMain) || g.pattern !== 'solid')
    const daring = profile.boldness === 'quiet' ? -loud : profile.boldness === 'bold' ? loud : 0
    return Math.max(-1, Math.min(1, 1.5 * average + 0.8 * styled + 0.8 * daring)) * TASTE_POINTS
  }
}

// ---- Quiz ----------------------------------------------------------------------
// Both outfits of a pair are for the same occasion, so the answer is about style.
const QUIZ: readonly Occasion[] = ['casual', 'evening', 'office', 'casual', 'evening', 'office', 'casual', 'evening', 'office', 'casual']
export const QUIZ_LENGTH = QUIZ.length

export interface QuizPair {
  occasion: Occasion
  outfits: [Pieces, Pieces]
}

// Two good outfits that differ as much as possible, or null when there are none.
export function quizPair(garments: Garment[], round: number, today: Season, seed: string): QuizPair | null {
  const occasion = QUIZ[round]
  const season = round % 2 === 0 ? today : 'mild'
  const [first, ...rest] = suggestOutfits(garments, occasion, season, `${seed} ${round}`, 8)
  if (!first) return null
  const formality = (p: Pieces) => averageFormality(Object.values(wearing(p, garments)))
  const contrast = (p: Pieces) =>
    SLOTS.filter((slot) => p[slot] !== first.pieces[slot]).length + 2 * Math.abs(formality(p) - formality(first.pieces))
  const other = rest.sort((a, b) => contrast(b.pieces) - contrast(a.pieces))[0]
  return other ? { occasion, outfits: [first.pieces, other.pieces] } : null
}
