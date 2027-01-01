import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { deleteGarment, updateGarment } from '../data/repository'
import { draftFromGarment, editedGarment } from '../engine/draft'
import { garmentTitle } from '../engine/garments'
import { describeLoadError } from '../engine/load-error'
import type { Garment } from '../engine/types'
import { ErrorText, GarmentFields } from './GarmentFields'
import type { SetField } from './GarmentFields'
import { PrettifyPanel } from './PrettifyPanel'
import { C, btnPrimary, btnSecondary } from './theme'
import type { Prettify } from './usePrettify'

interface Props {
  garment: Garment
  userId: string
  prettify: Prettify
  onDirtyChange: (dirty: boolean) => void
  onChanged: (change: Partial<Garment>) => void
  onOutfits: () => void // outfits around this garment
  onDeleted: () => void
  onClose: () => void
}

export function GarmentDetail({ garment, userId, prettify, onDirtyChange, onChanged, onOutfits, onDeleted, onClose }: Props) {
  const [draft, setDraft] = useState(() => draftFromGarment(garment))
  const [busy, setBusy] = useState<'save' | 'delete' | null>(null)
  const [error, setError] = useState('')
  const edited = editedGarment(draft, garment)
  const dirty = edited !== null

  useEffect(() => {
    onDirtyChange(dirty)
    return () => onDirtyChange(false)
  }, [dirty, onDirtyChange])

  const set: SetField = (key, value) => setDraft((d) => ({ ...d, [key]: value }))

  async function run(kind: 'save' | 'delete', failed: string, work: () => Promise<void>) {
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
        <PrettifyPanel garment={garment} userId={userId} prettify={prettify} onChanged={onChanged} />
        <button type="button" style={btnSecondary} onClick={onOutfits}>
          Outfits with this garment
        </button>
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
