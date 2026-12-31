import type { Category, Garment, Status } from '../engine/types'

// Pure row <-> app-object conversion. Rows are snake_case, app objects camelCase.
export interface GarmentRow {
  id: string
  name: string | null
  category: Category
  status: Status
  created_at: string
  updated_at: string
}

export function rowToGarment(row: GarmentRow): Garment {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}
