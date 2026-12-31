import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { deleteOutfit, saveOutfit } from '../data/repository'
import { garmentTitle } from '../engine/garments'
import { describeLoadError } from '../engine/load-error'
import {
  NO_PIECES,
  OCCASIONS,
  OCCASION_LABEL,
  SLOTS,
  SLOT_LABEL,
  choicesFor,
  neighbour,
  outfitNotes,
  outfitTitle,
  putOn,
  wearing,
  wearsSuit,
} from '../engine/outfits'
import type { Outfit, Slot } from '../engine/outfits'
import type { Season } from '../engine/score'
import { bestSwap, missingPiece, missingSlots, scoreOutfit, seasonOf } from '../engine/score'
import type { Garment } from '../engine/types'
import { FlatLay } from './FlatLay'
import { Choice, ErrorText, Text } from './GarmentFields'
import { ScoreBar, ScorePanel } from './ScorePanel'
import { C, btnPrimary, btnSecondary, lbl } from './theme'

interface Props {
  garments: Garment[]
  saved: Outfit | null // null for a new outfit
  start?: Outfit // what a new outfit begins with, such as a suggestion
  startSeason?: Season
  onDirtyChange: (dirty: boolean) => void
  onSaved: (outfit: Outfit) => void
  onDeleted: (id: string) => void
  onClose: () => void
}

export function OutfitBuilder({ garments, saved, start: suggested, startSeason, onDirtyChange, onSaved, onDeleted, onClose }: Props) {
  // A fixed id, so a retried save cannot store the outfit twice.
  const [start] = useState<Outfit>(() => saved ?? suggested ?? { id: crypto.randomUUID(), name: null, occasion: null, pieces: NO_PIECES })
  const [outfit, setOutfit] = useState(start)
  const [withWishlist, setWithWishlist] = useState(false)
  const [season, setSeason] = useState(() => startSeason ?? seasonOf(new Date()))
  const [showScore, setShowScore] = useState(false)
  const [busy, setBusy] = useState<'save' | 'delete' | null>(null)
  const [error, setError] = useState('')
  const dirty = JSON.stringify(outfit) !== JSON.stringify(start)

  useEffect(() => {
    onDirtyChange(dirty)
    return () => onDirtyChange(false)
  }, [dirty, onDirtyChange])

  const worn = wearing(outfit.pieces, garments)
  const empty = Object.keys(worn).length === 0
  const notes = outfitNotes(worn)
  const score = scoreOutfit(worn, outfit.occasion, season)

  const wear = (slot: Slot, garment: Garment | null) => setOutfit((o) => ({ ...o, pieces: putOn(o.pieces, slot, garment) }))
  const choices = (slot: Slot) => choicesFor(slot, garments, withWishlist, outfit.pieces[slot])

  function onSwipe(slot: Slot, step: 1 | -1) {
    const next = neighbour(choices(slot), outfit.pieces[slot], step)
    if (next && busy === null) wear(slot, next)
  }

  async function run(kind: 'save' | 'delete', failed: string, work: () => Promise<void>) {
    setBusy(kind)
    setError('')
    try {
      await work()
    } catch (ex) {
      setError(`${failed} ${describeLoadError(ex, navigator.onLine).message}`)
      setBusy(null)
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    // Leaves out garments deleted in the meantime; the database would refuse them.
    const pieces = Object.fromEntries(SLOTS.map((slot) => [slot, worn[slot]?.id ?? null])) as Outfit['pieces']
    const next = { ...outfit, name: outfit.name?.trim() || null, pieces }
    void run('save', 'Not saved.', async () => {
      await saveOutfit(next)
      onSaved(next)
    })
  }

  function onDelete() {
    if (!window.confirm(`Delete "${outfitTitle(start)}"? Your garments stay.`)) return
    void run('delete', 'Not deleted.', async () => {
      await deleteOutfit(start.id)
      onDeleted(start.id)
    })
  }

  return (
    <form onSubmit={onSubmit}>
      <button type="button" style={{ ...btnSecondary, marginBottom: 16 }} onClick={onClose}>
        Back
      </button>
      <fieldset disabled={busy !== null} style={{ border: 'none', minWidth: 0, display: 'grid', gap: 20 }}>
        {/* Stays in view while the pieces below are being chosen. */}
        <div style={{ position: 'sticky', top: 'calc(53px + env(safe-area-inset-top))', zIndex: 5, background: C.bg, paddingBottom: 8 }}>
          <div style={{ height: '42dvh' }}>
            {empty ? (
              <div style={{ height: '100%', display: 'grid', placeContent: 'center', background: C.surface, borderRadius: 6, color: C.muted }}>
                Choose your first piece below
              </div>
            ) : showScore && score ? (
              <ScorePanel
                score={score}
                swap={bestSwap(outfit.pieces, garments, outfit.occasion, season, withWishlist)}
                missing={missingPiece(outfit.pieces, garments, outfit.occasion, season)}
                season={season}
                onSeason={setSeason}
                onSwap={(swap) => {
                  wear(swap.slot, swap.to)
                  setShowScore(false)
                }}
              />
            ) : (
              <FlatLay worn={worn} onSwipe={onSwipe} />
            )}
          </div>
          {!empty && (
            <ScoreBar score={score} missing={missingSlots(worn)} open={showScore} onToggle={() => setShowScore((s) => !s)} />
          )}
          {notes.map((note) => (
            <p key={note} style={{ color: C.muted, fontSize: 14, marginTop: 6 }}>
              {note}
            </p>
          ))}
        </div>

        {SLOTS.map((slot) => (
          <SlotPicker
            key={slot}
            slot={slot}
            choices={slot === 'bottom' && wearsSuit(worn) ? null : choices(slot)}
            current={worn[slot]?.id ?? null}
            onChoose={(g) => wear(slot, g)}
          />
        ))}
        {garments.some((g) => g.status === 'wishlist') && (
          <label style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 44 }}>
            <input
              type="checkbox"
              checked={withWishlist}
              onChange={(e) => setWithWishlist(e.target.checked)}
              style={{ width: 22, height: 22, accentColor: C.olive }}
            />
            Include wishlist pieces
          </label>
        )}

        <Choice
          label="Occasion (optional)"
          values={OCCASIONS}
          labels={OCCASION_LABEL}
          value={outfit.occasion}
          onChange={(v) => setOutfit((o) => ({ ...o, occasion: v === o.occasion ? null : v }))}
        />
        <Text label="Name (optional)" value={outfit.name ?? ''} onChange={(v) => setOutfit((o) => ({ ...o, name: v || null }))} />

        <div style={{ display: 'grid', gap: 12 }}>
          {error && <ErrorText>{error}</ErrorText>}
          <button type="submit" disabled={empty || (saved !== null && !dirty)} style={btnPrimary}>
            {busy === 'save' ? 'Saving…' : saved ? 'Save changes' : 'Save outfit'}
          </button>
          {saved && (
            <button type="button" style={{ ...btnSecondary, color: C.error }} onClick={onDelete}>
              {busy === 'delete' ? 'Deleting…' : 'Delete outfit'}
            </button>
          )}
        </div>
      </fieldset>
    </form>
  )
}

// A strip of pictures to scroll through. Tapping the chosen one takes it off.
function SlotPicker({ slot, choices, current, onChoose }: {
  slot: Slot
  choices: Garment[] | null // null when a suit already covers the slot
  current: string | null
  onChoose: (garment: Garment | null) => void
}) {
  return (
    <div role="group" aria-label={SLOT_LABEL[slot]} style={{ minWidth: 0 }}>
      <div style={lbl}>{SLOT_LABEL[slot]}</div>
      {choices === null || choices.length === 0 ? (
        <p style={{ color: C.muted, fontSize: 14 }}>{choices === null ? 'Part of the suit' : 'Nothing available'}</p>
      ) : (
        <div style={{ display: 'flex', gap: 8, overflowX: 'auto', padding: 3, margin: -3 }}>
          {choices.map((g) => {
            const selected = g.id === current
            return (
              <button
                key={g.id}
                type="button"
                aria-pressed={selected}
                aria-label={garmentTitle(g)}
                onClick={() => onChoose(selected ? null : g)}
                style={{
                  flex: '0 0 76px',
                  height: 76,
                  padding: 5,
                  background: C.picture,
                  border: `3px solid ${selected ? C.olive : 'transparent'}`,
                  borderRadius: 6,
                  color: C.text,
                  fontSize: 11,
                  overflow: 'hidden',
                  cursor: 'pointer',
                }}
              >
                {g.pictureUrl ? (
                  <img src={g.pictureUrl} alt="" loading="lazy" style={{ display: 'block', width: '100%', height: '100%', objectFit: 'contain' }} />
                ) : (
                  garmentTitle(g)
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
