// Gets both pictures of a finished prettify job ready to compare.
import { getPrettifyLinks, removeBackground, storePretty } from '../data/repository'
import { colourShifted } from '../engine/prettify'
import type { PrettifyJob } from '../engine/prettify'
import type { Garment } from '../engine/types'
import { cropPicture, preparePhoto } from './photo'

export interface Review {
  before: Blob | null
  after: Blob
  picture: Blob // the result as it will be kept
  stored: boolean // `picture` is in our storage already
  shifted: boolean
}

async function download(url: string): Promise<Blob> {
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) }).catch(() => null)
  if (!response?.ok) throw new Error('The pictures could not be loaded.')
  return response.blob()
}

// The last one is kept, so looking twice never pays for removing a background twice.
let latest: { jobId: string; review: Promise<Review> } | null = null

export function prepareReview(userId: string, garment: Garment, job: PrettifyJob): Promise<Review> {
  if (latest?.jobId === job.id) return latest.review
  const mine = { jobId: job.id, review: prepare(userId, garment, job) }
  latest = mine
  mine.review.catch(() => {
    if (latest === mine) latest = null // so it can be tried again
  })
  return mine.review
}

async function prepare(userId: string, garment: Garment, job: PrettifyJob): Promise<Review> {
  const links = await getPrettifyLinks(userId, job)
  const source = links.pretty ?? links.result
  if (!source) throw new Error('The prettified picture could not be found.')
  const [result, shown, cutout] = await Promise.all([
    download(source).then(cropPicture),
    garment.pictureUrl ? download(garment.pictureUrl).then(cropPicture) : null,
    links.cutout ? download(links.cutout).then(cropPicture) : null,
  ])
  let after = result
  let stored = links.pretty !== null
  if (!after.clear) {
    // Rare: the model left a background. Removing it is paid, so the result is stored at once.
    const data = await removeBackground(await preparePhoto(result.framed))
    after = await cropPicture(await (await fetch(data)).blob())
    await storePretty(userId, job, after.cropped)
    stored = true
  }
  return {
    before: shown?.framed ?? null,
    after: after.framed,
    picture: after.cropped,
    stored,
    shifted: colourShifted(cutout?.colour ?? null, after.colour),
  }
}
