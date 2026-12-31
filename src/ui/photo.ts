import { fitWithin, visibleBox } from '../engine/image'
import type { Size } from '../engine/image'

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
