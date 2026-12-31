import { useState } from 'react'
import { setStatus } from '../data/repository'
import { CATEGORY_GROUP, COLOR_LABEL, FORMALITIES, FORMALITY_LABEL, garmentTitle } from '../engine/garments'
import { describeLoadError } from '../engine/load-error'
import type { LoadError } from '../engine/load-error'
import type { Garment } from '../engine/types'
import { NO_FILTERS, colorsIn, filterGarments, groupByCategory, onShelf } from '../engine/wardrobe'
import type { Filters, Shelf } from '../engine/wardrobe'
import { Choice, ErrorText } from './GarmentFields'
import { Center, ErrorNotice, Loading, Placeholder } from './components'
import { C, SWATCH, btnPrimary, btnSecondary, cardStyle } from './theme'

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
  onOpen: (id: string) => void
  onChanged: (ids: string[], change: Partial<Garment>) => void
}

const SHELVES: readonly Shelf[] = ['owned', 'wash', 'wishlist', 'retired']
const SHELF_LABEL: Record<Shelf, string> = { owned: 'Owned', wash: 'In the wash', wishlist: 'Wishlist', retired: 'Retired' }

export function Wardrobe({ state, onRetry, onAdd, ...rest }: Props) {
  if (state.status === 'loading') return <Loading />
  if (state.status === 'error') return <ErrorNotice error={state.error} onRetry={onRetry} />
  if (state.garments.length > 0) return <Shelves garments={state.garments} onAdd={onAdd} {...rest} />
  return (
    <>
      <button onClick={onAdd} style={{ ...btnPrimary, width: '100%' }}>
        Add garment
      </button>
      <Placeholder>Nothing here yet</Placeholder>
    </>
  )
}

function Shelves({ garments, filters, setFilters, onAdd, onOpen, onChanged }: Omit<Props, 'state' | 'onRetry'> & { garments: Garment[] }) {
  const filtering = filters.color !== null || filters.formality !== null
  const [showFilters, setShowFilters] = useState(filtering)
  const shown = filterGarments(garments, filters)
  const counts = Object.fromEntries(
    SHELVES.map((s) => [s, `${SHELF_LABEL[s]} ${onShelf(garments, s).length}`])
  ) as Record<Shelf, string>

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', gap: 8 }}>
        <button style={{ ...btnPrimary, flex: 1 }} onClick={onAdd}>
          Add garment
        </button>
        <button style={btnSecondary} aria-expanded={showFilters} onClick={() => setShowFilters(!showFilters)}>
          {filtering ? 'Filter (on)' : 'Filter'}
        </button>
      </div>
      <Choice label="Show" values={SHELVES} labels={counts} value={filters.shelf} onChange={(shelf) => setFilters({ ...filters, shelf })} />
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
          <button disabled={!filtering} style={btnSecondary} onClick={() => setFilters({ ...NO_FILTERS, shelf: filters.shelf })}>
            Clear filter
          </button>
        </div>
      )}

      {filters.shelf === 'wash' && <LaundryDone garments={onShelf(garments, 'wash')} onChanged={onChanged} />}

      {shown.length === 0 && (
        <Center>
          <p style={{ color: C.muted }}>{filtering ? 'Nothing matches this filter.' : 'Nothing here.'}</p>
        </Center>
      )}
      {groupByCategory(shown).map((group) => (
        <section key={group.category}>
          <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>
            {CATEGORY_GROUP[group.category]} <span style={{ color: C.muted, fontWeight: 400 }}>{group.garments.length}</span>
          </h2>
          <ul style={{ listStyle: 'none', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: 10 }}>
            {group.garments.map((g) => (
              <li key={g.id} style={{ minWidth: 0 }}>
                <Tile garment={g} onOpen={() => onOpen(g.id)} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function Tile({ garment, onOpen }: { garment: Garment; onOpen: () => void }) {
  const inWash = garment.status === 'wash'
  return (
    <button
      onClick={onOpen}
      style={{ display: 'block', width: '100%', background: 'transparent', border: 'none', color: C.text, textAlign: 'left', cursor: 'pointer' }}
    >
      <span style={{ display: 'block', aspectRatio: '1', background: C.picture, borderRadius: 6, padding: 8 }}>
        {garment.pictureUrl && (
          <img
            src={garment.pictureUrl}
            alt=""
            loading="lazy"
            style={{ display: 'block', width: '100%', height: '100%', objectFit: 'contain', opacity: inWash ? 0.55 : 1 }}
          />
        )}
      </span>
      <span style={{ display: 'block', marginTop: 4, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {garmentTitle(garment)}
      </span>
      {inWash && <span style={{ display: 'block', fontSize: 12, color: C.muted }}>In the wash</span>}
    </button>
  )
}

function LaundryDone({ garments, onChanged }: { garments: Garment[]; onChanged: Props['onChanged'] }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (garments.length === 0) return null

  async function onClick() {
    if (!window.confirm(`Make all ${garments.length} available again?`)) return
    const ids = garments.map((g) => g.id)
    setBusy(true)
    setError('')
    try {
      await setStatus(ids, 'active')
      onChanged(ids, { status: 'active' })
    } catch (ex) {
      setError(`Not saved. ${describeLoadError(ex, navigator.onLine).message}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <button disabled={busy} style={btnPrimary} onClick={onClick}>
        {busy ? 'Saving…' : 'Laundry done'}
      </button>
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  )
}
