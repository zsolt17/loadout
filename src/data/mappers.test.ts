import type { Outfit } from '../engine/outfits'
import type { NewGarment } from '../engine/types'
import { garmentToRow, outfitToRow, rowToGarment, rowToOutfit } from './mappers'

const garment: NewGarment = {
  name: null,
  category: 'shoes',
  subcategory: 'chelsea boot',
  colorMain: 'black',
  colorSecondary: 'brown',
  pattern: 'solid',
  formality: 4,
  warmth: 'all',
  material: 'leather',
  brand: null,
  size: '43',
  notes: 'resole',
}
const paths = { photo: 'u/g1/photo.jpg', cutout: null }

it('writes a garment as a row', () => {
  expect(garmentToRow('g1', garment, paths)).toMatchObject({
    id: 'g1',
    color_main: 'black',
    color_secondary: 'brown',
    photo_path: 'u/g1/photo.jpg',
    cutout_path: null,
  })
})

it('reads the same garment back unchanged', () => {
  const row = { ...garmentToRow('g1', garment, paths), created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-02T00:00:00Z' }
  expect(rowToGarment(row, 'https://picture')).toEqual({
    ...garment,
    id: 'g1',
    pictureUrl: 'https://picture',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-02T00:00:00Z',
  })
})

it('writes an outfit and reads it back unchanged', () => {
  const outfit: Outfit = {
    id: 'o1',
    name: 'Monday',
    occasion: 'office',
    pieces: { outer: 'a', mid: 'b', top: 'c', base: 'g', bottom: 'd', shoes: 'e', belt: 'f', tie: null },
  }
  expect(outfitToRow(outfit)).toMatchObject({ outer_id: 'a', base_id: 'g', shoes_id: 'e', tie_id: null })
  expect(rowToOutfit(outfitToRow(outfit))).toEqual(outfit)
  expect(rowToOutfit({ ...outfitToRow(outfit), occasion: 'wedding' })).toEqual({ ...outfit, occasion: 'formal' })
  expect(rowToOutfit({ ...outfitToRow(outfit), occasion: null }).occasion).toBeNull()
})
