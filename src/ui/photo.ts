import { fitWithin, visibleBox } from '../engine/image'
import type { Box, Size } from '../engine/image'
import { FRAME_SIDE, averageColour, frameFor, hasClearBackground } from '../engine/prettify'
import type { Rgb } from '../engine/prettify'
import { lightnessOf } from '../engine/shade'

const PHOTO_LONG_SIDE = 1024

function canvasFor(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('This device could not process the picture.')
  return { canvas, ctx }
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('This device could not process the picture.'))), type, quality)
  )
}

function toPhoto(source: CanvasImageSource, size: Size): Promise<Blob> {
  const { width, height } = fitWithin(size, PHOTO_LONG_SIDE)
  const { canvas, ctx } = canvasFor(width, height)
  // JPEG has no transparency; without this, clear areas would turn black.
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, width, height)
  ctx.drawImage(source, 0, 0, width, height)
  return toBlob(canvas, 'image/jpeg', 0.88)
}

// The current picture of a running camera.
export async function photoFromVideo(video: HTMLVideoElement): Promise<Blob> {
  if (!video.videoWidth) throw new Error('The camera is not ready yet.')
  return toPhoto(video, { width: video.videoWidth, height: video.videoHeight })
}

// Upright, at most 1024px, JPEG. Redrawing also drops all metadata, location included.
export async function preparePhoto(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => {
    throw new Error('This file is not a picture the app can read.')
  })
  try {
    return await toPhoto(bitmap, bitmap)
  } finally {
    bitmap.close()
  }
}

// How light a cut-out is, from a small copy. Never worth failing over: null if it cannot be read.
export async function measureLightness(cutout: Blob): Promise<number | null> {
  try {
    const bitmap = await createImageBitmap(cutout)
    const { width, height } = fitWithin(bitmap, 160)
    const { ctx } = canvasFor(width, height)
    ctx.drawImage(bitmap, 0, 0, width, height)
    bitmap.close()
    return lightnessOf(ctx.getImageData(0, 0, width, height).data)
  } catch {
    return null
  }
}

// Crops the transparent border off a cut-out.
export async function trimCutout(dataUri: string): Promise<Blob> {
  const bitmap = await createImageBitmap(await (await fetch(dataUri)).blob())
  const full = canvasFor(bitmap.width, bitmap.height)
  full.ctx.drawImage(bitmap, 0, 0)
  bitmap.close()
  const box = visibleBox(full.ctx.getImageData(0, 0, full.canvas.width, full.canvas.height).data, full.canvas)
  if (!box) throw new Error('Background removal found no garment.')
  const { canvas, ctx } = canvasFor(box.width, box.height)
  ctx.drawImage(full.canvas, -box.x, -box.y)
  return toBlob(canvas, 'image/png')
}

export interface CroppedPicture {
  cropped: Blob // without the empty border, like every cut-out in the wardrobe
  framed: Blob // in a square with a margin, for comparing two pictures
  colour: Rgb | null // average of the visible pixels
  clear: boolean // false if the picture still has a background
}

// The visible part of a picture: to keep, and framed to compare it with another.
export async function cropPicture(source: Blob): Promise<CroppedPicture> {
  const bitmap = await createImageBitmap(source)
  const full = canvasFor(bitmap.width, bitmap.height)
  full.ctx.drawImage(bitmap, 0, 0)
  bitmap.close()
  const { data } = full.ctx.getImageData(0, 0, full.canvas.width, full.canvas.height)
  const box = visibleBox(data, full.canvas)
  if (!box) throw new Error('The picture is empty. Try again.')
  const draw = (size: Size, to: Box) => {
    const { canvas, ctx } = canvasFor(size.width, size.height)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(full.canvas, box.x, box.y, box.width, box.height, to.x, to.y, to.width, to.height)
    return toBlob(canvas, 'image/png')
  }
  const size = fitWithin(box, PHOTO_LONG_SIDE)
  const [cropped, framed] = await Promise.all([
    draw(size, { x: 0, y: 0, ...size }),
    draw({ width: FRAME_SIDE, height: FRAME_SIDE }, frameFor(box)),
  ])
  return { cropped, framed, colour: averageColour(data), clear: hasClearBackground(data) }
}
