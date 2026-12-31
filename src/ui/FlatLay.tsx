import { useRef } from 'react'
import type { CSSProperties, TouchEvent } from 'react'
import { garmentTitle } from '../engine/garments'
import type { Slot, Wearing } from '../engine/outfits'
import { C } from './theme'

const SWIPE_PX = 40

const row: CSSProperties = { display: 'flex', justifyContent: 'center', gap: '3%', minHeight: 0 }
const column: CSSProperties = { display: 'flex', flexDirection: 'column', gap: '4%', flex: '1 1 0', minWidth: 0 }

// The pieces laid out as on a bed: upper body on top, pants beside the small
// things below. Empty slots take no space. A piece can be swiped to change it.
export function FlatLay({ worn, onSwipe }: { worn: Wearing; onSwipe?: (slot: Slot, step: 1 | -1) => void }) {
  const has = (...slots: Slot[]) => slots.some((s) => worn[s])
  const piece = (slot: Slot, grow = 1) => <Piece key={slot} slot={slot} worn={worn} grow={grow} onSwipe={onSwipe} />
  return (
    <div
      style={{ display: 'flex', flexDirection: 'column', gap: '2%', width: '100%', height: '100%', padding: '3%', background: C.picture, borderRadius: 6 }}
    >
      {has('outer', 'mid', 'top', 'base') && (
        <div style={{ ...row, flex: '11 1 0' }}>
          {piece('outer')}
          {piece('mid')}
          {piece('top')}
          {piece('base')}
        </div>
      )}
      {has('bottom', 'shoes', 'belt', 'tie') && (
        <div style={{ ...row, flex: '10 1 0' }}>
          {piece('bottom')}
          {has('shoes', 'belt', 'tie') && (
            <div style={column}>
              {has('belt', 'tie') && (
                <div style={{ ...row, flex: '2 1 0' }}>
                  {piece('belt')}
                  {piece('tie')}
                </div>
              )}
              {piece('shoes', 3)}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function Piece({ slot, worn, grow, onSwipe }: {
  slot: Slot
  worn: Wearing
  grow: number
  onSwipe?: (slot: Slot, step: 1 | -1) => void
}) {
  const start = useRef<{ x: number; y: number } | null>(null)
  const garment = worn[slot]
  if (!garment) return null

  const onTouchStart = (e: TouchEvent) => {
    start.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null
  }
  const onTouchEnd = (e: TouchEvent) => {
    if (!start.current || !onSwipe) return
    const dx = e.changedTouches[0].clientX - start.current.x
    const dy = e.changedTouches[0].clientY - start.current.y
    start.current = null
    if (Math.abs(dx) >= SWIPE_PX && Math.abs(dx) > Math.abs(dy)) onSwipe(slot, dx < 0 ? 1 : -1)
  }

  return (
    <div
      data-slot={slot}
      onTouchStart={onSwipe && onTouchStart}
      onTouchEnd={onSwipe && onTouchEnd}
      style={{ flex: `${grow} 1 0`, minWidth: 0, minHeight: 0, display: 'grid', placeItems: 'center', fontSize: 12, touchAction: onSwipe ? 'pan-y' : undefined }}
    >
      {garment.pictureUrl ? (
        <img
          src={garment.pictureUrl}
          alt={garmentTitle(garment)}
          draggable={false}
          style={{ width: '100%', height: '100%', minHeight: 0, objectFit: 'contain' }}
        />
      ) : (
        garmentTitle(garment)
      )}
    </div>
  )
}
