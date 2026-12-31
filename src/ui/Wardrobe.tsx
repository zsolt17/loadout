import type { Garment } from '../engine/types'
import type { LoadError } from '../engine/load-error'
import { CATEGORY_LABEL, garmentTitle } from '../engine/garments'
import { ErrorNotice, Loading, Placeholder } from './components'
import { C, cardStyle } from './theme'

export type GarmentsState =
  | { status: 'loading' }
  | { status: 'error'; error: LoadError }
  | { status: 'ready'; garments: Garment[] }

export function Wardrobe({ state, onRetry }: { state: GarmentsState; onRetry: () => void }) {
  if (state.status === 'loading') return <Loading />
  if (state.status === 'error') return <ErrorNotice error={state.error} onRetry={onRetry} />
  if (state.garments.length === 0) return <Placeholder>Nothing here yet</Placeholder>
  return (
    <ul style={{ listStyle: 'none', display: 'grid', gap: 8 }}>
      {state.garments.map((g) => (
        <li key={g.id} style={cardStyle}>
          {garmentTitle(g)}
          <div style={{ color: C.muted, fontSize: 14 }}>{CATEGORY_LABEL[g.category]}</div>
        </li>
      ))}
    </ul>
  )
}
