import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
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
  outfitTitle,
  putOn,
  wearing,
  wearsSuit,
} from '../engine/outfits'
import type { Outfit, Slot } from '../engine/outfits'
import type { Season } from '../engine/score'
import { missingPiece, missingSlots, scoreOutfit, seasonOf, upgrades } from '../engine/score'
import type { Garment } from '../engine/types'
import { FlatLay } from './FlatLay'
import { Choice, ErrorText, Text } from './GarmentFields'
import { NextStep, ScoreBar, ScorePanel } from './ScorePanel'
import { C, btnPrimary, btnSecondary, cutoutStyle, lbl } from './theme'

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
  const score = scoreOutfit(worn, outfit.occasion, season)

  // Tries many combinations, so not on every keystroke in the name.
  const { pieces, occasion } = outfit
  const next = useMemo(
    () => ({ options: upgrades(pieces, garments, occasion, season), missing: missingPiece(pieces, garments, occasion, season) }),
    [pieces, garments, occasion, season]
  )

  const wear = (slot: Slot, garment: Garment | null) => setOutfit((o) => ({ ...o, pieces: putOn(o.pieces, slot, garment) }))
  const choices = (slot: Slot) => choicesFor(slot, garments)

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
        <ShrinkingHeader full={showScore}>
          <div style={{ flex: 1, minHeight: 0 }}>
            {empty ? (
              <div style={{ height: '100%', display: 'grid', placeContent: 'center', background: C.surface, borderRadius: 12, color: C.muted }}>
                Choose your first piece below
              </div>
            ) : showScore && score ? (
              <ScorePanel score={score} season={season} onSeason={setSeason} />
            ) : (
              <FlatLay worn={worn} onSwipe={onSwipe} />
            )}
          </div>
          {!empty && (
            <ScoreBar score={score} missing={missingSlots(worn)} open={showScore} onToggle={() => setShowScore((s) => !s)} />
          )}
        </ShrinkingHeader>

        {score && (
          <NextStep
            score={score}
            {...next}
            onApply={(changes) => {
              changes.forEach((c) => wear(c.slot, c.to))
              setShowScore(false)
            }}
          />
        )}

        {SLOTS.map((slot) => (
          <SlotPicker
            key={slot}
            slot={slot}
            choices={slot === 'bottom' && wearsSuit(worn) ? null : choices(slot)}
            current={worn[slot]?.id ?? null}
            onChoose={(g) => wear(slot, g)}
          />
        ))}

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

// The outfit stays in view while the pieces below are being chosen. It gives up its
// height to them as they scroll up, down to 30% of the screen, and takes it back.
// The outer box keeps its size, so the page never jumps.
function ShrinkingHeader({ full, children }: { full: boolean; children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const fit = () => {
      if (!outer.current?.parentElement || !inner.current) return
      const scrolled = outer.current.getBoundingClientRect().top - outer.current.parentElement.getBoundingClientRect().top
      inner.current.style.height = full ? '100%' : `max(30dvh, 100% - ${Math.max(0, scrolled)}px)`
    }
    fit()
    window.addEventListener('scroll', fit, { passive: true })
    window.addEventListener('resize', fit)
    return () => {
      window.removeEventListener('scroll', fit)
      window.removeEventListener('resize', fit)
    }
  }, [full])

  return (
    <div ref={outer} style={{ position: 'sticky', top: 'calc(53px + env(safe-area-inset-top))', zIndex: 5, height: 'calc(42dvh + 60px)', pointerEvents: 'none' }}>
      <div ref={inner} style={{ height: '100%', display: 'flex', flexDirection: 'column', background: C.bg, paddingBottom: 8, pointerEvents: 'auto' }}>
        {children}
      </div>
    </div>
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
        <p style={{ color: C.muted, fontSize: 14 }}>{choices === null ? 'Part of the suit' : 'Nothing here yet'}</p>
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
                  borderRadius: 12,
                  color: C.text,
                  fontSize: 11,
                  overflow: 'hidden',
                  cursor: 'pointer',
                }}
              >
                {g.pictureUrl ? (
                  <img src={g.pictureUrl} alt="" loading="lazy" style={cutoutStyle} />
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
