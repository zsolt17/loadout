import { SLOTS } from './outfits'
import type { Occasion, Wearing } from './outfits'
import type { Season } from './score'

export interface OccasionRule {
  phrase: string // as in "Right for ..."
  accepts: readonly [number, number] // formality of every piece, from 1 sporty to 5 formal
  leansTo: number // the average formality that suits it best
  season?: Season // the occasion decides the weather
  wants?: { met: (worn: Wearing) => boolean; text: string; cost: number }
}

const somePiece = (worn: Wearing, formality: number) => SLOTS.some((slot) => (worn[slot]?.formality ?? 0) >= formality)

export const OCCASION_RULES: Record<Occasion, OccasionRule> = {
  casual: { phrase: 'a casual outing', accepts: [2, 4], leansTo: 3 },
  office: { phrase: 'the office', accepts: [3, 4], leansTo: 3.5 },
  meeting: { phrase: 'a business meeting', accepts: [4, 5], leansTo: 4 },
  date: {
    phrase: 'date night',
    accepts: [3, 4],
    leansTo: 4,
    wants: { met: (w) => somePiece(w, 4), text: 'Date night needs at least one smart piece', cost: 1 },
  },
  evening: {
    phrase: 'an evening out',
    accepts: [3, 5],
    leansTo: 4.5,
    wants: { met: (w) => somePiece(w, 4), text: 'An evening out needs at least one smart piece', cost: 1 },
  },
  formal: {
    phrase: 'a formal occasion',
    accepts: [4, 5],
    leansTo: 5,
    wants: { met: (w) => w.outer?.category === 'suit', text: 'A formal occasion calls for a suit', cost: 2 },
  },
  wedding: {
    phrase: 'a wedding',
    accepts: [4, 5],
    leansTo: 5,
    wants: { met: (w) => (w.outer?.formality ?? 0) >= 4, text: 'A wedding calls for a suit or a smart jacket', cost: 2 },
  },
  workout: {
    phrase: 'a workout',
    accepts: [1, 2],
    leansTo: 1,
    wants: { met: (w) => w.outer?.warmth !== 'winter', text: 'A winter jacket is too heavy for a workout', cost: 1 },
  },
  travel: { phrase: 'travel', accepts: [1, 4], leansTo: 2.5 },
  festival: { phrase: 'a festival', accepts: [2, 3], leansTo: 2.5 },
  beach: {
    phrase: 'the beach',
    accepts: [1, 3],
    leansTo: 1.5,
    season: 'warm',
    wants: { met: (w) => !w.mid && !w.outer, text: 'The beach needs no extra layer', cost: 1 },
  },
  outdoor: {
    phrase: 'winter outdoors',
    accepts: [1, 4],
    leansTo: 2.5,
    season: 'cold',
    wants: { met: (w) => w.outer?.warmth === 'winter', text: 'Winter outdoors calls for a winter jacket', cost: 1 },
  },
}

export const weatherFor = (occasion: Occasion | null, season: Season): Season =>
  (occasion && OCCASION_RULES[occasion].season) ?? season
