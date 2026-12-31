// Renders the app mark to the PNG sizes the PWA needs. Run `npm run gen-icons`
// after editing it; the output in public/ is committed.
import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'

const BG = '#121311'
const OLIVE = '#8A9A5B'

// Half clothes hanger, half rank chevron. Stays inside the maskable safe zone.
const mark = `
  <g fill="none" stroke="${OLIVE}" stroke-width="32" stroke-linecap="square" stroke-linejoin="miter">
    <path d="M256 158 V204"/>
    <path d="M132 292 L256 206 L380 292"/>
    <path d="M132 350 H380"/>
  </g>`

const svg = (radius) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="${radius}" fill="${BG}"/>${mark}</svg>`
  )

const png = (radius, size, file) => sharp(svg(radius)).resize(size, size).png().toFile(`public/${file}`)

await mkdir('public', { recursive: true })
await png(104, 192, 'icon-192.png')
await png(104, 512, 'icon-512.png')
// Full bleed: the OS applies its own mask to these two.
await png(0, 512, 'icon-maskable-512.png')
await png(0, 180, 'apple-touch-icon.png')
