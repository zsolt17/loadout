// Every database, storage and edge-function call. All functions return app objects
// and throw on error. Writes and paid calls must call assertWritable() first.
import { FunctionsHttpError } from '@supabase/supabase-js'
import { assertWritable, supabase } from './supabase'
import { editToRow, garmentToRow, outfitToRow, rowToDetails, rowToGarment, rowToOutfit, rowToPrettifyJob, shownPath } from './mappers'
import type { GarmentRow, OutfitRow, PrettifyJobRow, TagsRow } from './mappers'
import { monthStartISO } from '../engine/ai-spend'
import type { UsageRow } from '../engine/ai-spend'
import type { Outfit } from '../engine/outfits'
import type { PrettifyJob } from '../engine/prettify'
import { parseProfile } from '../engine/style'
import type { StyleProfile } from '../engine/style'
import type { RawLook } from '../engine/stylist'
import type { Garment, GarmentDetails, Look, NewGarment } from '../engine/types'

const BUCKET = 'garments'

// How long picture links work. App.tsx reloads the list before they run out.
export const PICTURE_LINK_SECONDS = 60 * 60

const GARMENT_COLUMNS =
  'id, name, category, subcategory, color_main, color_secondary, pattern, formality, warmth, surface, fit, shade, material, brand, size, notes, photo_path, cutout_path, pretty_path, look, created_at, updated_at'

// Keeps the HTTP status with the message; describeLoadError() needs it.
const failure = (error: { message: string }, status: number) => Object.assign(new Error(error.message), { status })

// Storage errors carry no status when the request never got an answer.
const storageFailure = (error: { message: string }) => failure(error, (error as { status?: number }).status ?? 0)

async function toGarments(rows: GarmentRow[]): Promise<Garment[]> {
  if (rows.length === 0) return []
  const paths = rows.map(shownPath)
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

const pictureFiles = (userId: string, id: string) => ({
  photo: `${userId}/${id}/photo.jpg`,
  cutout: `${userId}/${id}/cutout.png`,
})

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
  const own = pictureFiles(userId, id)
  const paths = { photo: own.photo, cutout: pictures.cutout ? own.cutout : null }
  // Clears leftovers of an earlier attempt; removing nothing is not an error.
  const folder = Object.values(own)
  await files.remove(folder)
  const uploads = await Promise.all([
    files.upload(paths.photo, pictures.photo, { contentType: 'image/jpeg' }),
    paths.cutout && pictures.cutout ? files.upload(paths.cutout, pictures.cutout, { contentType: 'image/png' }) : null,
  ])
  const uploadError = uploads.find((u) => u?.error)?.error
  if (uploadError) {
    await files.remove(folder)
    throw storageFailure(uploadError)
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

// Access rules make a write to a missing row a silent no-op, so count what changed.
function assertChanged(rows: unknown[], expected: number) {
  if (rows.length !== expected) throw new Error('This garment no longer exists. Reopen the app to refresh the list.')
}

export async function updateGarment(id: string, garment: NewGarment): Promise<void> {
  assertWritable()
  const { data, error, status } = await supabase.from('garments').update(editToRow(garment)).eq('id', id).select('id')
  if (error) throw failure(error, status)
  assertChanged(data, 1)
}

// Pictures first: if a step fails, the garment is still listed and can be deleted
// again. The other way round, private photos could stay behind unseen.
export async function deleteGarment(id: string, userId: string): Promise<void> {
  assertWritable()
  const bucket = supabase.storage.from(BUCKET)
  // Listed, because prettified pictures have names of their own.
  const found = await bucket.list(`${userId}/${id}`)
  if (found.error) throw storageFailure(found.error)
  const files = await bucket.remove([
    ...new Set([...Object.values(pictureFiles(userId, id)), ...found.data.map((f) => `${userId}/${id}/${f.name}`)]),
  ])
  if (files.error) throw storageFailure(files.error)
  const { error, status } = await supabase.from('garments').delete().eq('id', id)
  if (error) throw failure(error, status)
}

// Shows the prettified picture or goes back to the original look. Touches nothing else.
export async function setLook(id: string, look: Look): Promise<Garment> {
  assertWritable()
  const { data, error, status } = await supabase
    .from('garments')
    .update({ look })
    .eq('id', id)
    .select(GARMENT_COLUMNS)
    .overrideTypes<GarmentRow[], { merge: false }>()
  if (error) throw failure(error, status)
  assertChanged(data, 1)
  return (await toGarments(data))[0]
}

// ---- Outfits -----------------------------------------------------------------
export async function getOutfits(): Promise<Outfit[]> {
  const { data, error, status } = await supabase
    .from('outfits')
    .select('id, name, occasion, outer_id, mid_id, top_id, base_id, bottom_id, shoes_id, belt_id, tie_id')
    .order('created_at', { ascending: false })
    .overrideTypes<OutfitRow[], { merge: false }>()
  if (error) throw failure(error, status)
  return data.map(rowToOutfit)
}

// Creates or replaces. Pass the same id when retrying.
export async function saveOutfit(outfit: Outfit): Promise<void> {
  assertWritable()
  const { error, status } = await supabase.from('outfits').upsert(outfitToRow(outfit))
  if (error) throw failure(error, status)
}

export async function deleteOutfit(id: string): Promise<void> {
  assertWritable()
  const { error, status } = await supabase.from('outfits').delete().eq('id', id)
  if (error) throw failure(error, status)
}

// ---- Style -------------------------------------------------------------------
// Null when the quiz was never taken.
export async function getStyleProfile(): Promise<StyleProfile | null> {
  const { data, error, status } = await supabase.from('style_profiles').select('profile').maybeSingle<{ profile: unknown }>()
  if (error) throw failure(error, status)
  return data && parseProfile(data.profile)
}

export async function saveStyleProfile(userId: string, profile: StyleProfile): Promise<void> {
  assertWritable()
  const { error, status } = await supabase.from('style_profiles').upsert({ user_id: userId, profile })
  if (error) throw failure(error, status)
}

// ---- AI jobs (paid) ----------------------------------------------------------
async function callFunction<T>(name: string, body: FormData | object): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body })
  if (!error) return data as T
  if (error instanceof FunctionsHttpError) {
    const response = error.context as Response
    const answer = (await response.json().catch(() => null)) as { message?: string } | null
    throw new Error(answer?.message ?? `The AI service failed (${response.status}).`)
  }
  throw Object.assign(new Error('The AI service could not be reached.'), { temporary: true })
}

async function runJob<T>(job: 'cutout' | 'tags' | 'style', add: (body: FormData) => void): Promise<T> {
  assertWritable()
  const body = new FormData()
  body.append('job', job)
  add(body)
  return callFunction<T>('garment-intake', body)
}

const jpegFile = (picture: Blob) => new File([picture], 'photo.jpg', { type: 'image/jpeg' })
const withPhoto = (photo: Blob) => (body: FormData) => body.append('photo', jpegFile(photo))

// The garment on a transparent background, as a PNG data URI.
export async function removeBackground(photo: Blob): Promise<string> {
  return (await runJob<{ cutout: string }>('cutout', withPhoto(photo))).cutout
}

export async function describePhoto(photo: Blob): Promise<GarmentDetails> {
  return rowToDetails((await runJob<{ tags: TagsRow }>('tags', withPhoto(photo))).tags)
}

export async function askStylist(brief: string, sheets: Blob[]): Promise<RawLook[]> {
  const answer = await runJob<{ looks: RawLook[] }>('style', (body) => {
    body.append('brief', brief)
    sheets.forEach((s) => body.append('sheet', jpegFile(s)))
  })
  return answer.looks
}

export async function getMonthlyUsage(): Promise<UsageRow[]> {
  const { data, error, status } = await supabase
    .from('ai_usage')
    .select('kind, cost_usd')
    .gte('created_at', monthStartISO(new Date()))
  if (error) throw failure(error, status)
  return data
}

// ---- Prettify ----------------------------------------------------------------
// Jobs the user still has to hear about, newest first.
export async function getPrettifyJobs(): Promise<PrettifyJob[]> {
  const { data, error, status } = await supabase
    .from('prettify_jobs')
    .select('id, garment_id, status, error, created_at')
    .in('status', ['queued', 'running', 'ready', 'failed'])
    .order('created_at', { ascending: false })
    .overrideTypes<PrettifyJobRow[], { merge: false }>()
  if (error) throw failure(error, status)
  return data.map(rowToPrettifyJob)
}

async function prettify(action: 'start' | 'status' | 'accept' | 'reject', id: string): Promise<PrettifyJob> {
  assertWritable()
  return rowToPrettifyJob(await callFunction<PrettifyJobRow>('garment-prettify', { action, id }))
}

// Paid. Asking again while a job is under way returns that job.
export const startPrettify = (garmentId: string) => prettify('start', garmentId)
export const checkPrettify = (jobId: string) => prettify('status', jobId)
export const rejectPrettify = (jobId: string) => prettify('reject', jobId)

const prettifyFiles = (userId: string, job: PrettifyJob) => ({
  result: `${userId}/${job.garmentId}/result-${job.id}.png`,
  pretty: `${userId}/${job.garmentId}/pretty-${job.id}.png`,
})

// Links for the review. `pretty` exists only if the cropped result was stored before.
export async function getPrettifyLinks(userId: string, job: PrettifyJob) {
  const { result, pretty } = prettifyFiles(userId, job)
  const cutout = pictureFiles(userId, job.garmentId).cutout
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls([result, pretty, cutout], PICTURE_LINK_SECONDS)
  if (error) throw storageFailure(error)
  const link = (path: string) => data.find((d) => d.path === path)?.signedUrl || null
  return { result: link(result), pretty: link(pretty), cutout: link(cutout) }
}

export async function storePretty(userId: string, job: PrettifyJob, picture: Blob): Promise<void> {
  assertWritable()
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(prettifyFiles(userId, job).pretty, picture, { contentType: 'image/png' })
  // Already there: an earlier try stored it and its answer got lost.
  if (error && !/exists/i.test(error.message)) throw storageFailure(error)
}

// Makes the stored picture the one to show, and returns the garment with it.
export async function acceptPrettify(job: PrettifyJob): Promise<Garment> {
  await prettify('accept', job.id)
  const { data, error, status } = await supabase
    .from('garments')
    .select(GARMENT_COLUMNS)
    .eq('id', job.garmentId)
    .single()
    .overrideTypes<GarmentRow, { merge: false }>()
  if (error) throw failure(error, status)
  return (await toGarments([data]))[0]
}
