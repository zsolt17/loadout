import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { deleteGarment, setStatus, updateGarment } from '../data/repository'
import { draftFromGarment, editedGarment } from '../engine/draft'
import { STATUSES, STATUS_LABEL, garmentTitle } from '../engine/garments'
import { describeLoadError } from '../engine/load-error'
import type { Garment, Status } from '../engine/types'
import { Choice, ErrorText, GarmentFields } from './GarmentFields'
import type { SetField } from './GarmentFields'
import { C, btnPrimary, btnSecondary } from './theme'

interface Props {
  garment: Garment
  userId: string
  onDirtyChange: (dirty: boolean) => void
  onChanged: (change: Partial<Garment>) => void
  onDeleted: () => void
  onClose: () => void
}

// The status saves at once; the other fields wait for "Save changes".
export function GarmentDetail({ garment, userId, onDirtyChange, onChanged, onDeleted, onClose }: Props) {
  const [draft, setDraft] = useState(() => draftFromGarment(garment))
  const [busy, setBusy] = useState<'status' | 'save' | 'delete' | null>(null)
  const [error, setError] = useState('')
  const edited = editedGarment(draft, garment)
  const dirty = edited !== null

  useEffect(() => {
    onDirtyChange(dirty)
    return () => onDirtyChange(false)
  }, [dirty, onDirtyChange])

  const set: SetField = (key, value) => setDraft((d) => ({ ...d, [key]: value }))

  async function run(kind: 'status' | 'save' | 'delete', failed: string, work: () => Promise<void>) {
    setBusy(kind)
    setError('')
    try {
      await work()
    } catch (ex) {
      setError(`${failed} ${describeLoadError(ex, navigator.onLine).message}`)
    } finally {
      setBusy(null)
    }
  }

  const onStatus = (status: Status) => {
    if (status === garment.status) return
    void run('status', 'Status not saved.', async () => {
      await setStatus([garment.id], status)
      onChanged({ status })
    })
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!edited) return
    void run('save', 'Not saved.', async () => {
      await updateGarment(garment.id, edited)
      onChanged(edited)
    })
  }

  function onDelete() {
    if (!window.confirm(`Delete "${garmentTitle(garment)}" and its pictures? It also leaves your saved outfits. This cannot be undone.`)) return
    void run('delete', 'Not deleted.', async () => {
      await deleteGarment(garment.id, userId)
      onDeleted()
    })
  }

  return (
    <form onSubmit={onSubmit}>
      <button type="button" style={{ ...btnSecondary, marginBottom: 16 }} onClick={onClose}>
        Back
      </button>
      {/* One switch for every control while a change is being saved. */}
      <fieldset disabled={busy !== null} style={{ border: 'none', minWidth: 0, display: 'grid', gap: 20 }}>
        {garment.pictureUrl && (
          <div style={{ background: C.picture, borderRadius: 6, padding: 12, display: 'grid', justifyItems: 'center' }}>
            <img src={garment.pictureUrl} alt={garmentTitle(garment)} style={{ maxWidth: '100%', maxHeight: '42dvh', objectFit: 'contain' }} />
          </div>
        )}
        <Choice label="Status (saved at once)" values={STATUSES} labels={STATUS_LABEL} value={garment.status} onChange={onStatus} />
        <GarmentFields draft={draft} set={set} expanded />
        <div style={{ display: 'grid', gap: 12 }}>
          {error && <ErrorText>{error}</ErrorText>}
          <button type="submit" disabled={!dirty} style={btnPrimary}>
            {busy === 'save' ? 'Saving…' : 'Save changes'}
          </button>
          <button type="button" style={{ ...btnSecondary, color: C.error }} onClick={onDelete}>
            {busy === 'delete' ? 'Deleting…' : 'Delete garment'}
          </button>
        </div>
      </fieldset>
    </form>
  )
}
