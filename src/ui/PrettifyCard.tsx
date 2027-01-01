import { garmentTitle } from '../engine/garments'
import { isUnderWay } from '../engine/prettify'
import type { Garment } from '../engine/types'
import { C, btnSecondary, cardStyle, cutoutStyle } from './theme'
import type { Prettify } from './usePrettify'

// On the wardrobe screen: prettified pictures that are being made or wait for a decision.
export function PrettifyCard({ prettify, garments, onOpen }: {
  prettify: Prettify
  garments: Garment[]
  onOpen: (id: string) => void
}) {
  const known = prettify.jobs.flatMap((job) => {
    const garment = garments.find((g) => g.id === job.garmentId)
    return garment ? [{ job, garment }] : []
  })
  if (known.length === 0) return null
  const waiting = known.filter(({ job }) => isUnderWay(job)).length

  return (
    <section aria-label="Prettified pictures" style={{ ...cardStyle, padding: 12, marginBottom: 16, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 12 }}>
      {waiting > 0 && (
        <div role="status" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span className="spin" aria-hidden="true" style={{ flexShrink: 0 }} />
          Prettifying: {waiting} to go
        </div>
      )}
      {known
        .filter(({ job }) => !isUnderWay(job))
        .map(({ job, garment }) => (
          <div key={job.id} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ flex: '0 0 48px', height: 48, padding: 4, background: C.picture, borderRadius: 12 }}>
              {garment.pictureUrl && <img src={garment.pictureUrl} alt="" style={cutoutStyle} />}
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{garmentTitle(garment)}</div>
              <div style={{ color: job.status === 'failed' ? C.error : C.muted, fontSize: 13 }}>
                {job.status === 'failed' ? 'Could not be prettified' : 'Prettified picture is ready'}
              </div>
            </div>
            <button style={{ ...btnSecondary, padding: '0 14px', fontSize: 14 }} onClick={() => onOpen(garment.id)}>
              {job.status === 'failed' ? 'See why' : 'Review'}
            </button>
          </div>
        ))}
    </section>
  )
}
