import { useState } from 'react'
import type { ReactNode } from 'react'
import { CATEGORY_GROUP, COLOR_LABEL, FORMALITIES, FORMALITY_LABEL, garmentTitle } from '../engine/garments'
import type { LoadError } from '../engine/load-error'
import type { Category, Garment } from '../engine/types'
import { NO_FILTERS, categoriesIn, colorsIn, filterGarments } from '../engine/wardrobe'
import type { Filters } from '../engine/wardrobe'
import { Choice } from './GarmentFields'
import { Center, ErrorNotice, Loading, Placeholder } from './components'
import { C, SWATCH, btnPrimary, btnSecondary, cardStyle, cutoutStyle } from './theme'

export type GarmentsState =
  | { status: 'loading' }
  | { status: 'error'; error: LoadError }
  | { status: 'ready'; garments: Garment[] }

interface Props {
  state: GarmentsState
  filters: Filters
  setFilters: (filters: Filters) => void
  onRetry: () => void
  onAdd: () => void
  intake: ReactNode // progress of garments being added
  onOpen: (id: string) => void
}

export function Wardrobe({ state, onRetry, onAdd, intake, ...rest }: Props) {
  return (
    // Room at the end, so the round button never covers the last garment.
    <div style={{ paddingBottom: 72 }}>
      {intake}
      {state.status === 'loading' && <Loading />}
      {state.status === 'error' && <ErrorNotice error={state.error} onRetry={onRetry} />}
      {state.status === 'ready' &&
        (state.garments.length > 0 ? (
          <Grid garments={state.garments} {...rest} />
        ) : (
          <Placeholder>Nothing here yet. Add your first garment with the round button.</Placeholder>
        ))}
      <AddButton onClick={onAdd} />
    </div>
  )
}

// Stays put while the wardrobe scrolls, just above the bottom nav (60px + inset).
function AddButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-label="Add garment"
      style={{
        ...btnPrimary,
        position: 'fixed',
        left: 'max(16px, calc(50% - 304px))',
        bottom: 'calc(76px + env(safe-area-inset-bottom))',
        zIndex: 9,
        display: 'grid',
        placeItems: 'center',
        width: 60,
        height: 60,
        padding: 0,
        borderRadius: '50%',
        boxShadow: '0 3px 14px rgba(22, 24, 20, 0.35)',
      }}
    >
      <svg width={28} height={28} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden="true">
        <path d="M12 5v14M5 12h14" />
      </svg>
    </button>
  )
}

function Grid({ garments, filters, setFilters, onOpen }: Pick<Props, 'filters' | 'setFilters' | 'onOpen'> & { garments: Garment[] }) {
  const filtering = filters.color !== null || filters.formality !== null
  const [showFilters, setShowFilters] = useState(filtering)
  const shown = filterGarments(garments, filters)

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div
        style={{
          position: 'sticky',
          top: 'calc(53px + env(safe-area-inset-top))',
          zIndex: 5,
          display: 'flex',
          gap: 8,
          margin: '-16px -16px 0',
          padding: '10px 16px',
          minWidth: 0,
          background: C.bg,
        }}
      >
        <TypeChips garments={garments} value={filters.category} onChange={(category) => setFilters({ ...filters, category })} />
        <button
          aria-label={filtering ? 'Filter, on' : 'Filter'}
          aria-expanded={showFilters}
          onClick={() => setShowFilters(!showFilters)}
          style={{
            ...btnSecondary,
            flexShrink: 0,
            display: 'grid',
            placeItems: 'center',
            width: 44,
            padding: 0,
            ...(filtering && { background: C.soft, color: C.olive, border: `1px solid ${C.olive}` }),
          }}
        >
          <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden="true">
            <path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
            <circle cx="16" cy="7" r="2.5" />
            <circle cx="8" cy="17" r="2.5" />
          </svg>
        </button>
      </div>
      {showFilters && (
        <div style={{ ...cardStyle, display: 'grid', gap: 16 }}>
          <Choice
            label="Colour"
            values={colorsIn(garments)}
            labels={COLOR_LABEL}
            swatches={SWATCH}
            value={filters.color}
            onChange={(color) => setFilters({ ...filters, color: color === filters.color ? null : color })}
          />
          <Choice
            label="Formality"
            values={FORMALITIES}
            labels={FORMALITY_LABEL}
            value={filters.formality}
            onChange={(formality) => setFilters({ ...filters, formality: formality === filters.formality ? null : formality })}
          />
          <button disabled={!filtering} style={btnSecondary} onClick={() => setFilters({ ...NO_FILTERS, category: filters.category })}>
            Clear colour and formality
          </button>
        </div>
      )}

      {shown.length === 0 && (
        <Center>
          <p style={{ color: C.muted }}>Nothing matches this filter.</p>
          <button style={btnSecondary} onClick={() => setFilters(NO_FILTERS)}>
            Show all
          </button>
        </Center>
      )}
      <ul style={{ listStyle: 'none', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: '20px 10px' }}>
        {shown.map((g) => (
          <li key={g.id} style={{ minWidth: 0 }}>
            <Tile garment={g} onOpen={() => onOpen(g.id)} />
          </li>
        ))}
      </ul>
    </div>
  )
}

// One row to swipe through, however many types there are.
function TypeChips({ garments, value, onChange }: {
  garments: Garment[]
  value: Category | null
  onChange: (category: Category | null) => void
}) {
  const count = (c: Category) => garments.filter((g) => g.category === c).length
  const chips = [
    { key: null, label: 'All', n: garments.length },
    ...categoriesIn(garments).map((c) => ({ key: c, label: CATEGORY_GROUP[c], n: count(c) })),
  ]
  return (
    <div role="group" aria-label="Type" className="chips" style={{ flex: 1, minWidth: 0, display: 'flex', gap: 8, overflowX: 'auto' }}>
      {chips.map(({ key, label, n }) => {
        const selected = key === value
        return (
          <button
            key={label}
            aria-pressed={selected}
            onClick={() => {
              onChange(key)
              window.scrollTo(0, 0)
            }}
            style={{
              ...btnSecondary,
              flexShrink: 0,
              padding: '0 14px',
              borderRadius: 22,
              fontSize: 15,
              fontWeight: 500,
              ...(selected && { background: C.olive, color: C.onOlive, border: `1px solid ${C.olive}` }),
            }}
          >
            {label} <span style={{ opacity: 0.7 }}>{n}</span>
          </button>
        )
      })}
    </div>
  )
}

function Tile({ garment, onOpen }: { garment: Garment; onOpen: () => void }) {
  const details = [COLOR_LABEL[garment.colorMain].toLowerCase(), garment.brand].filter(Boolean).join(' · ')
  return (
    <button
      onClick={onOpen}
      style={{ display: 'block', width: '100%', background: 'transparent', border: 'none', color: C.text, textAlign: 'left', cursor: 'pointer' }}
    >
      <span style={{ display: 'block', aspectRatio: '4 / 5', background: C.picture, borderRadius: 14, padding: '12%' }}>
        {garment.pictureUrl && <img src={garment.pictureUrl} alt="" loading="lazy" style={cutoutStyle} />}
      </span>
      <span
        style={{
          display: '-webkit-box',
          WebkitBoxOrient: 'vertical',
          WebkitLineClamp: 2,
          overflow: 'hidden',
          overflowWrap: 'anywhere',
          marginTop: 8,
          fontSize: 14,
          lineHeight: 1.3,
          fontWeight: 600,
        }}
      >
        {garmentTitle(garment)}
      </span>
      <span style={{ display: 'block', marginTop: 2, fontSize: 13, lineHeight: 1.3, color: C.muted, overflowWrap: 'anywhere' }}>{details}</span>
    </button>
  )
}
