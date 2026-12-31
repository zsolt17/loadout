import { useEffect, useMemo, useState } from 'react'
import { garmentTitle } from '../engine/garments'
import { NO_PIECES, OCCASIONS, OCCASION_LABEL, SLOTS, SLOT_LABEL, outfitKey, wearing } from '../engine/outfits'
import type { Occasion, Outfit } from '../engine/outfits'
import { SEASONS, SEASON_LABEL, seasonOf } from '../engine/score'
import { GOOD_SCORE, suggestOutfits, unavailable } from '../engine/suggest'
import type { Suggestion } from '../engine/suggest'
import { FlatLay } from './FlatLay'
import { Choice } from './GarmentFields'
import { OutfitBuilder } from './OutfitBuilder'
import type { GarmentsState } from './Wardrobe'
import { ErrorNotice, Loading, Placeholder } from './components'
import { C, btnSecondary } from './theme'

const PER_ROUND = 3

interface Props {
  garments: GarmentsState
  onRetryGarments: () => void
  unsaved: boolean
  onDirtyChange: (dirty: boolean) => void
  onSaved: () => void
}

export function Suggest({ garments, onRetryGarments, unsaved, onDirtyChange, onSaved }: Props) {
  const [occasion, setOccasion] = useState<Occasion | null>(null)
  const [season, setSeason] = useState(() => seasonOf(new Date()))
  const [day] = useState(() => new Date().toDateString())
  const [round, setRound] = useState(0)
  const [opened, setOpened] = useState<Outfit | null>(null)

  const list = useMemo(() => (garments.status === 'ready' ? garments.garments : []), [garments])
  // One more than shown, to know whether another round has anything to offer.
  const found = useMemo(
    () => (occasion ? suggestOutfits(list, occasion, season, day, (round + 1) * PER_ROUND + 1) : []),
    [list, occasion, season, day, round]
  )

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [opened, round])

  if (garments.status === 'error') return <ErrorNotice error={garments.error} onRetry={onRetryGarments} />
  if (garments.status === 'loading') return <Loading />

  if (opened) {
    return (
      <OutfitBuilder
        garments={list}
        saved={null}
        start={opened}
        startSeason={season}
        onDirtyChange={onDirtyChange}
        onSaved={onSaved}
        onDeleted={() => setOpened(null)}
        onClose={() => {
          if (!unsaved || window.confirm('Discard your changes?')) setOpened(null)
        }}
      />
    )
  }

  const missing = unavailable(list)
  const shown = found.slice(round * PER_ROUND, (round + 1) * PER_ROUND)
  const hasMore = found.length > (round + 1) * PER_ROUND

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Choice
        label="What for?"
        values={OCCASIONS}
        labels={OCCASION_LABEL}
        value={occasion}
        onChange={(v) => {
          setOccasion(v)
          setRound(0)
        }}
      />
      <Choice
        label="Weather"
        values={SEASONS}
        labels={SEASON_LABEL}
        value={season}
        onChange={(v) => {
          setSeason(v)
          setRound(0)
        }}
      />
      {missing.length > 0 ? (
        <Placeholder>Nothing available for: {missing.map((slot) => SLOT_LABEL[slot].toLowerCase()).join(', ')}</Placeholder>
      ) : occasion === null ? (
        <Placeholder>Choose an occasion to get three outfits</Placeholder>
      ) : shown.length === 0 ? (
        <Placeholder>No available pieces make an outfit that scores {GOOD_SCORE} or more here</Placeholder>
      ) : (
        <>
          <ul style={{ listStyle: 'none', display: 'grid', gap: 14 }}>
            {shown.map((s) => (
              <SuggestionCard
                key={outfitKey(s.pieces)}
                suggestion={s}
                worn={wearing(s.pieces, list)}
                onOpen={() => setOpened({ id: crypto.randomUUID(), name: null, occasion, pieces: { ...NO_PIECES, ...s.pieces } })}
              />
            ))}
          </ul>
          {(hasMore || round > 0) && (
            <button style={btnSecondary} onClick={() => setRound(hasMore ? round + 1 : 0)}>
              {hasMore ? 'Show three more' : 'Back to the first three'}
            </button>
          )}
        </>
      )}
    </div>
  )
}

function SuggestionCard({ suggestion, worn, onOpen }: {
  suggestion: Suggestion
  worn: ReturnType<typeof wearing>
  onOpen: () => void
}) {
  return (
    <li>
      <button
        onClick={onOpen}
        style={{ display: 'flex', gap: 14, width: '100%', background: 'transparent', border: 'none', color: C.text, textAlign: 'left', cursor: 'pointer' }}
      >
        <div style={{ flex: '0 0 48%', aspectRatio: '4 / 5' }}>
          <FlatLay worn={worn} />
        </div>
        <div style={{ minWidth: 0, display: 'grid', gap: 4, alignContent: 'start', overflowWrap: 'anywhere' }}>
          <span style={{ fontSize: 17, fontWeight: 600 }}>{suggestion.total} / 10</span>
          {SLOTS.map((slot) => {
            const garment = worn[slot]
            return garment && <span key={slot} style={{ fontSize: 14, color: C.muted }}>{garmentTitle(garment)}</span>
          })}
        </div>
      </button>
    </li>
  )
}
