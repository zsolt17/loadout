// Every database read and write. All functions return app objects and throw on
// error. Any write added here must call assertWritable() (supabase.ts) first.
import { supabase } from './supabase'
import { rowToGarment } from './mappers'
import type { GarmentRow } from './mappers'
import type { Garment } from '../engine/types'

export async function getGarments(): Promise<Garment[]> {
  const { data, error, status } = await supabase
    .from('garments')
    .select('id, name, category, status, created_at, updated_at')
    .order('created_at', { ascending: false })
    .overrideTypes<GarmentRow[], { merge: false }>()
  // The HTTP status lives on the response; the UI needs it to explain the failure.
  if (error) throw Object.assign(new Error(error.message), { status })
  return data.map(rowToGarment)
}
