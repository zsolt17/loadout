import { SLOTS } from './outfits'
import type { Occasion, Wearing } from './outfits'

export interface OccasionRule {
  phrase: string // as in "Right for ..."
  accepts: readonly [number, number] // formality of every piece, from 1 sporty to 5 formal
  leansTo: number // the average formality that suits it best
  wants?: { cost: (worn: Wearing) => number; text: string } // no cost when it is met
}

const somePiece = (worn: Wearing, formality: number) => SLOTS.some((slot) => (worn[slot]?.formality ?? 0) >= formality)

export const OCCASION_RULES: Record<Occasion, OccasionRule> = {
  casual: { phrase: 'a casual day', accepts: [2, 4], leansTo: 3 },
  office: { phrase: 'smart casual', accepts: [3, 4], leansTo: 3.5 },
  evening: {
    phrase: 'a dressed-up evening',
    accepts: [3, 5],
    leansTo: 4.5,
    wants: { cost: (w) => (somePiece(w, 4) ? 0 : 1), text: 'A dressed-up evening needs at least one smart piece' },
  },
  formal: {
    phrase: 'a formal occasion',
    accepts: [4, 5],
    leansTo: 5,
    // A smart jacket is not enough, but better than none.
    wants: {
      cost: (w) => (w.outer?.category === 'suit' ? 0 : (w.outer?.formality ?? 0) >= 4 ? 1 : 2),
      text: 'A formal occasion calls for a suit',
    },
  },
  workout: { phrase: 'an active day', accepts: [1, 3], leansTo: 1.5 },
}
