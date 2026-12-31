import { useEffect, useState } from 'react'
import { garmentTitle } from '../engine/garments'
import type { QueuedPhoto } from '../engine/intake'
import type { Garment } from '../engine/types'
import { C, btnSecondary, cardStyle } from './theme'
import type { IntakeQueue } from './useIntake'

// What is still being added, what needs a decision, and what just came in.
export function IntakeCard({ queue, added, onOpen, onDismiss }: {
  queue: IntakeQueue
  added: Garment[]
  onOpen: (id: string) => void
  onDismiss: () => void
}) {
  const waiting = queue.items.filter((i) => i.problem === null).length
  const stuck = queue.items.filter((i) => i.problem !== null)
  if (queue.items.length === 0 && added.length === 0) return null

  return (
    <section aria-label="New garments" style={{ ...cardStyle, padding: 12, marginBottom: 16, display: 'grid', gap: 12 }}>
      {waiting > 0 && (
        <div role="status" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span className="spin" aria-hidden="true" style={{ flexShrink: 0 }} />
          <div>
            <div>{navigator.onLine ? `Adding garments: ${waiting} to go` : `Waiting for internet: ${waiting} to go`}</div>
            <div style={{ color: C.muted, fontSize: 13 }}>Keep Loadout open. If you close it, this continues next time.</div>
          </div>
        </div>
      )}
      {stuck.length > 1 && (
        <button style={btnSecondary} onClick={() => queue.retry(stuck.map((i) => i.id))}>
          Retry all {stuck.length}
        </button>
      )}
      {stuck.map((item) => (
        <Stuck key={item.id} item={item} queue={queue} />
      ))}
      {added.length > 0 && (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <span style={{ fontSize: 14 }}>Added {added.length}. Tap one to check it.</span>
            <button style={{ ...btnSecondary, padding: '0 14px', fontSize: 14 }} onClick={onDismiss}>
              OK
            </button>
          </div>
          <div style={{ display: 'flex', gap: 8, overflowX: 'auto' }}>
            {added.map((g) => (
              <button
                key={g.id}
                aria-label={`Check ${garmentTitle(g)}`}
                onClick={() => onOpen(g.id)}
                style={{ flex: '0 0 76px', minWidth: 0, background: 'transparent', border: 'none', color: C.text, cursor: 'pointer' }}
              >
                <span style={{ display: 'block', height: 76, padding: 6, background: C.picture, borderRadius: 6 }}>
                  {g.pictureUrl && <img src={g.pictureUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />}
                </span>
                <span style={{ display: 'block', marginTop: 4, fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {garmentTitle(g)}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}

function Stuck({ item, queue }: { item: QueuedPhoto; queue: IntakeQueue }) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    const next = URL.createObjectURL(item.photo)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [item.photo])

  return (
    <div role="alert" style={{ display: 'grid', gridTemplateColumns: '48px 1fr', gap: 12 }}>
      {url && <img src={url} alt="Photo that was not added" style={{ width: 48, height: 60, objectFit: 'cover', borderRadius: 6 }} />}
      <div style={{ minWidth: 0, gridColumn: 2 }}>
        <p style={{ color: C.error, fontSize: 14, marginBottom: 6, overflowWrap: 'anywhere' }}>Not added. {item.problem}</p>
        <div style={{ display: 'flex', gap: 8 }}>
          <button style={{ ...btnSecondary, padding: '0 14px', fontSize: 14 }} onClick={() => queue.retry([item.id])}>
            Retry
          </button>
          <button
            style={{ ...btnSecondary, padding: '0 14px', fontSize: 14 }}
            onClick={() => {
              if (window.confirm('Remove this photo? The garment will not be added.')) queue.remove(item.id)
            }}
          >
            Remove
          </button>
        </div>
      </div>
    </div>
  )
}
