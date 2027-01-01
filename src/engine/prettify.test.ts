import { readFileSync } from 'node:fs'
import { MAX_RUNS_PER_MONTH as FUNCTION_RUNS, PRETTIFY } from '../../supabase/functions/garment-prettify/config.ts'
import { prettifyFailure } from '../../supabase/functions/garment-prettify/failures.ts'
import { limitReached } from '../../supabase/functions/garment-prettify/limits.ts'
import { MAX_RUNS_PER_MONTH, PRETTIFY_STATUSES, USD_PER_RUN, averageColour, colourShifted, frameFor, hasClearBackground, withJob } from './prettify'
import type { PrettifyJob, PrettifyStatus, Rgb } from './prettify'

it('mirrors the edge function and the database', () => {
  expect(MAX_RUNS_PER_MONTH).toBe(FUNCTION_RUNS)
  expect(USD_PER_RUN).toBe(PRETTIFY.usdPerRun)
  const sql = readFileSync('supabase/migrations/0007_prettify.sql', 'utf8')
  const list = sql.match(/check \(status in \(([^)]*)\)/)?.[1] ?? ''
  expect([...list.matchAll(/'([^']+)'/g)].map((m) => m[1])).toEqual([...PRETTIFY_STATUSES])
})

describe('monthly limit', () => {
  const limits = { runs: 3, budgetUsd: 5, usdPerRun: 0.042 }
  const run = { kind: 'prettify', cost_usd: '0.042000' }

  it('allows runs up to the limit and refuses the next', () => {
    expect(limitReached([run, run], limits)).toBeNull()
    expect(limitReached([run, run, run], limits)).toMatch(/limit of 3/)
  })
  it('counts only prettify runs as runs', () => {
    expect(limitReached([run, run, { kind: 'tags', cost_usd: 0.01 }], limits)).toBeNull()
  })
  it('never goes over the budget shared with the other AI calls', () => {
    expect(limitReached([{ kind: 'style', cost_usd: 4.958 }], limits)).toBeNull()
    expect(limitReached([{ kind: 'style', cost_usd: 4.96 }], limits)).toMatch(/budget of \$5/)
  })
})

it.each([
  [422, '{"detail":[{"type":"content_policy_violation"}]}', /refused this photo/],
  [403, 'Exhausted balance', /credit is empty/],
  [401, '', /API key/],
  [429, '', /busy/],
  [503, '', /down/],
  [422, 'image too small', /could not be made \(422\)/],
])('explains a failure: %s %s', (status, detail, expected) => expect(prettifyFailure(status, detail)).toMatch(expected))

describe('frameFor', () => {
  it('centres a wide picture with a margin at the sides', () => {
    expect(frameFor({ width: 400, height: 200 }, 1000, 0.1)).toEqual({ x: 100, y: 300, width: 800, height: 400 })
  })
  it('centres a tall picture with a margin above and below', () => {
    expect(frameFor({ width: 500, height: 2000 }, 1000, 0.1)).toEqual({ x: 400, y: 100, width: 200, height: 800 })
  })
  it('leaves about 8% by default', () => {
    const box = frameFor({ width: 300, height: 300 })
    expect(box.x / 1024).toBeCloseTo(0.08)
    expect(box.x + box.width + box.x).toBeCloseTo(1024)
  })
})

const pixels = (...list: [...Rgb, number][]) => new Uint8ClampedArray(list.flat())

it('recognises a picture that still has its background', () => {
  expect(hasClearBackground(pixels([0, 0, 0, 0], [9, 9, 9, 255]))).toBe(true)
  expect(hasClearBackground(pixels([255, 255, 255, 255], [9, 9, 9, 255]))).toBe(false)
})

describe('colour check', () => {
  it('averages solid pixels only', () => {
    expect(averageColour(pixels([10, 20, 30, 255], [30, 40, 50, 255], [255, 255, 255, 40]))).toEqual([20, 30, 40])
    expect(averageColour(pixels([255, 255, 255, 0]))).toBeNull()
  })
  // Averages measured in the trial runs.
  it.each<[string, Rgb, Rgb, boolean]>([
    ['jacket, a little darker', [90, 78, 61], [78, 70, 56], false],
    ['charcoal T-shirt', [51, 50, 54], [51, 50, 52], false],
    ['black boots', [32, 33, 37], [39, 38, 40], false],
    ['jeans, clearly lighter', [78, 73, 70], [103, 100, 104], true],
    ['charcoal turned black', [54, 57, 61], [18, 18, 18], true],
    ['navy turned black', [27, 42, 73], [20, 20, 22], true],
  ])('%s', (_, before, after, expected) => expect(colourShifted(before, after)).toBe(expected))
  it('stays silent when it cannot tell', () => expect(colourShifted(null, [0, 0, 0])).toBe(false))
})

describe('withJob', () => {
  const job = (id: string, status: PrettifyStatus, minute = 0, garmentId = 'g'): PrettifyJob => ({
    id,
    garmentId,
    status,
    error: null,
    createdAt: `2027-01-01T00:0${minute}:00Z`,
  })
  it('follows a job until it is decided', () => {
    const running = withJob([], job('a', 'running'))
    expect(withJob(running, job('a', 'ready'))).toEqual([job('a', 'ready')])
    expect(withJob(running, job('a', 'accepted'))).toEqual([])
  })
  it('keeps one job per garment, the newest', () => {
    const jobs = withJob([job('a', 'ready'), job('x', 'running', 0, 'other')], job('b', 'running', 1))
    expect(jobs.map((j) => j.id)).toEqual(['b', 'x'])
    expect(withJob(jobs, job('a', 'rejected'))).toBe(jobs)
  })
})
