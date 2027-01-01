// Tries the Prettify model on local photos. PAID: about $0.04 per photo.
// Usage: node scripts/prettify-test.mjs jobs.json
//   jobs.json: [{ "photo": "/path/a.jpg", "category": "jacket", "subcategory": null, "colorMain": "olive" }]
// Reads FAL_KEY from .env.local. Results go to photos/prettify-test/, which git ignores.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename } from 'node:path'
import { FAL_PRIVACY_HEADERS, PRETTIFY } from '../supabase/functions/garment-prettify/config.ts'
import { prettifyPrompt } from '../supabase/functions/garment-prettify/prompt.ts'

const MAX_RUNS = 8 // in total, over all calls of this script
const WAIT_MS = 180_000
const OUT = process.env.PRETTIFY_OUT ?? 'photos/prettify-test'
const QUEUE = process.env.PRETTIFY_QUEUE ?? 'https://queue.fal.run'
const LEDGER = `${OUT}/runs.json`

const key = process.env.PRETTIFY_QUEUE ? 'rehearsal' : readFileSync('.env.local', 'utf8').match(/^FAL_KEY=["']?([^"'\s]+)/m)?.[1]
if (!key) throw new Error('FAL_KEY is missing in .env.local')
mkdirSync(OUT, { recursive: true })
const runs = existsSync(LEDGER) ? JSON.parse(readFileSync(LEDGER, 'utf8')) : []
const save = () => writeFileSync(LEDGER, JSON.stringify(runs, null, 2))

const jobs = JSON.parse(readFileSync(process.argv[2], 'utf8'))
for (const job of jobs) if (!existsSync(job.photo)) throw new Error(`No such photo: ${job.photo}`)
if (runs.length + jobs.length > MAX_RUNS) throw new Error(`${runs.length} of ${MAX_RUNS} runs used, ${jobs.length} more is too many`)

const auth = { Authorization: `Key ${key}` }

async function call(url, options = {}) {
  const res = await fetch(url, { ...options, headers: { ...auth, ...options.headers }, signal: AbortSignal.timeout(30_000) })
  const text = await res.text()
  if (!res.ok) throw new Error(`${res.status} ${text.slice(0, 400)}`)
  return JSON.parse(text)
}

async function run(job) {
  const name = basename(job.photo).replace(/\.\w+$/, '')
  const entry = { name, prompt: prettifyPrompt(job), started: new Date().toISOString() }
  // Counted before the request, so a lost answer can never lead to more runs than allowed.
  runs.push(entry)
  const file = `${OUT}/${name} ${runs.filter((r) => r.name === name).length}.png`
  save()
  try {
    const began = Date.now()
    const ticket = await call(`${QUEUE}/${PRETTIFY.model}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...FAL_PRIVACY_HEADERS },
      body: JSON.stringify({
        prompt: entry.prompt,
        image_urls: [`data:image/jpeg;base64,${readFileSync(job.photo).toString('base64')}`],
        ...PRETTIFY.settings,
      }),
    })
    Object.assign(entry, { status_url: ticket.status_url, response_url: ticket.response_url })
    save()
    for (;;) {
      const status = await call(ticket.status_url)
      if (status.status === 'COMPLETED') break
      if (Date.now() - began > WAIT_MS) throw new Error('Still running after 3 minutes, see response_url in runs.json')
      await new Promise((r) => setTimeout(r, 2000))
    }
    const result = await call(ticket.response_url)
    const image = await fetch(result.images[0].url, { signal: AbortSignal.timeout(30_000) })
    if (!image.ok) throw new Error(`Picture download failed: ${image.status}`)
    writeFileSync(file, Buffer.from(await image.arrayBuffer()))
    entry.file = file
    entry.seconds = Math.round((Date.now() - began) / 1000)
    console.log(`ok      ${name}: ${entry.seconds} s`)
  } catch (e) {
    entry.error = e instanceof Error ? e.message : String(e)
    console.log(`FAILED  ${name}: ${entry.error}`)
    process.exitCode = 1
  }
  save()
}

await Promise.all(jobs.map(run))
console.log(`${runs.length} of ${MAX_RUNS} runs used, about $${(runs.length * PRETTIFY.usdPerRun).toFixed(2)}`)
