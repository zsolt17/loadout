import { currentOccasion } from '../engine/outfits'
import type { Outfit } from '../engine/outfits'
import type { PrettifyJob } from '../engine/prettify'
import type { Garment, GarmentDetails, Look, NewGarment } from '../engine/types'

// Pure row <-> app-object conversion. Rows are snake_case, app objects camelCase.

// What the edge function returns for the "tags" job; its keys are column names.
export interface TagsRow {
  name: GarmentDetails['name']
  category: GarmentDetails['category']
  subcategory: GarmentDetails['subcategory']
  color_main: GarmentDetails['colorMain']
  color_secondary: GarmentDetails['colorSecondary']
  pattern: GarmentDetails['pattern']
  formality: GarmentDetails['formality']
  warmth: GarmentDetails['warmth']
  surface: GarmentDetails['surface']
  fit: GarmentDetails['fit']
  material: GarmentDetails['material']
  brand: GarmentDetails['brand']
  size: GarmentDetails['size']
}

export interface GarmentEditRow extends TagsRow {
  shade: NewGarment['shade']
  notes: string | null
}

export interface GarmentWriteRow extends GarmentEditRow {
  id: string
  photo_path: string
  cutout_path: string | null
}

export interface GarmentRow extends GarmentWriteRow {
  pretty_path: string | null
  look: Look
  created_at: string
  updated_at: string
}

export function rowToDetails(row: TagsRow): GarmentDetails {
  return {
    name: row.name,
    category: row.category,
    subcategory: row.subcategory,
    colorMain: row.color_main,
    colorSecondary: row.color_secondary,
    pattern: row.pattern,
    formality: row.formality,
    warmth: row.warmth,
    surface: row.surface,
    fit: row.fit,
    material: row.material,
    brand: row.brand,
    size: row.size,
  }
}

export function rowToGarment(row: GarmentRow, pictureUrl: string | null): Garment {
  return {
    ...rowToDetails(row),
    id: row.id,
    shade: row.shade,
    notes: row.notes,
    pictureUrl,
    look: row.look,
    hasPretty: row.pretty_path !== null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export const shownPath = (row: GarmentRow): string =>
  (row.look === 'pretty' ? row.pretty_path : null) ?? row.cutout_path ?? row.photo_path

export function editToRow(g: NewGarment): GarmentEditRow {
  return {
    name: g.name,
    category: g.category,
    subcategory: g.subcategory,
    color_main: g.colorMain,
    color_secondary: g.colorSecondary,
    pattern: g.pattern,
    formality: g.formality,
    warmth: g.warmth,
    surface: g.surface,
    fit: g.fit,
    material: g.material,
    brand: g.brand,
    size: g.size,
    shade: g.shade,
    notes: g.notes,
  }
}

export function garmentToRow(
  id: string,
  g: NewGarment,
  paths: { photo: string; cutout: string | null }
): GarmentWriteRow {
  return { id, ...editToRow(g), photo_path: paths.photo, cutout_path: paths.cutout }
}

export interface PrettifyJobRow {
  id: string
  garment_id: string
  status: PrettifyJob['status']
  error: string | null
  created_at: string
}

export const rowToPrettifyJob = (row: PrettifyJobRow): PrettifyJob => ({
  id: row.id,
  garmentId: row.garment_id,
  status: row.status,
  error: row.error,
  createdAt: row.created_at,
})

export interface OutfitRow {
  id: string
  name: string | null
  occasion: string | null
  outer_id: string | null
  mid_id: string | null
  top_id: string | null
  base_id: string | null
  bottom_id: string | null
  shoes_id: string | null
  belt_id: string | null
  tie_id: string | null
}

export function rowToOutfit(row: OutfitRow): Outfit {
  return {
    id: row.id,
    name: row.name,
    occasion: currentOccasion(row.occasion),
    pieces: {
      outer: row.outer_id,
      mid: row.mid_id,
      top: row.top_id,
      base: row.base_id,
      bottom: row.bottom_id,
      shoes: row.shoes_id,
      belt: row.belt_id,
      tie: row.tie_id,
    },
  }
}

export function outfitToRow({ id, name, occasion, pieces }: Outfit): OutfitRow {
  return {
    id,
    name,
    occasion,
    outer_id: pieces.outer,
    mid_id: pieces.mid,
    top_id: pieces.top,
    base_id: pieces.base,
    bottom_id: pieces.bottom,
    shoes_id: pieces.shoes,
    belt_id: pieces.belt,
    tie_id: pieces.tie,
  }
}
