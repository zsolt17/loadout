import type { Box, Size } from './image'

// The edge function enforces these; the app only displays them (kept equal by a test).
export const MAX_RUNS_PER_MONTH = 120
export const USD_PER_RUN = 0.042

export const PRETTIFY_STATUSES = ['queued', 'running', 'ready', 'accepted', 'rejected', 'failed'] as const
export type PrettifyStatus = (typeof PRETTIFY_STATUSES)[number]

export interface PrettifyJob {
  id: string
  garmentId: string
  status: PrettifyStatus
  error: string | null
  createdAt: string
}

export const isUnderWay = (job: PrettifyJob) => job.status === 'queued' || job.status === 'running'

// What the app still has to show: under way, waiting for a decision, or failed.
const isOpen = (job: PrettifyJob) => job.status !== 'accepted' && job.status !== 'rejected'

// Puts in a job's latest state. Only the newest job of a garment is kept.
export function withJob(jobs: PrettifyJob[], job: PrettifyJob): PrettifyJob[] {
  const newer = jobs.some((j) => j.garmentId === job.garmentId && j.id !== job.id && j.createdAt > job.createdAt)
  if (newer) return jobs
  const others = jobs.filter((j) => j.garmentId !== job.garmentId)
  return isOpen(job) ? [job, ...others] : others
}

// ---- Framing for the comparison -----------------------------------------------------------------
export const FRAME_SIDE = 1024
const MARGIN = 0.08

// Where the visible part of a picture goes in a square: centred, as large as the margin allows.
export function frameFor({ width, height }: Size, side = FRAME_SIDE, margin = MARGIN): Box {
  const scale = (side * (1 - 2 * margin)) / Math.max(width, height)
  const [w, h] = [width * scale, height * scale]
  return { x: (side - w) / 2, y: (side - h) / 2, width: w, height: h }
}

// A garment never fills its picture, so a picture with hardly any clear area still has its background.
export function hasClearBackground(rgba: Uint8ClampedArray): boolean {
  let clear = 0
  for (let i = 3; i < rgba.length; i += 4) if (rgba[i] < 16) clear++
  return clear / (rgba.length / 4) > 0.03
}

// ---- Colour check ------------------------------------------------------------
export type Rgb = [number, number, number]

// Average of the solid pixels, or null if there are none.
export function averageColour(rgba: Uint8ClampedArray): Rgb | null {
  const sum: Rgb = [0, 0, 0]
  let n = 0
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] < 200) continue
    sum[0] += rgba[i]
    sum[1] += rgba[i + 1]
    sum[2] += rgba[i + 2]
    n++
  }
  return n === 0 ? null : [sum[0] / n, sum[1] / n, sum[2] / n]
}

// CIE Lab: distances in it match what the eye sees, for dark colours too.
export function toLab(rgb: Rgb): [number, number, number] {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047)
  const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b)
  const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883)
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}

// Set by the trial runs: a good jacket differed by 5, clearly lighter jeans by 14.
const CLEAR_DIFFERENCE = 9

export function colourShifted(before: Rgb | null, after: Rgb | null): boolean {
  if (!before || !after) return false
  const [a, b] = [toLab(before), toLab(after)]
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > CLEAR_DIFFERENCE
}
