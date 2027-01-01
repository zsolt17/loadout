import { useState } from 'react'
import type { ReactNode } from 'react'
import { OCCASIONS, OCCASION_EXAMPLES, OCCASION_LABEL } from '../engine/outfits'
import type { Occasion } from '../engine/outfits'
import { C, btnSecondary } from './theme'

const ICONS: Record<Occasion, ReactNode> = {
  // cup
  casual: <path d="M5 9h11v5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M4 21h13M8.5 3v3M12.5 3v3" />,
  // desk screen
  office: <path d="M4 4h16v11H4zM12 15v5M8 20h8" />,
  // moon
  evening: <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4 6.8 6.8 0 0 0 20 14.5z" />,
  // crown
  formal: <path d="M4 7l4 4 4-6 4 6 4-4-1.5 10h-13zM5.5 20.5h13" />,
  // dumbbell
  workout: <path d="M7 6v12M17 6v12M4 9v6M20 9v6M7 12h10" />,
}

export function OccasionIcon({ occasion, active }: { occasion: Occasion; active?: boolean }) {
  return (
    <span
      style={{
        flexShrink: 0,
        display: 'grid',
        placeItems: 'center',
        width: 40,
        height: 40,
        borderRadius: 10,
        background: active ? C.olive : C.soft,
        color: active ? C.onOlive : C.olive,
      }}
    >
      <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {ICONS[occasion]}
      </svg>
    </span>
  )
}

export function OccasionPicker({ value, onChoose }: { value: Occasion | null; onChoose: (occasion: Occasion) => void }) {
  return (
    <div role="group" aria-label="Occasion" style={{ display: 'grid', gap: 10 }}>
      {OCCASIONS.map((o) => {
        const selected = o === value
        return (
          <button
            key={o}
            type="button"
            aria-pressed={selected}
            onClick={() => onChoose(o)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              minHeight: 64,
              padding: '10px 14px 10px 10px',
              background: C.surface,
              color: C.text,
              border: `1px solid ${selected ? C.olive : C.border}`,
              borderRadius: 14,
              fontSize: 16,
              fontWeight: 600,
              lineHeight: 1.25,
              textAlign: 'left',
              cursor: 'pointer',
            }}
          >
            <OccasionIcon occasion={o} active={selected} />
            <span>
              {OCCASION_LABEL[o]}
              <span style={{ display: 'block', marginTop: 2, color: C.muted, fontSize: 14, fontWeight: 400 }}>{OCCASION_EXAMPLES[o]}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

// The chosen occasion in one line, or all of them to choose from. What depends on the
// choice is passed as children, out of the way while choosing.
export function OccasionChoice({ value, onChoose, children }: { value: Occasion | null; onChoose: (occasion: Occasion) => void; children: ReactNode }) {
  const [choosing, setChoosing] = useState(false)
  if (value === null || choosing) {
    return (
      <>
        <h2 style={{ fontSize: 18, fontWeight: 600 }}>What's it for?</h2>
        <OccasionPicker
          value={value}
          onChoose={(v) => {
            onChoose(v)
            setChoosing(false)
            window.scrollTo(0, 0)
          }}
        />
      </>
    )
  }
  return (
    <>
      <button
        onClick={() => setChoosing(true)}
        style={{ ...btnSecondary, display: 'flex', alignItems: 'center', gap: 12, minHeight: 60, padding: '8px 14px 8px 10px', background: C.surface }}
      >
        <OccasionIcon occasion={value} active />
        <span style={{ flex: 1, textAlign: 'left' }}>{OCCASION_LABEL[value]}</span>
        <span style={{ color: C.muted, fontSize: 14, fontWeight: 400 }}>Change</span>
      </button>
      {children}
    </>
  )
}
