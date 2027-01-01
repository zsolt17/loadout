import type { Outfit } from '../engine/outfits'
import type { NewGarment } from '../engine/types'
import type { GarmentRow } from './mappers'
import { garmentToRow, outfitToRow, rowToGarment, rowToOutfit, shownPath } from './mappers'

const garment: NewGarment = {
  name: null,
  category: 'shoes',
  subcategory: 'chelsea boot',
  colorMain: 'black',
  colorSecondary: 'brown',
  pattern: 'solid',
  formality: 4,
  warmth: 'all',
  surface: 'leather',
  shade: 'dark',
  fit: null,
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
  const row: GarmentRow = { ...garmentToRow('g1', garment, paths), pretty_path: null, look: 'cutout', created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-02T00:00:00Z' }
  expect(rowToGarment(row, 'https://picture')).toEqual({
    ...garment,
    id: 'g1',
    pictureUrl: 'https://picture',
    look: 'cutout',
    hasPretty: false,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-02T00:00:00Z',
  })
})

it('shows the picture that was chosen', () => {
  const row: GarmentRow = { ...garmentToRow('g1', garment, { photo: 'photo', cutout: 'cutout' }), pretty_path: 'pretty', look: 'pretty', created_at: '', updated_at: '' }
  expect(shownPath(row)).toBe('pretty')
  expect(shownPath({ ...row, look: 'cutout' })).toBe('cutout')
  expect(shownPath({ ...row, look: 'cutout', cutout_path: null })).toBe('photo')
})

// Saving tags must never touch the pictures, nor the other way round.
it('leaves the chosen picture out of every garment write', () => {
  expect(Object.keys(garmentToRow('g1', garment, paths))).not.toEqual(expect.arrayContaining(['look']))
  expect(Object.keys(garmentToRow('g1', garment, paths))).not.toEqual(expect.arrayContaining(['pretty_path']))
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
