import { useCallback, useEffect, useState } from 'react'
import { getOutfits } from '../data/repository'
import { describeLoadError } from '../engine/load-error'
import type { LoadError } from '../engine/load-error'
import { OCCASIONS, OCCASION_LABEL, OCCASION_SHORT, outfitTitle, wearing } from '../engine/outfits'
import type { Occasion, Outfit } from '../engine/outfits'
import { scoreOutfit, seasonOf } from '../engine/score'
import { FlatLay } from './FlatLay'
import { OutfitBuilder } from './OutfitBuilder'
import type { GarmentsState } from './Wardrobe'
import { Chips, ErrorNotice, Loading, Placeholder } from './components'
import { C, btnPrimary } from './theme'

type OutfitsState = { status: 'loading' } | { status: 'error'; error: LoadError } | { status: 'ready'; outfits: Outfit[] }

interface Props {
  garments: GarmentsState
  onRetryGarments: () => void
  unsaved: boolean
  onDirtyChange: (dirty: boolean) => void
}

export function Outfits({ garments, onRetryGarments, unsaved, onDirtyChange }: Props) {
  const [state, setState] = useState<OutfitsState>({ status: 'loading' })
  const [filter, setFilter] = useState<Occasion | null>(null)
  const [building, setBuilding] = useState<{ saved: Outfit | null } | null>(null)

  const load = useCallback(async () => {
    setState({ status: 'loading' })
    try {
      setState({ status: 'ready', outfits: await getOutfits() })
    } catch (ex) {
      setState({ status: 'error', error: describeLoadError(ex, navigator.onLine) })
    }
  }, [])
  useEffect(() => {
    void load()
  }, [load])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [building])

  if (garments.status === 'error') return <ErrorNotice error={garments.error} onRetry={onRetryGarments} />
  if (state.status === 'error') return <ErrorNotice error={state.error} onRetry={load} />
  if (garments.status === 'loading' || state.status === 'loading') return <Loading />

  const close = (outfits: Outfit[]) => {
    setState({ status: 'ready', outfits })
    setBuilding(null)
  }

  if (building) {
    const others = state.outfits.filter((o) => o.id !== building.saved?.id)
    return (
      <OutfitBuilder
        garments={garments.garments}
        saved={building.saved}
        onDirtyChange={onDirtyChange}
        onSaved={(outfit) => {
          // What was just saved should be in sight.
          if (filter !== null && outfit.occasion !== filter) setFilter(null)
          close(building.saved ? state.outfits.map((o) => (o.id === outfit.id ? outfit : o)) : [outfit, ...others])
        }}
        onDeleted={() => close(others)}
        onClose={() => {
          if (!unsaved || window.confirm('Discard your changes?')) setBuilding(null)
        }}
      />
    )
  }

  const shown = state.outfits.filter((o) => filter === null || o.occasion === filter)
  const chips = [
    { key: null, label: 'All', n: state.outfits.length },
    ...OCCASIONS.map((o) => ({ key: o, label: OCCASION_SHORT[o], n: state.outfits.filter((x) => x.occasion === o).length })),
  ]

  return (
    <>
      <button style={{ ...btnPrimary, width: '100%', marginBottom: 16 }} onClick={() => setBuilding({ saved: null })}>
        Build outfit
      </button>
      {state.outfits.length === 0 && <Placeholder>No saved outfits yet</Placeholder>}
      {state.outfits.length > 0 && (
        <div style={{ display: 'flex', margin: '0 -16px 16px', padding: '0 16px' }}>
          <Chips label="Category" chips={chips} value={filter} onChange={setFilter} />
        </div>
      )}
      {filter && state.outfits.length > 0 && shown.length === 0 && <Placeholder>No saved outfits for {OCCASION_LABEL[filter]} yet</Placeholder>}
      <ul style={{ listStyle: 'none', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 14 }}>
        {shown.map((outfit) => {
          const worn = wearing(outfit.pieces, garments.garments)
          const score = scoreOutfit(worn, outfit.occasion, seasonOf(new Date()))
          return (
            <li key={outfit.id} style={{ minWidth: 0 }}>
              <button
                onClick={() => setBuilding({ saved: outfit })}
                style={{ display: 'block', width: '100%', background: 'transparent', border: 'none', color: C.text, textAlign: 'left', cursor: 'pointer' }}
              >
                <div style={{ aspectRatio: '4 / 5' }}>
                  <FlatLay worn={worn} />
                </div>
                <div style={{ marginTop: 6, fontSize: 15, display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{outfitTitle(outfit)}</span>
                  {score && (
                    <span style={{ flexShrink: 0, fontWeight: 600, color: score.mistake ? C.error : C.text }}>{score.total} / 10</span>
                  )}
                </div>
                {outfit.name && outfit.occasion && (
                  <div style={{ fontSize: 13, color: C.muted }}>{OCCASION_LABEL[outfit.occasion]}</div>
                )}
              </button>
            </li>
          )
        })}
      </ul>
    </>
  )
}
