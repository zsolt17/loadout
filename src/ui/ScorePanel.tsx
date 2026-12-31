import type { CSSProperties } from 'react'
import { NEED_LABEL } from '../engine/outfits'
import type { Need } from '../engine/outfits'
import { SEASONS, SEASON_LABEL, swapText } from '../engine/score'
import type { Missing, Score, Season, Swap } from '../engine/score'
import { Choice } from './GarmentFields'
import { C, btnPrimary, btnSecondary } from './theme'

const scoreColor = (score: Score) => (score.mistake ? C.error : C.text)

// Always in view under the outfit. Shows what is missing until there is a score.
export function ScoreBar({ score, missing, open, onToggle }: {
  score: Score | null
  missing: Need[]
  open: boolean
  onToggle: () => void
}) {
  const bar: CSSProperties = { marginTop: 8, minHeight: 44, display: 'flex', alignItems: 'center' }
  if (!score) {
    return (
      <p role="status" style={{ ...bar, color: C.muted, fontSize: 14 }}>
        For a score, add: {missing.map((need) => NEED_LABEL[need]).join(', ')}
      </p>
    )
  }
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onToggle}
      style={{ ...btnSecondary, ...bar, justifyContent: 'space-between', width: '100%', padding: '0 12px' }}
    >
      <span role="status" style={{ color: scoreColor(score) }}>
        {score.total} / 10
      </span>
      <span style={{ color: C.muted, fontSize: 14, fontWeight: 400 }}>{open ? 'Back to outfit' : 'Why?'}</span>
    </button>
  )
}

// Takes the place of the flat lay while open, so it needs no scrolling about.
export function ScorePanel({ score, swap, missing, season, onSeason, onSwap }: {
  score: Score
  swap: Swap | null
  missing: Missing | null
  season: Season | null // null when the occasion decides the weather
  onSeason: (season: Season) => void
  onSwap: (swap: Swap) => void
}) {
  return (
    <div style={{ height: '100%', overflowY: 'auto', background: C.surface, borderRadius: 12, padding: 12, display: 'grid', gap: 10, alignContent: 'start' }}>
      {swap && (
        <button type="button" onClick={() => onSwap(swap)} style={{ ...btnPrimary, padding: '8px 12px', fontSize: 15 }}>
          {swapText(swap)}: {swap.total} / 10
        </button>
      )}
      {!swap && missing && (
        <p style={{ fontSize: 14 }}>
          Nothing in your wardrobe fixes this. Missing: {missing.name} ({missing.total} / 10)
        </p>
      )}
      {score.parts.map((part) => (
        <div key={part.label}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 15, fontWeight: 600 }}>
            <span>{part.label}</span>
            <span>
              {part.points} / {part.max}
            </span>
          </div>
          {part.reasons.map((reason) => (
            <p key={reason} style={{ color: part.points < part.max ? C.text : C.muted, fontSize: 14, overflowWrap: 'anywhere' }}>
              {reason}
            </p>
          ))}
        </div>
      ))}
      {score.mistake && <p style={{ color: C.error, fontSize: 14 }}>A clear mistake limits the score to 5.</p>}
      {season && <Choice label="Weather" values={SEASONS} labels={SEASON_LABEL} value={season} onChange={onSeason} />}
    </div>
  )
}
