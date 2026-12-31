export interface Size {
  width: number
  height: number
}

export interface Box extends Size {
  x: number
  y: number
}

// Largest size with the same proportions whose long side fits; never enlarges.
export function fitWithin({ width, height }: Size, longSide: number): Size {
  const scale = Math.min(1, longSide / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

// Smallest box around everything visible in RGBA pixels, or null if nothing is.
// Faint alpha is ignored: cut-outs carry an almost invisible haze at the edges.
export function visibleBox(rgba: Uint8ClampedArray, { width, height }: Size, minAlpha = 16): Box | null {
  let left = width
  let right = -1
  let top = height
  let bottom = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (rgba[(y * width + x) * 4 + 3] < minAlpha) continue
      if (x < left) left = x
      if (x > right) right = x
      if (y < top) top = y
      bottom = y
    }
  }
  return right < 0 ? null : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 }
}
