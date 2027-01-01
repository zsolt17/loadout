import type { CSSProperties } from 'react'
import { NEED_LABEL } from '../engine/outfits'
import type { Need } from '../engine/outfits'
import { MAX_SCORE, SEASONS, SEASON_LABEL, swapText } from '../engine/score'
import type { Change, Missing, Score, Season, Upgrade } from '../engine/score'
import { Choice } from './GarmentFields'
import { C, btnSecondary, lbl } from './theme'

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

// Right below the outfit: what to change to score higher, and why that helps.
export function NextStep({ score, options, missing, onApply }: {
  score: Score
  options: Upgrade[]
  missing: Missing | null
  onApply: (changes: Change[]) => void
}) {
  if (score.total === MAX_SCORE) return <p style={{ color: C.muted, fontSize: 14 }}>A full 10. Nothing left to improve.</p>
  return (
    <div role="group" aria-label="Next step">
      <div style={lbl}>{options.length > 1 ? 'Next step, choose one' : 'Next step'}</div>
      {options.length === 0 && (
        <p style={{ fontSize: 14 }}>
          {missing
            ? `Nothing in your wardrobe improves this one. What would help: ${missing.name} (${missing.total} / 10).`
            : 'One or two changes are not enough here. Suggest has complete outfits for this weather.'}
        </p>
      )}
      <div style={{ display: 'grid', gap: 8 }}>
        {options.map(({ changes, total, why }) => (
          <button
            key={changes.map((c) => c.slot + (c.to?.id ?? '')).join()}
            type="button"
            onClick={() => onApply(changes)}
            style={{ ...btnSecondary, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, width: '100%', padding: '10px 12px', textAlign: 'left', fontSize: 15 }}
          >
            <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              {changes.map((c) => (
                <span key={c.slot} style={{ display: 'block' }}>
                  {swapText(c)}
                </span>
              ))}
              <span style={{ display: 'block', color: C.muted, fontSize: 14, fontWeight: 400 }}>{why}</span>
            </span>
            <span style={{ flexShrink: 0 }}>{total} / 10</span>
          </button>
        ))}
      </div>
    </div>
  )
}

// Takes the place of the flat lay while open, so it needs no scrolling about.
export function ScorePanel({ score, season, onSeason }: {
  score: Score
  season: Season
  onSeason: (season: Season) => void
}) {
  return (
    <div style={{ height: '100%', overflowY: 'auto', background: C.surface, borderRadius: 12, padding: 12, display: 'grid', gap: 10, alignContent: 'start' }}>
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
      <Choice label="Weather" values={SEASONS} labels={SEASON_LABEL} value={season} onChange={onSeason} />
    </div>
  )
}
