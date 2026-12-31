import type { Garment } from '../engine/types'
import type { LoadError } from '../engine/load-error'
import { CATEGORY_LABEL, COLOR_LABEL, garmentTitle } from '../engine/garments'
import { ErrorNotice, Loading, Placeholder } from './components'
import { C, btnPrimary, cardStyle } from './theme'

export type GarmentsState =
  | { status: 'loading' }
  | { status: 'error'; error: LoadError }
  | { status: 'ready'; garments: Garment[] }

export function Wardrobe({ state, onRetry, onAdd }: { state: GarmentsState; onRetry: () => void; onAdd: () => void }) {
  if (state.status === 'loading') return <Loading />
  if (state.status === 'error') return <ErrorNotice error={state.error} onRetry={onRetry} />
  return (
    <>
      <button onClick={onAdd} style={{ ...btnPrimary, width: '100%', marginBottom: 16 }}>
        Add garment
      </button>
      {state.garments.length === 0 && <Placeholder>Nothing here yet</Placeholder>}
      <ul style={{ listStyle: 'none', display: 'grid', gap: 8 }}>
        {state.garments.map((g) => (
          <li key={g.id} style={{ ...cardStyle, padding: 10, display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ width: 72, height: 72, flexShrink: 0 }}>
              {g.pictureUrl && (
                <img src={g.pictureUrl} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
              )}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ overflowWrap: 'anywhere' }}>{garmentTitle(g)}</div>
              <div style={{ color: C.muted, fontSize: 14 }}>
                {CATEGORY_LABEL[g.category]}, {COLOR_LABEL[g.colorMain].toLowerCase()}
                {g.status === 'wishlist' && ', wishlist'}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}
