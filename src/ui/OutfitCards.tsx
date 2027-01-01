import type { ReactNode } from 'react'
import { garmentTitle } from '../engine/garments'
import { SLOTS } from '../engine/outfits'
import type { wearing } from '../engine/outfits'
import type { Look } from '../engine/stylist'
import type { Suggestion } from '../engine/suggest'
import { FlatLay } from './FlatLay'
import { C, btnSecondary } from './theme'

export function Rating({ value, onRate }: { value: 'liked' | 'disliked' | null; onRate: (value: 'liked' | 'disliked') => void }) {
  return (
    <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
      {(['liked', 'disliked'] as const).map((v) => (
        <button
          key={v}
          aria-pressed={value === v}
          onClick={() => onRate(v)}
          style={{ ...btnSecondary, flex: 1, padding: '0 10px', fontSize: 14, fontWeight: 500, ...(value === v && { background: C.soft, border: `1px solid ${C.olive}` }) }}
        >
          {v === 'liked' ? 'More like this' : 'Not for me'}
        </button>
      ))}
    </div>
  )
}

export function LookCard({ look, worn, onOpen, onRemove, rating }: { look: Look; worn: ReturnType<typeof wearing>; onOpen: () => void; onRemove: () => void; rating: ReactNode }) {
  return (
    <li>
      <button
        onClick={onOpen}
        style={{ display: 'block', width: '100%', background: 'transparent', border: 'none', color: C.text, textAlign: 'left', cursor: 'pointer', overflowWrap: 'anywhere' }}
      >
        <div style={{ aspectRatio: '1 / 1', marginBottom: 10 }}>
          <FlatLay worn={worn} />
        </div>
        <span style={{ display: 'block', fontSize: 17, fontWeight: 600 }}>{look.name}</span>
        <span style={{ display: 'block', fontSize: 15, marginTop: 4 }}>{look.why}</span>
        <span style={{ display: 'block', fontSize: 15, marginTop: 6, color: C.muted }}>How to wear it: {look.tip}</span>
      </button>
      {rating}
      <button onClick={onRemove} style={{ ...btnSecondary, width: '100%', marginTop: 8, fontSize: 14, fontWeight: 500, color: C.muted }}>
        Remove outfit
      </button>
    </li>
  )
}

export function SuggestionCard({ suggestion, worn, onOpen, rating }: {
  suggestion: Suggestion
  worn: ReturnType<typeof wearing>
  onOpen: () => void
  rating: ReactNode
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
      {rating}
    </li>
  )
}
