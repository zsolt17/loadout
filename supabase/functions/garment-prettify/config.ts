// The model that redraws a garment photo, its settings and price.
// Price checked 2026-12-31: $0.03 output up to 2.6 megapixels + $0.012 for the input picture.
export const PRETTIFY = {
  model: 'bytedance/seedream/v5.5/edit',
  usdPerRun: 0.042,
  settings: {
    image_size: { width: 1280, height: 1280 },
    background: 'transparent',
    output_format: 'png',
    num_images: 1,
  },
}

// Every run fal accepted counts, also when the picture is not used. The monthly AI
// budget in garment-intake/config.ts applies as well.
export const MAX_RUNS_PER_MONTH = 120 // mirrored in src/engine/prettify.ts (tested)

export const CALL_TIMEOUT_MS = 20_000
export const POLL_MS = 4_000
// The function keeps watching a job in the background this long. The free plan stops it after 150 seconds.
export const WATCH_MS = 110_000
// A job without an answer after this long is given up.
export const GIVE_UP_MS = 15 * 60_000

// Keeps the pictures out of fal's request history and deletes its copy after an hour.
// Without this fal keeps results for good, readable by anyone with the link.
export const FAL_PRIVACY_HEADERS = {
  'X-Fal-Store-IO': '0',
  'X-Fal-Object-Lifecycle-Preference': JSON.stringify({ expiration_duration_seconds: 3600 }),
}
