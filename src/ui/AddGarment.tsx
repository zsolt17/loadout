import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { describePhoto, removeBackground, saveGarment } from '../data/repository'
import { EMPTY_DRAFT, applyDetails, keepOnlyTouched, missingFields, toNewGarment } from '../engine/draft'
import { garmentTitle } from '../engine/garments'
import { describeLoadError } from '../engine/load-error'
import { proposeShade } from '../engine/shade'
import type { Garment, GarmentDraft } from '../engine/types'
import { AddMany } from './AddMany'
import { ErrorText, GarmentFields } from './GarmentFields'
import { measureLightness, preparePhoto, trimCutout } from './photo'
import { C, btnPrimary, btnSecondary, cardStyle } from './theme'

type Job = { status: 'running' } | { status: 'done' } | { status: 'failed'; message: string }
interface Picture {
  blob: Blob
  url: string
}

const RUNNING: Job = { status: 'running' }
const DONE: Job = { status: 'done' }
const failed = (ex: unknown): Job => ({ status: 'failed', message: describeLoadError(ex, navigator.onLine).message })
const toPicture = (blob: Blob): Picture => ({ blob, url: URL.createObjectURL(blob) })

interface Props {
  userId: string
  onDirtyChange: (dirty: boolean) => void
  onSaved: (garment: Garment) => void
  onOpen: (id: string) => void
  onClose: () => void
}

export function AddGarment({ onAddMany, onQueued, ...props }: Props & {
  onAddMany: (photos: Blob[]) => Promise<void>
  onQueued: () => void
}) {
  const [checkOne, setCheckOne] = useState(false)
  if (checkOne) return <AddOne {...props} />
  return (
    <AddMany
      onDirtyChange={props.onDirtyChange}
      onAdd={onAddMany}
      onQueued={onQueued}
      onCheckOne={() => setCheckOne(true)}
      onClose={props.onClose}
    />
  )
}

// Remounts itself for each garment, so nothing carries over to the next one.
function AddOne(props: Props) {
  const [round, setRound] = useState(0)
  const [saved, setSaved] = useState<Garment | null>(null)

  if (saved) {
    return (
      <section style={{ ...cardStyle, display: 'grid', gap: 12, textAlign: 'center' }}>
        <p role="status">Saved: {garmentTitle(saved)}</p>
        <button
          style={btnPrimary}
          onClick={() => {
            setSaved(null)
            setRound(round + 1)
          }}
        >
          Add another
        </button>
        <button style={btnSecondary} onClick={() => props.onOpen(saved.id)}>
          Prettify its picture
        </button>
        <button style={btnSecondary} onClick={props.onClose}>
          Done
        </button>
      </section>
    )
  }
  return (
    <GarmentForm
      key={round}
      {...props}
      onSaved={(garment) => {
        props.onSaved(garment)
        setSaved(garment)
      }}
    />
  )
}

function GarmentForm({ userId, onDirtyChange, onSaved, onClose }: Omit<Props, 'onOpen'>) {
  // Fixed per garment, so a retried save cannot create a duplicate.
  const [id] = useState(() => crypto.randomUUID())
  const [photo, setPhoto] = useState<Picture | null>(null)
  const [cutout, setCutout] = useState<Picture | null>(null)
  const [cutoutJob, setCutoutJob] = useState<Job>(RUNNING)
  const [tagsJob, setTagsJob] = useState<Job>(RUNNING)
  const [lightness, setLightness] = useState<number | null>(null) // of the cut-out
  const [filled, setDraft] = useState<GarmentDraft>(EMPTY_DRAFT)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const touched = useRef(new Set<keyof GarmentDraft>())
  // Counts photos; answers that belong to an earlier photo are dropped.
  const photoRound = useRef(0)
  // Follows the colour and the cut-out until he chooses one himself.
  const draft = touched.current.has('shade') ? filled : { ...filled, shade: proposeShade(filled.colorMain, lightness) }

  useEffect(() => {
    onDirtyChange(photo !== null)
    return () => onDirtyChange(false)
  }, [photo, onDirtyChange])
  useEffect(() => () => void (photoRound.current = -1), [])
  useEffect(() => (photo ? () => URL.revokeObjectURL(photo.url) : undefined), [photo])
  useEffect(() => (cutout ? () => URL.revokeObjectURL(cutout.url) : undefined), [cutout])

  function set<K extends keyof GarmentDraft>(key: K, value: GarmentDraft[K]) {
    touched.current.add(key)
    setDraft((d) => ({ ...d, [key]: value }))
  }

  async function runCutout(blob: Blob) {
    const round = photoRound.current
    setCutoutJob(RUNNING)
    try {
      const trimmed = await trimCutout(await removeBackground(blob))
      const light = await measureLightness(trimmed)
      if (round !== photoRound.current) return
      setLightness(light)
      setCutout(toPicture(trimmed))
      setCutoutJob(DONE)
    } catch (ex) {
      if (round === photoRound.current) setCutoutJob(failed(ex))
    }
  }

  async function runTags(blob: Blob) {
    const round = photoRound.current
    setTagsJob(RUNNING)
    try {
      const details = await describePhoto(blob)
      if (round !== photoRound.current) return
      setDraft((d) => applyDetails(d, details, touched.current))
      setTagsJob(DONE)
    } catch (ex) {
      if (round === photoRound.current) setTagsJob(failed(ex))
    }
  }

  async function onPhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // so choosing the same file again still fires
    if (!file) return
    const round = ++photoRound.current
    setError('')
    try {
      const blob = await preparePhoto(file)
      if (round !== photoRound.current) return
      setPhoto(toPicture(blob))
      setCutout(null)
      setLightness(null)
      setDraft((d) => keepOnlyTouched(d, touched.current))
      void runCutout(blob)
      void runTags(blob)
    } catch (ex) {
      if (round === photoRound.current) setError(describeLoadError(ex, true).message)
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const garment = toNewGarment(draft)
    if (!photo) return
    if (!garment) {
      setError(`Still to choose: ${missingFields(draft).join(', ')}.`)
      return
    }
    setSaving(true)
    setError('')
    try {
      onSaved(await saveGarment(id, userId, garment, { photo: photo.blob, cutout: cutout?.blob ?? null }))
    } catch (ex) {
      setError(`Not saved. ${describeLoadError(ex, navigator.onLine).message}`)
      setSaving(false)
    }
  }

  if (!photo) {
    return (
      <section style={{ ...cardStyle, display: 'grid', gap: 12 }}>
        <p style={{ color: C.muted }}>
          Photograph one garment on its own, not worn, in daylight if you can. The photo goes to fal.ai and Anthropic to
          cut it out and describe it.
        </p>
        <PhotoButton label="Take photo" camera primary onPhoto={onPhoto} />
        <PhotoButton label="Choose photo" onPhoto={onPhoto} />
        <button style={btnSecondary} onClick={onClose}>
          Cancel
        </button>
        {error && <ErrorText>{error}</ErrorText>}
      </section>
    )
  }

  const shown = cutout ?? photo
  return (
    <form onSubmit={onSubmit} style={{ display: 'grid', gap: 20 }}>
      <div style={{ ...cardStyle, display: 'grid', gap: 12, justifyItems: 'center' }}>
        <img src={shown.url} alt="The garment" style={{ maxWidth: '100%', maxHeight: '38dvh', objectFit: 'contain' }} />
        <JobStatus job={cutoutJob} running="Removing the background…" onRetry={() => runCutout(photo.blob)} fallback="The original photo will be used." />
        <JobStatus job={tagsJob} running="Filling in the details…" onRetry={() => runTags(photo.blob)} fallback="Fill in the details below." />
        <PhotoButton label="Retake" camera onPhoto={onPhoto} disabled={saving} />
      </div>

      <GarmentFields draft={draft} set={set} />

      <div style={{ display: 'grid', gap: 12 }}>
        {error && <ErrorText>{error}</ErrorText>}
        {cutoutJob.status === 'running' && (
          <p style={{ color: C.muted, fontSize: 14 }}>Background removal is still running. Saving now keeps the original photo.</p>
        )}
        <button type="submit" disabled={saving} style={btnPrimary}>
          {saving ? 'Saving…' : 'Save'}
        </button>
        <button type="button" disabled={saving} style={btnSecondary} onClick={onClose}>
          Cancel
        </button>
      </div>
    </form>
  )
}

function PhotoButton({ label, camera, primary, disabled, onPhoto }: {
  label: string
  camera?: boolean
  primary?: boolean
  disabled?: boolean
  onPhoto: (e: ChangeEvent<HTMLInputElement>) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <button type="button" disabled={disabled} style={primary ? btnPrimary : btnSecondary} onClick={() => input.current?.click()}>
        {label}
      </button>
      <input ref={input} type="file" accept="image/*" capture={camera ? 'environment' : undefined} hidden aria-label={label} onChange={onPhoto} />
    </>
  )
}

function JobStatus({ job, running, fallback, onRetry }: { job: Job; running: string; fallback: string; onRetry: () => void }) {
  if (job.status === 'done') return null
  if (job.status === 'running') {
    return (
      <p role="status" style={{ display: 'flex', alignItems: 'center', gap: 10, color: C.muted, fontSize: 14 }}>
        <span className="spin" aria-hidden="true" />
        {running}
      </p>
    )
  }
  return (
    <div role="alert" style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', fontSize: 14 }}>
      <p style={{ flex: 1, color: C.muted }}>
        <span style={{ color: C.error }}>{job.message}</span> {fallback}
      </p>
      <button type="button" style={btnSecondary} onClick={onRetry}>
        Retry
      </button>
    </div>
  )
}
