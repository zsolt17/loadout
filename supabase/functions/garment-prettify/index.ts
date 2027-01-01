// Redraws a garment photo as a clean product picture, with fal.ai's queue.
// Actions: "start" a job for a garment, "status" of a job, "accept" or "reject" its result.
// The app sends ids only. The photo and the prompt come from the database.
import { withSupabase } from '@supabase/server'
import type { SupabaseContext } from '@supabase/server'
import { MONTHLY_CAP_USD } from '../garment-intake/config.ts'
import {
  CALL_TIMEOUT_MS,
  FAL_PRIVACY_HEADERS,
  GIVE_UP_MS,
  MAX_RUNS_PER_MONTH,
  POLL_MS,
  PRETTIFY,
  WATCH_MS,
} from './config.ts'
import { prettifyFailure } from './failures.ts'
import { limitReached } from './limits.ts'
import { prettifyPrompt } from './prompt.ts'

const BUCKET = 'garments'
const QUEUE = 'https://queue.fal.run/'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const JOB_COLUMNS = 'id, user_id, garment_id, status, fal_status_url, fal_response_url, result_path, error, created_at'

interface Job {
  id: string
  user_id: string
  garment_id: string
  status: 'queued' | 'running' | 'ready' | 'accepted' | 'rejected' | 'failed'
  fal_status_url: string | null
  fal_response_url: string | null
  result_path: string | null
  error: string | null
  created_at: string
}

interface GarmentRow {
  id: string
  category: string
  subcategory: string | null
  color_main: string
  photo_path: string
  pretty_path: string | null
}

// A message that is safe and useful to show in the app.
class JobError extends Error {
  constructor(message: string, readonly status = 502) {
    super(message)
  }
}

// `db` acts as the signed-in user, so access rules decide what it finds. `admin` passes
// them by and is only used on rows that `db` has found first.
interface Clients {
  db: SupabaseContext['supabase']
  admin: SupabaseContext['supabaseAdmin']
}

const isActive = (job: Job) => job.status === 'queued' || job.status === 'running'
const folder = (job: Job) => `${job.user_id}/${job.garment_id}`
const resultPath = (job: Job) => `${folder(job)}/result-${job.id}.png`
// The app uploads the cropped picture here before it accepts.
const prettyPath = (job: Job) => `${folder(job)}/pretty-${job.id}.png`

function falAuth(): Record<string, string> {
  const key = Deno.env.get('FAL_KEY')
  if (!key) throw new JobError('FAL_KEY is not set in the Supabase function secrets.', 500)
  return { Authorization: `Key ${key}` }
}

// fal tells where to ask about a job. The key goes along, so only to fal itself.
function falUrl(url: unknown): string {
  if (typeof url !== 'string' || !url.startsWith(QUEUE)) throw new JobError('fal.ai gave an unusable answer.')
  return url
}

// Changes a job only while it is in one of the given states. Null if it was not.
async function changeJob({ admin }: Clients, job: Job, from: Job['status'][], change: Record<string, unknown>): Promise<Job | null> {
  const { data, error } = await admin
    .from('prettify_jobs')
    .update(change)
    .eq('id', job.id)
    .in('status', from)
    .select(JOB_COLUMNS)
    .maybeSingle()
  if (error) throw new Error(`Could not update job ${job.id}: ${error.message}`)
  return data as Job | null
}

async function readJob(client: Clients['db'] | Clients['admin'], id: string): Promise<Job | null> {
  const { data, error } = await client.from('prettify_jobs').select(JOB_COLUMNS).eq('id', id).maybeSingle()
  if (error) throw new Error(`Could not read job ${id}: ${error.message}`)
  return data as Job | null
}

async function failJob(clients: Clients, job: Job, message: string): Promise<Job> {
  console.error('Prettify failed', job.id, message)
  return (await changeJob(clients, job, ['queued', 'running'], { status: 'failed', error: message })) ?? { ...job, status: 'failed', error: message }
}

async function countRun({ admin }: Clients, job: Job) {
  const { error } = await admin.from('ai_usage').insert({ user_id: job.user_id, kind: 'prettify', cost_usd: PRETTIFY.usdPerRun })
  if (error) console.error('Could not record AI cost', job.id, error.message)
}

async function removeFiles({ admin }: Clients, paths: (string | null)[]) {
  const files = paths.filter((p) => p !== null)
  if (files.length === 0) return
  const { error } = await admin.storage.from(BUCKET).remove(files)
  if (error) console.error('Could not remove files', error.message)
}

async function checkLimits({ db }: Clients) {
  const now = new Date()
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString()
  const { data, error } = await db.from('ai_usage').select('kind, cost_usd').gte('created_at', monthStart)
  // Without the total there is no limit, so do not spend.
  if (error) throw new JobError('Could not check the monthly AI budget.', 500)
  const problem = limitReached(data, { runs: MAX_RUNS_PER_MONTH, budgetUsd: MONTHLY_CAP_USD, usdPerRun: PRETTIFY.usdPerRun })
  if (problem) throw new JobError(problem, 429)
}

async function start(clients: Clients, userId: string, garmentId: string): Promise<Job> {
  const { db, admin } = clients
  const { data, error } = await db
    .from('garments')
    .select('id, category, subcategory, color_main, photo_path, pretty_path')
    .eq('id', garmentId)
    .maybeSingle()
  if (error) throw new Error(`Could not read the garment: ${error.message}`)
  const garment = data as GarmentRow | null
  if (!garment) throw new JobError('This garment no longer exists.', 404)
  const auth = falAuth()

  const active = async () => {
    const { data } = await db.from('prettify_jobs').select(JOB_COLUMNS).eq('garment_id', garmentId).in('status', ['queued', 'running']).maybeSingle()
    return data as Job | null
  }
  const running = await active()
  if (running) return running
  await checkLimits(clients)

  // Saved before fal is called. The database allows one job under way per garment, so
  // of two quick taps one gets through and the other receives the same job.
  const { data: created, error: refused } = await admin
    .from('prettify_jobs')
    .insert({ user_id: userId, garment_id: garmentId, model: PRETTIFY.model, cost_usd: PRETTIFY.usdPerRun })
    .select(JOB_COLUMNS)
    .single()
  if (refused) {
    const other = refused.code === '23505' ? await active() : null
    if (other) return other
    throw new Error(`Could not save the job: ${refused.message}`)
  }
  const job = created as Job

  const { data: link } = await admin.storage.from(BUCKET).createSignedUrl(garment.photo_path, 3600)
  if (!link) return failJob(clients, job, 'The photo of this garment could not be read.')

  let response: Response
  try {
    response = await fetch(QUEUE + PRETTIFY.model, {
      method: 'POST',
      headers: { ...auth, 'Content-Type': 'application/json', ...FAL_PRIVACY_HEADERS },
      body: JSON.stringify({
        prompt: prettifyPrompt({ category: garment.category, subcategory: garment.subcategory, colorMain: garment.color_main }),
        image_urls: [link.signedUrl],
        ...PRETTIFY.settings,
      }),
      signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
    })
  } catch {
    // fal may have accepted it all the same, so it counts.
    await countRun(clients, job)
    return failJob(clients, job, 'fal.ai did not answer. Try again in a minute.')
  }
  if (!response.ok) return failJob(clients, job, prettifyFailure(response.status, (await response.text()).slice(0, 500)))

  await countRun(clients, job)
  const ticket = await response.json().catch(() => null)
  let urls: { fal_status_url: string; fal_response_url: string }
  try {
    urls = { fal_status_url: falUrl(ticket?.status_url), fal_response_url: falUrl(ticket?.response_url) }
  } catch {
    return failJob(clients, job, 'fal.ai gave an unusable answer.')
  }
  const started = await changeJob(clients, job, ['queued'], { status: 'running', fal_request_id: ticket.request_id ?? null, ...urls })
  await replaceEarlier(clients, job)
  return started ?? job
}

// A new attempt takes the place of earlier results that were not accepted.
async function replaceEarlier(clients: Clients, job: Job) {
  const { data, error } = await clients.admin
    .from('prettify_jobs')
    .update({ status: 'rejected' })
    .eq('garment_id', job.garment_id)
    .neq('id', job.id)
    .in('status', ['ready', 'failed'])
    .select(JOB_COLUMNS)
  if (error) return console.error('Could not replace earlier jobs', error.message)
  await removeFiles(clients, (data as Job[]).flatMap((old) => [old.result_path, old.result_path && prettyPath(old)]))
}

// Asks fal about a job and fetches the finished picture into our own bucket.
async function check(clients: Clients, job: Job): Promise<Job> {
  if (!isActive(job)) return job
  const age = Date.now() - Date.parse(job.created_at)
  if (!job.fal_status_url || !job.fal_response_url) {
    // Still being submitted, unless the function was stopped halfway. Then fal may have accepted it.
    if (age < 2 * CALL_TIMEOUT_MS) return job
    const failed = await changeJob(clients, job, ['queued'], { status: 'failed', error: 'The job did not reach fal.ai. Try again.' })
    if (failed) await countRun(clients, job)
    return failed ?? job
  }

  const get = (url: string, headers = {}) => fetch(url, { headers, signal: AbortSignal.timeout(CALL_TIMEOUT_MS) })
  const later = () => (age > GIVE_UP_MS ? failJob(clients, job, 'fal.ai took too long. Try again.') : job)
  let picture: ArrayBuffer
  try {
    const status = await get(falUrl(job.fal_status_url), falAuth())
    if (!status.ok) {
      const detail = (await status.text()).slice(0, 500)
      return status.status >= 500 || status.status === 429 ? later() : failJob(clients, job, prettifyFailure(status.status, detail))
    }
    if ((await status.json()).status !== 'COMPLETED') return later()

    const answer = await get(falUrl(job.fal_response_url), falAuth())
    if (!answer.ok) return failJob(clients, job, prettifyFailure(answer.status, (await answer.text()).slice(0, 500)))
    const url = (await answer.json())?.images?.[0]?.url
    if (typeof url !== 'string' || !url.startsWith('https://')) return failJob(clients, job, 'fal.ai returned no picture.')
    const file = await get(url)
    if (!file.ok) return later()
    picture = await file.arrayBuffer()
  } catch (e) {
    if (e instanceof JobError) throw e
    console.error('fal did not answer', job.id, e instanceof Error ? e.message : e)
    return later()
  }

  const path = resultPath(job)
  const { error } = await clients.admin.storage.from(BUCKET).upload(path, picture, { contentType: 'image/png', upsert: true })
  if (error) {
    console.error('Could not store the result', job.id, error.message)
    return later()
  }
  const ready = await changeJob(clients, job, ['running', 'queued'], { status: 'ready', result_path: path })
  if (ready) return ready
  // Someone else finished it first, or the garment was deleted meanwhile.
  const now = await readJob(clients.admin, job.id)
  if (now?.result_path !== path || now.status !== 'ready') await removeFiles(clients, [path])
  return now ?? { ...job, status: 'rejected' }
}

// Collects the result even if the app is closed: fal deletes its copy after an hour.
async function watch(clients: Clients, job: Job) {
  const until = Date.now() + WATCH_MS
  let current = job
  while (isActive(current) && Date.now() < until) {
    await new Promise((resolve) => setTimeout(resolve, POLL_MS))
    try {
      current = await check(clients, current)
    } catch (e) {
      console.error('Watching failed', job.id, e)
    }
  }
}

async function accept(clients: Clients, job: Job): Promise<Job> {
  if (job.status === 'accepted') return job // the answer to an earlier try got lost
  if (job.status !== 'ready') throw new JobError('This picture can no longer be used. Try again.', 409)
  const { db, admin } = clients
  const path = prettyPath(job)
  const { data: link } = await admin.storage.from(BUCKET).createSignedUrl(path, 60)
  if (!link) throw new JobError('The picture did not arrive. Try again.', 409)

  const { data: before } = await db.from('garments').select('pretty_path').eq('id', job.garment_id).maybeSingle()
  const { data: changed, error } = await admin
    .from('garments')
    .update({ pretty_path: path, look: 'pretty' })
    .eq('id', job.garment_id)
    .eq('user_id', job.user_id)
    .select('id')
  if (error) throw new Error(`Could not update the garment: ${error.message}`)
  if (changed.length !== 1) throw new JobError('This garment no longer exists.', 404)
  const accepted = await changeJob(clients, job, ['ready'], { status: 'accepted' })
  const old = (before as { pretty_path: string | null } | null)?.pretty_path ?? null
  await removeFiles(clients, [job.result_path, old === path ? null : old])
  return accepted ?? job
}

async function reject(clients: Clients, job: Job): Promise<Job> {
  const rejected = await changeJob(clients, job, ['ready', 'failed'], { status: 'rejected' })
  if (rejected) await removeFiles(clients, [job.result_path, job.result_path && prettyPath(job)])
  return rejected ?? job
}

// What the app needs to know about a job.
const forApp = ({ id, garment_id, status, error, created_at }: Job) => ({ id, garment_id, status, error, created_at })

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') ?? ''
  const allowed = origin === 'https://zsolt17.github.io' || /^http:\/\/localhost:\d+$/.test(origin)
  return {
    'Access-Control-Allow-Origin': allowed ? origin : 'https://zsolt17.github.io',
    'Access-Control-Allow-Headers':
      'authorization, x-client-info, apikey, content-type, x-retry-count, traceparent, tracestate, baggage',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
}

// Supabase keeps the function alive for this after the answer was sent.
declare const EdgeRuntime: { waitUntil(work: Promise<unknown>): void } | undefined
function inBackground(work: Promise<unknown>) {
  if (typeof EdgeRuntime !== 'undefined') EdgeRuntime.waitUntil(work)
}

export default {
  fetch: (request: Request) =>
    withSupabase({ auth: 'user', cors: { headers: corsHeaders(request) } }, async (req, ctx) => {
      try {
        if (req.method !== 'POST') throw new JobError('Use POST.', 405)
        const { action, id } = (await req.json().catch(() => null)) ?? {}
        if (typeof id !== 'string' || !UUID.test(id)) throw new JobError('Send a valid id.', 400)
        const userId = ctx.userClaims?.id
        if (!userId) throw new JobError('Sign in first.', 401)
        const clients: Clients = { db: ctx.supabase, admin: ctx.supabaseAdmin }

        if (action === 'start') {
          const job = await start(clients, userId, id)
          if (isActive(job)) inBackground(watch(clients, job))
          return Response.json(forApp(job))
        }
        const steps = new Map([['status', check], ['accept', accept], ['reject', reject]])
        const step = steps.get(action)
        if (!step) throw new JobError('Unknown action.', 400)
        // Read as the user: someone else's job is not found.
        const job = await readJob(ctx.supabase, id)
        if (!job) throw new JobError('This job no longer exists.', 404)
        return Response.json(forApp(await step(clients, job)))
      } catch (e) {
        if (e instanceof JobError) return Response.json({ message: e.message }, { status: e.status })
        console.error('Unexpected failure', e)
        return Response.json({ message: 'Prettify failed. Try again.' }, { status: 502 })
      }
    })(request),
}
