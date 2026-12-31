// Runs one paid AI job on one garment photo: "cutout" (fal.ai) or "tags" (Claude).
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
  MAX_PHOTO_BYTES,
  MONTHLY_CAP_USD,
  claudeCostUsd,
} from './config.ts'
import { claudeFailure, falFailure } from './failures.ts'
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

async function tags(photo: string, recordCost: RecordCost) {
  const client = new Anthropic({ apiKey: env('ANTHROPIC_API_KEY'), timeout: CALL_TIMEOUT_MS, maxRetries: 1 })
  let message: Anthropic.Message
  try {
    message = await client.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 4000,
      output_config: { effort: 'low', format: { type: 'json_schema', schema: TAG_SCHEMA } },
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: photo } },
            { type: 'text', text: TAG_PROMPT },
          ],
        },
      ],
    })
  } catch (e) {
    const status = e instanceof Anthropic.APIError ? e.status : undefined
    const detail = e instanceof Error ? e.message : String(e)
    console.error('Claude failed', status, detail)
    throw new JobError(claudeFailure(status, detail))
  }
  await recordCost(claudeCostUsd(message.usage))
  const text = message.content.find((b) => b.type === 'text')?.text ?? ''
  const parsed = message.stop_reason === 'end_turn' ? parseTags(text) : null
  if (!parsed) {
    console.error('Unusable tags, stop_reason', message.stop_reason)
    throw new JobError('Tagging gave no usable answer.')
  }
  return { tags: parsed }
}

const JOBS = { cutout, tags }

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
        const form = await req.formData().catch(() => null)
        const kind = form?.get('job')
        const photo = form?.get('photo')
        if (kind !== 'cutout' && kind !== 'tags') throw new JobError('Unknown job.', 400)
        if (!(photo instanceof File) || photo.type !== 'image/jpeg' || photo.size > MAX_PHOTO_BYTES) {
          throw new JobError('Send one JPEG photo of at most 2 MB.', 400)
        }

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
        const base64 = Buffer.from(await photo.arrayBuffer()).toString('base64')
        return Response.json(await JOBS[kind](base64, recordCost))
      } catch (e) {
        if (e instanceof JobError) return Response.json({ message: e.message }, { status: e.status })
        console.error('Unexpected failure', e)
        const timedOut = e instanceof DOMException && e.name === 'TimeoutError'
        return Response.json({ message: timedOut ? 'The AI service took too long.' : 'The AI service failed.' }, { status: 502 })
      }
    })(request),
}
