import { useState } from 'react'
import type { Category, Garment } from '../engine/types'
import { NO_FILTERS, filterGarments } from '../engine/wardrobe'
import { Tile, TypeChips } from './Wardrobe'

// The wardrobe to choose one garment from.
export function GarmentPicker({ garments, onChoose }: { garments: Garment[]; onChoose: (garment: Garment) => void }) {
  const [category, setCategory] = useState<Category | null>(null)
  return (
    <>
      <TypeChips garments={garments} value={category} onChange={setCategory} />
      <ul style={{ listStyle: 'none', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: '20px 10px' }}>
        {filterGarments(garments, { ...NO_FILTERS, category }).map((g) => (
          <li key={g.id} style={{ minWidth: 0 }}>
            <Tile garment={g} onOpen={() => onChoose(g)} />
          </li>
        ))}
      </ul>
    </>
  )
}
