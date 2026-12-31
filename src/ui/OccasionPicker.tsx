import type { ReactNode } from 'react'
import { OCCASIONS, OCCASION_LABEL } from '../engine/outfits'
import type { Occasion } from '../engine/outfits'
import { C } from './theme'

const ICONS: Record<Occasion, ReactNode> = {
  // cup
  casual: <path d="M5 9h11v5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M4 21h13M8.5 3v3M12.5 3v3" />,
  // desk screen
  office: <path d="M4 4h16v11H4zM12 15v5M8 20h8" />,
  // briefcase
  meeting: <path d="M3 8h18v11H3zM9 8V5h6v3M3 13h18M12 12v2" />,
  // heart
  date: <path d="M12 20S4 15 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15 12 20 12 20z" />,
  // moon
  evening: <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4 6.8 6.8 0 0 0 20 14.5z" />,
  // crown
  formal: <path d="M4 7l4 4 4-6 4 6 4-4-1.5 10h-13zM5.5 20.5h13" />,
  // two rings
  wedding: (
    <>
      <circle cx="9" cy="14" r="5.5" />
      <circle cx="15" cy="14" r="5.5" />
      <path d="M7.5 5h3L9 8z" />
    </>
  ),
  // dumbbell
  workout: <path d="M7 6v12M17 6v12M4 9v6M20 9v6M7 12h10" />,
  // suitcase
  travel: <path d="M6 8h12v12H6zM9.5 8V3h5v5M10 12v4M14 12v4" />,
  // music
  festival: (
    <>
      <path d="M9 18V6l11-2v12" />
      <circle cx="6.5" cy="18" r="2.5" />
      <circle cx="17.5" cy="16" r="2.5" />
    </>
  ),
  // sun over water
  beach: <path d="M7 14a5 5 0 0 1 10 0M12 4v2M4.5 7.5L6 9M19.5 7.5L18 9M3 17h18M6 20.5h12" />,
  // snowflake
  outdoor: <path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5" />,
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
    <div role="group" aria-label="Occasion" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10 }}>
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
              gap: 10,
              minHeight: 64,
              padding: '8px 10px',
              background: C.surface,
              color: C.text,
              border: `1px solid ${selected ? C.olive : C.border}`,
              borderRadius: 14,
              fontSize: 15,
              fontWeight: 600,
              lineHeight: 1.25,
              textAlign: 'left',
              cursor: 'pointer',
            }}
          >
            <OccasionIcon occasion={o} active={selected} />
            {OCCASION_LABEL[o]}
          </button>
        )
      })}
    </div>
  )
}
