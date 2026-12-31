// Runs one paid AI job: "cutout" (fal.ai) or "tags" (Claude) on one garment photo, or
// "style" (Claude) on a description and picture sheets of the wardrobe.
// The app calls it once per job, so either can fail or be retried on its own.
// It exists to keep the two API keys off the phone. It stores no images.
import { Buffer } from 'node:buffer'
import Anthropic from '@anthropic-ai/sdk'
import { withSupabase } from '@supabase/server'
import {
  CALL_TIMEOUT_MS,
  CLAUDE_MODEL,
  FAL_MODEL,
  FAL_USD_PER_IMAGE,
  MAX_BRIEF_CHARS,
  MAX_PHOTO_BYTES,
  MAX_SHEETS,
  MONTHLY_CAP_USD,
  STYLE_TIMEOUT_MS,
  claudeCostUsd,
} from './config.ts'
import { claudeFailure, falFailure } from './failures.ts'
import { LOOKS_SCHEMA, STYLIST_PROMPT, parseLooks } from './stylist.ts'
import { TAG_PROMPT, TAG_SCHEMA, parseTags } from './tags.ts'

type RecordCost = (costUsd: number) => Promise<void>

// A message that is safe and useful to show in the app.
class JobError extends Error {
  constructor(message: string, readonly status = 502) {
    super(message)
  }
}

function env(name: string): string {
  const value = Deno.env.get(name)
  if (!value) throw new JobError(`${name} is not set in the Supabase function secrets.`, 500)
  return value
}

async function cutout(photo: string, recordCost: RecordCost) {
  const res = await fetch(`https://fal.run/${FAL_MODEL}`, {
    method: 'POST',
    headers: {
      Authorization: `Key ${env('FAL_KEY')}`,
      'Content-Type': 'application/json',
      'X-Fal-Store-IO': '0', // keep the photo out of fal's request history
    },
    body: JSON.stringify({ image_url: `data:image/jpeg;base64,${photo}`, sync_mode: true }),
    signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
  })
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 300)
    console.error('fal failed', res.status, detail)
    throw new JobError(falFailure(res.status, detail))
  }
  await recordCost(FAL_USD_PER_IMAGE)
  const url = (await res.json())?.image?.url
  if (typeof url !== 'string' || !url.startsWith('data:image/png;base64,')) {
    throw new JobError('Background removal returned no image.')
  }
  return { cutout: url }
}

// Asks Claude and returns the checked answer. The cost counts even if it is unusable.
async function askClaude<T>(
  what: string,
  request: Omit<Anthropic.MessageCreateParamsNonStreaming, 'model'>,
  options: { timeout: number; maxRetries: number },
  parse: (text: string) => T | null,
  recordCost: RecordCost
): Promise<T> {
  const client = new Anthropic({ apiKey: env('ANTHROPIC_API_KEY'), ...options })
  let message: Anthropic.Message
  try {
    message = await client.messages.create({ model: CLAUDE_MODEL, ...request })
  } catch (e) {
    const status = e instanceof Anthropic.APIError ? e.status : undefined
    const detail = e instanceof Error ? e.message : String(e)
    console.error('Claude failed', status, detail)
    throw new JobError(claudeFailure(status, detail, what))
  }
  await recordCost(claudeCostUsd(message.usage))
  const text = message.content.find((b) => b.type === 'text')?.text ?? ''
  const parsed = message.stop_reason === 'end_turn' ? parse(text) : null
  if (!parsed) {
    console.error('Unusable answer', what, 'stop_reason', message.stop_reason)
    throw new JobError(`${what} gave no usable answer.`)
  }
  return parsed
}

const jpeg = (data: string) => ({ type: 'image' as const, source: { type: 'base64' as const, media_type: 'image/jpeg' as const, data } })

async function tags(photo: string, recordCost: RecordCost) {
  return {
    tags: await askClaude(
      'Tagging',
      {
        max_tokens: 4000,
        output_config: { effort: 'low', format: { type: 'json_schema', schema: TAG_SCHEMA } },
        messages: [{ role: 'user', content: [jpeg(photo), { type: 'text', text: TAG_PROMPT }] }],
      },
      { timeout: CALL_TIMEOUT_MS, maxRetries: 1 },
      parseTags,
      recordCost
    ),
  }
}

async function style(sheets: string[], brief: string, recordCost: RecordCost) {
  return {
    looks: await askClaude(
      'The stylist',
      {
        max_tokens: 8000,
        system: STYLIST_PROMPT,
        output_config: { effort: 'medium', format: { type: 'json_schema', schema: LOOKS_SCHEMA } },
        messages: [{ role: 'user', content: [...sheets.map(jpeg), { type: 'text', text: brief }] }],
      },
      // No retry: there is no time for a second try, and it could be charged twice.
      { timeout: STYLE_TIMEOUT_MS, maxRetries: 0 },
      parseLooks,
      recordCost
    ),
  }
}

const isPhoto = (f: FormDataEntryValue | null | undefined): f is File =>
  f instanceof File && f.type === 'image/jpeg' && f.size <= MAX_PHOTO_BYTES
const toBase64 = async (file: File) => Buffer.from(await file.arrayBuffer()).toString('base64')

// Checks the request before any money is spent.
async function readJob(form: FormData | null) {
  const kind = form?.get('job')
  if (kind === 'style') {
    const brief = form?.get('brief')
    const sheets = form?.getAll('sheet') ?? []
    if (typeof brief !== 'string' || !brief || brief.length > MAX_BRIEF_CHARS || sheets.length === 0 || sheets.length > MAX_SHEETS || !sheets.every(isPhoto)) {
      throw new JobError('Send a description and one to three JPEG sheets.', 400)
    }
    const pictures = await Promise.all(sheets.map(toBase64))
    return { kind, run: (recordCost: RecordCost) => style(pictures, brief, recordCost) }
  }
  if (kind !== 'cutout' && kind !== 'tags') throw new JobError('Unknown job.', 400)
  const photo = form?.get('photo')
  if (!isPhoto(photo)) throw new JobError('Send one JPEG photo of at most 2 MB.', 400)
  const picture = await toBase64(photo)
  return { kind, run: (recordCost: RecordCost) => (kind === 'cutout' ? cutout : tags)(picture, recordCost) }
}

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

export default {
  fetch: (request: Request) =>
    withSupabase({ auth: 'user', cors: { headers: corsHeaders(request) } }, async (req, ctx) => {
      try {
        if (req.method !== 'POST') throw new JobError('Use POST.', 405)
        const { kind, run } = await readJob(await req.formData().catch(() => null))

        const now = new Date()
        const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString()
        const { data: usage, error } = await ctx.supabase.from('ai_usage').select('cost_usd').gte('created_at', monthStart)
        // Without the total there is no cap, so do not spend.
        if (error) throw new JobError('Could not check the monthly AI budget.', 500)
        const spent = usage.reduce((sum: number, row: { cost_usd: number }) => sum + Number(row.cost_usd), 0)
        if (spent >= MONTHLY_CAP_USD) {
          throw new JobError(`Monthly AI budget of $${MONTHLY_CAP_USD} reached.`, 429)
        }

        const recordCost: RecordCost = async (costUsd) => {
          const { error } = await ctx.supabase.from('ai_usage').insert({ kind, cost_usd: costUsd })
          if (error) console.error('Could not record AI cost', kind, costUsd, error.message)
        }
        return Response.json(await run(recordCost))
      } catch (e) {
        if (e instanceof JobError) return Response.json({ message: e.message }, { status: e.status })
        console.error('Unexpected failure', e)
        const timedOut = e instanceof DOMException && e.name === 'TimeoutError'
        return Response.json({ message: timedOut ? 'The AI service took too long.' : 'The AI service failed.' }, { status: 502 })
      }
    })(request),
}
