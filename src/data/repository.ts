// Every database, storage and edge-function call. All functions return app objects
// and throw on error. Writes and paid calls must call assertWritable() first.
import { FunctionsHttpError } from '@supabase/supabase-js'
import { assertWritable, supabase } from './supabase'
import { garmentToRow, rowToDetails, rowToGarment } from './mappers'
import type { GarmentRow, TagsRow } from './mappers'
import { monthStartISO, sumCosts } from '../engine/ai-spend'
import type { Garment, GarmentDetails, NewGarment } from '../engine/types'

const BUCKET = 'garments'

// How long picture links work. App.tsx reloads the list before they run out.
export const PICTURE_LINK_SECONDS = 60 * 60

const GARMENT_COLUMNS =
  'id, name, category, subcategory, color_main, color_secondary, pattern, formality, warmth, material, brand, size, status, notes, photo_path, cutout_path, created_at, updated_at'

// Keeps the HTTP status with the message; describeLoadError() needs it.
const failure = (error: { message: string }, status: number) => Object.assign(new Error(error.message), { status })

async function toGarments(rows: GarmentRow[]): Promise<Garment[]> {
  if (rows.length === 0) return []
  const paths = rows.map((r) => r.cutout_path ?? r.photo_path)
  // Missing pictures should not hide the wardrobe, so failures leave a null link.
  const { data } = await supabase.storage.from(BUCKET).createSignedUrls(paths, PICTURE_LINK_SECONDS)
  const links = new Map((data ?? []).map((d) => [d.path, d.signedUrl || null]))
  return rows.map((r, i) => rowToGarment(r, links.get(paths[i]) ?? null))
}

export async function getGarments(): Promise<Garment[]> {
  const { data, error, status } = await supabase
    .from('garments')
    .select(GARMENT_COLUMNS)
    .order('created_at', { ascending: false })
    .overrideTypes<GarmentRow[], { merge: false }>()
  if (error) throw failure(error, status)
  return toGarments(data)
}

// Uploads the pictures, then saves the row. Pass the same id when retrying: the
// row is upserted, so a save whose answer got lost is not stored twice.
export async function saveGarment(
  id: string,
  userId: string,
  garment: NewGarment,
  pictures: { photo: Blob; cutout: Blob | null }
): Promise<Garment> {
  assertWritable()
  const files = supabase.storage.from(BUCKET)
  const paths = {
    photo: `${userId}/${id}/photo.jpg`,
    cutout: pictures.cutout ? `${userId}/${id}/cutout.png` : null,
  }
  // Clears leftovers of an earlier attempt; removing nothing is not an error.
  const folder = [`${userId}/${id}/photo.jpg`, `${userId}/${id}/cutout.png`]
  await files.remove(folder)
  const uploads = await Promise.all([
    files.upload(paths.photo, pictures.photo, { contentType: 'image/jpeg' }),
    paths.cutout && pictures.cutout ? files.upload(paths.cutout, pictures.cutout, { contentType: 'image/png' }) : null,
  ])
  const uploadError = uploads.find((u) => u?.error)?.error
  if (uploadError) {
    await files.remove(folder)
    // Storage errors carry no status when the request never got an answer.
    throw failure(uploadError, (uploadError as { status?: number }).status ?? 0)
  }
  const { data, error, status } = await supabase
    .from('garments')
    .upsert(garmentToRow(id, garment, paths))
    .select(GARMENT_COLUMNS)
    .single()
    .overrideTypes<GarmentRow, { merge: false }>()
  if (error) {
    // Only a 4xx proves the row was not saved. Otherwise it may exist, so its
    // pictures must stay.
    if (status >= 400 && status < 500) await files.remove(folder)
    throw failure(error, status)
  }
  return (await toGarments([data]))[0]
}

// ---- AI jobs (paid) ----------------------------------------------------------
async function runJob<T>(job: 'cutout' | 'tags', photo: Blob): Promise<T> {
  assertWritable()
  const body = new FormData()
  body.append('job', job)
  body.append('photo', new File([photo], 'photo.jpg', { type: 'image/jpeg' }))
  const { data, error } = await supabase.functions.invoke('garment-intake', { body })
  if (!error) return data as T
  if (error instanceof FunctionsHttpError) {
    const response = error.context as Response
    const answer = (await response.json().catch(() => null)) as { message?: string } | null
    throw new Error(answer?.message ?? `The AI service failed (${response.status}).`)
  }
  throw new Error('The AI service could not be reached.')
}

// The garment on a transparent background, as a PNG data URI.
export async function removeBackground(photo: Blob): Promise<string> {
  return (await runJob<{ cutout: string }>('cutout', photo)).cutout
}

export async function describePhoto(photo: Blob): Promise<GarmentDetails> {
  return rowToDetails((await runJob<{ tags: TagsRow }>('tags', photo)).tags)
}

export async function getMonthlyAiSpend(): Promise<number> {
  const { data, error, status } = await supabase
    .from('ai_usage')
    .select('cost_usd')
    .gte('created_at', monthStartISO(new Date()))
  if (error) throw failure(error, status)
  return sumCosts(data)
}
