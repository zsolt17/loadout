// Numbered picture sheets of the wardrobe, so the stylist sees every garment for the
// price of one or two pictures.
import type { Garment } from '../engine/types'

const TILE = 280 // multiples of 28 pixels waste none of what Claude charges for
const COLUMNS = 5
const PER_SHEET = 30
const MAX_SHEETS = 3 // garments beyond these are only described
const AT_ONCE = 4 // full-size pictures are heavy on a phone's memory

async function loadPicture(url: string | null): Promise<ImageBitmap | null> {
  if (!url) return null
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(20_000) })
    return response.ok ? await createImageBitmap(await response.blob()) : null
  } catch {
    return null
  }
}

// `garments` in numbered order; the first one gets number 1.
export async function wardrobeSheets(garments: Garment[]): Promise<Blob[]> {
  const sheets: Blob[] = []
  let drawn = 0
  for (let start = 0; start < garments.length && sheets.length < MAX_SHEETS; start += PER_SHEET) {
    const part = garments.slice(start, start + PER_SHEET)
    const canvas = document.createElement('canvas')
    canvas.width = Math.min(part.length, COLUMNS) * TILE
    canvas.height = Math.ceil(part.length / COLUMNS) * TILE
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('This device could not prepare the pictures.')
    ctx.fillStyle = '#c8c8c8' // white and black garments both stand out
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    for (let i = 0; i < part.length; i += AT_ONCE) {
      const pictures = await Promise.all(part.slice(i, i + AT_ONCE).map((g) => loadPicture(g.pictureUrl)))
      pictures.forEach((picture, k) => {
        const x = ((i + k) % COLUMNS) * TILE
        const y = Math.floor((i + k) / COLUMNS) * TILE
        if (picture) {
          const scale = Math.min((TILE - 16) / picture.width, (TILE - 16) / picture.height)
          const [w, h] = [picture.width * scale, picture.height * scale]
          ctx.drawImage(picture, x + (TILE - w) / 2, y + (TILE - h) / 2, w, h)
          picture.close()
          drawn++
        }
        ctx.fillStyle = '#000'
        ctx.fillRect(x, y, 44, 32)
        ctx.fillStyle = '#fff'
        ctx.font = 'bold 24px sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(String(start + i + k + 1), x + 22, y + 17)
      })
    }
    sheets.push(
      await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('This device could not prepare the pictures.'))), 'image/jpeg', 0.85)
      )
    )
  }
  if (drawn === 0) throw new Error('Your garment pictures could not be loaded.')
  return sheets
}
