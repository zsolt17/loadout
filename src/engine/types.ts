import type { CATEGORIES, STATUSES } from './garments'

export type Category = (typeof CATEGORIES)[number]
export type Status = (typeof STATUSES)[number]

export interface Garment {
  id: string
  name: string | null
  category: Category
  status: Status
  createdAt: string
  updatedAt: string
}
