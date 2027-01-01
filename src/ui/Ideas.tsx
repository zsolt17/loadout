import { useMemo } from 'react'
import type { ReactNode } from 'react'
import { garmentTitle } from '../engine/garments'
import { OCCASION_RULES } from '../engine/occasions'
import { NEED_LABEL, outfitKey, wearing } from '../engine/outfits'
import type { Occasion, Pieces } from '../engine/outfits'
import type { Season } from '../engine/score'
import { tasteFrom } from '../engine/style'
import type { StyleProfile } from '../engine/style'
import { GOOD_SCORE, suggestOutfits, unavailable } from '../engine/suggest'
import type { Garment } from '../engine/types'
import { SuggestionCard } from './OutfitCards'
import { Placeholder } from './components'
import { C } from './theme'

const IDEAS = 6

// The free suggestions: the same all day, new ones tomorrow. With `around`, all have that garment.
export function Ideas({ garments, occasion, season, day, profile, around, onOpen, rating }: {
  garments: Garment[]
  occasion: Occasion
  season: Season
  day: string
  profile: StyleProfile | null
  around: Garment | null
  onOpen: (pieces: Pieces) => void
  rating: (pieces: Pieces) => ReactNode
}) {
  const ideas = useMemo(
    () => suggestOutfits(garments, occasion, season, day, IDEAS, tasteFrom(profile, garments), around),
    [garments, occasion, season, day, profile, around]
  )
  const missing = unavailable(garments)
  if (missing.length > 0) {
    return <Placeholder>Nothing in your wardrobe for: {missing.map((need) => NEED_LABEL[need]).join(', ')}</Placeholder>
  }
  if (ideas.length === 0) {
    return (
      <p style={{ color: C.muted }}>
        {around
          ? `No outfit with ${garmentTitle(around)} scores ${GOOD_SCORE} or more here. Try another occasion or other weather.`
          : `No pieces make an outfit that scores ${GOOD_SCORE} or more here.`}
      </p>
    )
  }
  // Said once above the list when none of them has it, such as a suit.
  const { wants, phrase } = OCCASION_RULES[occasion]
  const unmet = wants && ideas.every((s) => wants.cost(wearing(s.pieces, garments)) > 0) ? wants.text : null

  return (
    <>
      {unmet && <p style={{ color: C.muted, fontSize: 14 }}>{unmet}. These are the closest you have.</p>}
      <ul style={{ listStyle: 'none', display: 'grid', gap: 14 }}>
        {ideas.map((s) => (
          <SuggestionCard
            key={outfitKey(s.pieces)}
            suggestion={s}
            worn={wearing(s.pieces, garments)}
            onOpen={() => onOpen(s.pieces)}
            rating={rating(s.pieces)}
          />
        ))}
      </ul>
      {ideas.length < IDEAS && (
        <p style={{ color: C.muted, fontSize: 14 }}>No other clearly different outfits for this. More pieces for {phrase} would give more.</p>
      )}
    </>
  )
}
