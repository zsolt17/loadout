import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { setLook } from '../data/repository'
import { garmentTitle } from '../engine/garments'
import { describeLoadError } from '../engine/load-error'
import { USD_PER_RUN, isUnderWay } from '../engine/prettify'
import type { PrettifyJob } from '../engine/prettify'
import type { Garment, Look } from '../engine/types'
import { ErrorText } from './GarmentFields'
import { prepareReview } from './prettify-review'
import type { Review } from './prettify-review'
import { C, btnPrimary, btnSecondary, cutoutStyle } from './theme'
import type { Prettify } from './usePrettify'

const CENTS = `about ${Math.round(USD_PER_RUN * 100)} cents`
const LOOKS: { look: Look; label: string }[] = [
  { look: 'pretty', label: 'Prettified' },
  { look: 'cutout', label: 'Original look' },
]

// The garment's picture and everything about making it prettier.
export function PrettifyPanel({ garment, userId, prettify, onChanged }: {
  garment: Garment
  userId: string
  prettify: Prettify
  onChanged: (change: Partial<Garment>) => void
}) {
  const [switching, setSwitching] = useState(false)
  const [switchError, setSwitchError] = useState('')
  const job = prettify.jobs.find((j) => j.garmentId === garment.id)
  const busy = prettify.busy === garment.id
  const problem = prettify.problem?.garmentId === garment.id ? prettify.problem.message : ''

  if (job?.status === 'ready') {
    return <ReviewResult key={job.id} job={job} garment={garment} userId={userId} prettify={prettify} busy={busy} problem={problem} />
  }

  async function show(look: Look) {
    setSwitching(true)
    setSwitchError('')
    try {
      const { pictureUrl, hasPretty } = await setLook(garment.id, look)
      onChanged({ pictureUrl, hasPretty, look })
    } catch (ex) {
      setSwitchError(`Not changed. ${describeLoadError(ex, navigator.onLine).message}`)
    }
    setSwitching(false)
  }

  const failed = job?.status === 'failed' ? job : null
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      {garment.pictureUrl && (
        <div style={{ background: C.picture, borderRadius: 12, padding: 12 }}>
          <img src={garment.pictureUrl} alt={garmentTitle(garment)} style={{ ...cutoutStyle, height: '42dvh' }} />
        </div>
      )}
      {garment.hasPretty && (
        <div role="group" aria-label="Picture" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          {LOOKS.map(({ look, label }) => (
            <button
              key={look}
              type="button"
              aria-pressed={garment.look === look}
              disabled={switching}
              onClick={() => garment.look !== look && void show(look)}
              style={{ ...btnSecondary, fontWeight: 500, ...(garment.look === look && { border: `1px solid ${C.olive}`, background: C.soft }) }}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {switchError && <ErrorText>{switchError}</ErrorText>}
      {job && isUnderWay(job) ? (
        <div role="status" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span className="spin" aria-hidden="true" style={{ flexShrink: 0 }} />
          <div>
            <div>Prettifying the picture…</div>
            <div style={{ color: C.muted, fontSize: 13 }}>Takes about half a minute. You can leave this screen or close the app.</div>
          </div>
        </div>
      ) : (
        <div>
          {problem && <ErrorText>{problem}</ErrorText>}
          {failed && <ErrorText>{failed.error ?? 'The picture could not be made.'} Your picture stays as it was.</ErrorText>}
          <div style={{ display: 'flex', gap: 8, marginTop: problem || failed ? 8 : 0 }}>
            <button type="button" disabled={busy} style={{ ...btnSecondary, flex: 1 }} onClick={() => void prettify.start(garment.id)}>
              {busy ? 'One moment…' : failed || garment.hasPretty ? 'Prettify again' : 'Prettify picture'}
            </button>
            {failed && (
              <button type="button" disabled={busy} style={btnSecondary} onClick={() => void prettify.reject(failed)}>
                Dismiss
              </button>
            )}
          </div>
          <p style={{ color: C.muted, fontSize: 13, marginTop: 6 }}>
            AI makes a clean product picture from your photo, for {CENTS}. Works best if the photo shows the front, with
            jackets closed and pants unfolded.
          </p>
        </div>
      )}
    </div>
  )
}

function ReviewResult({ job, garment, userId, prettify, busy, problem }: {
  job: PrettifyJob
  garment: Garment
  userId: string
  prettify: Prettify
  busy: boolean
  problem: string
}) {
  const [review, setReview] = useState<Review | null>(null)
  const [error, setError] = useState('')
  const [round, setRound] = useState(0)

  useEffect(() => {
    let current = true
    setError('')
    prepareReview(userId, garment, job).then(
      (r) => current && setReview(r),
      (ex) => current && setError(describeLoadError(ex, navigator.onLine).message)
    )
    return () => void (current = false)
    // Once per job, not again when the garment's picture link is renewed.
  }, [userId, job.id, round])

  return (
    <section aria-label="Prettified picture" style={{ display: 'grid', gap: 12 }}>
      <p style={{ fontSize: 14 }}>AI can change small details. Check the colour, pockets and logos.</p>
      {review ? (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <Picture blob={review.before} label="Current" />
          <Picture blob={review.after} label="Prettified" />
        </div>
      ) : error ? (
        <div style={{ display: 'grid', gap: 8 }}>
          <ErrorText>{error}</ErrorText>
          <button type="button" style={btnSecondary} onClick={() => setRound(round + 1)}>
            Load again
          </button>
        </div>
      ) : (
        <div style={{ display: 'grid', placeItems: 'center', height: 180 }}>
          <span className="spin" role="status" aria-label="Loading the pictures" />
        </div>
      )}
      {review?.shifted && (
        <p role="status" style={{ fontSize: 14, fontWeight: 600 }}>
          The colour may have shifted.
        </p>
      )}
      {problem && <ErrorText>{problem}</ErrorText>}
      <button
        type="button"
        disabled={busy || !review}
        style={btnPrimary}
        onClick={() => review && void prettify.accept(job, review)}
      >
        {busy ? 'One moment…' : 'Use this'}
      </button>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <button type="button" disabled={busy} style={{ ...btnSecondary, padding: '0 8px' }} onClick={() => void prettify.start(garment.id)}>
          Try again
        </button>
        <button type="button" disabled={busy} style={{ ...btnSecondary, padding: '0 8px' }} onClick={() => void prettify.reject(job)}>
          Keep current
        </button>
      </div>
      <p style={{ color: C.muted, fontSize: 13 }}>Trying again costs {CENTS}.</p>
    </section>
  )
}

function Picture({ blob, label }: { blob: Blob | null; label: string }) {
  const [url, setUrl] = useState('')
  const [zoomed, setZoomed] = useState(false)
  useEffect(() => {
    if (!blob) return
    const next = URL.createObjectURL(blob)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [blob])

  const tile = { background: C.picture, border: 'none', borderRadius: 12, aspectRatio: '1', padding: 0, width: '100%' }
  return (
    <figure style={{ minWidth: 0 }}>
      {url ? (
        <button type="button" aria-label={`Enlarge: ${label}`} onClick={() => setZoomed(true)} style={{ ...tile, cursor: 'zoom-in' }}>
          <img src={url} alt={label} style={cutoutStyle} />
        </button>
      ) : (
        <div style={tile} />
      )}
      <figcaption style={{ textAlign: 'center', fontSize: 14, color: C.muted, marginTop: 4 }}>{label}</figcaption>
      {zoomed && (
        <Zoom label={label} onClose={() => setZoomed(false)}>
          <img src={url} alt={label} style={{ ...cutoutStyle, width: 'max(200vw, 1024px)', height: 'auto' }} />
        </Zoom>
      )}
    </figure>
  )
}

// Larger than the screen, to be moved around. Starts in the middle.
function Zoom({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div role="dialog" aria-modal="true" aria-label={label} style={{ position: 'fixed', inset: 0, zIndex: 30, background: C.picture }}>
      <div
        style={{ position: 'absolute', inset: 0, overflow: 'auto', overscrollBehavior: 'contain' }}
        ref={(box) => {
          if (!box || box.dataset.centred) return
          box.dataset.centred = 'yes'
          box.scrollTo((box.scrollWidth - box.clientWidth) / 2, (box.scrollHeight - box.clientHeight) / 2)
        }}
      >
        {children}
      </div>
      <button
        type="button"
        autoFocus
        onClick={onClose}
        style={{ ...btnPrimary, position: 'absolute', left: '50%', bottom: 'calc(24px + env(safe-area-inset-bottom))', transform: 'translateX(-50%)' }}
      >
        Close
      </button>
    </div>
  )
}
