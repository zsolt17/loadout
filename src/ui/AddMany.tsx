import { useCallback, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import type { QueuedPhoto } from '../engine/intake'
import { describeLoadError } from '../engine/load-error'
import { Camera } from './Camera'
import { Choice, ErrorText } from './GarmentFields'
import { preparePhoto } from './photo'
import { C, btnPrimary, btnSecondary, cardStyle } from './theme'

// More than this from the photo library is probably a slip, and each one costs.
const ASK_ABOVE = 20
const USD_PER_GARMENT = 0.03

interface Props {
  onDirtyChange: (dirty: boolean) => void
  onAdd: (photos: Blob[], status: QueuedPhoto['status']) => Promise<void>
  onQueued: () => void
  onCheckOne: () => void
  onClose: () => void
}

// The usual way in: photos only. The rest happens in the queue.
export function AddMany({ onDirtyChange, onAdd, onQueued, onCheckOne, onClose }: Props) {
  const [status, setStatus] = useState<QueuedPhoto['status']>('active')
  const [camera, setCamera] = useState(false)
  const [reading, setReading] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)

  const onShots = useCallback((count: number) => onDirtyChange(count > 0), [onDirtyChange])

  async function queue(photos: Blob[]) {
    setBusy(true)
    setError('')
    try {
      await onAdd(photos, status)
      onQueued()
    } catch (ex) {
      setError(`Not added. ${describeLoadError(ex, true).message}`)
      setBusy(false)
    }
  }

  async function onFiles(e: ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files ?? [])]
    e.target.value = ''
    if (files.length === 0) return
    const cost = (files.length * USD_PER_GARMENT).toFixed(2)
    if (files.length > ASK_ABOVE && !window.confirm(`Add ${files.length} garments? That costs about $${cost}.`)) return
    setError('')
    const photos: Blob[] = []
    try {
      // One by one: full-size photos all at once could run the phone out of memory.
      for (const file of files) {
        setReading(`Reading photo ${photos.length + 1} of ${files.length}…`)
        photos.push(await preparePhoto(file))
      }
    } catch (ex) {
      setError(`Photo ${photos.length + 1} of ${files.length}: ${describeLoadError(ex, true).message} Nothing was added.`)
      return
    } finally {
      setReading('')
    }
    await queue(photos)
  }

  if (camera) {
    return (
      <Camera
        busy={busy}
        error={error}
        onShots={onShots}
        onDone={queue}
        onCancel={() => {
          setError('')
          setCamera(false)
        }}
      />
    )
  }

  const working = busy || reading !== ''
  return (
    <section style={{ ...cardStyle, display: 'grid', gap: 12 }}>
      <p style={{ color: C.muted }}>
        Photograph one garment at a time, not worn, in daylight if you can. They are cut out, described and saved while
        you carry on. The photos go to fal.ai and Anthropic.
      </p>
      <Choice
        label="Do you own them?"
        values={['active', 'wishlist'] as const}
        labels={{ active: 'Yes', wishlist: 'No, wishlist' }}
        value={status}
        onChange={setStatus}
      />
      <button disabled={working} style={btnPrimary} onClick={() => setCamera(true)}>
        Take photos
      </button>
      <button disabled={working} style={btnSecondary} onClick={() => input.current?.click()}>
        {reading || 'Choose photos'}
      </button>
      <button disabled={working} style={btnSecondary} onClick={onCheckOne}>
        Add one and check it first
      </button>
      <button disabled={working} style={btnSecondary} onClick={onClose}>
        Cancel
      </button>
      {error && <ErrorText>{error}</ErrorText>}
      <input ref={input} type="file" accept="image/*" multiple hidden aria-label="Choose photos" onChange={onFiles} />
    </section>
  )
}
