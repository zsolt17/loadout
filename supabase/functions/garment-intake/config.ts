// Models, prices and limits for the paid calls. Prices in USD, checked 2026-12-31.
export const MONTHLY_CAP_USD = 5 // mirrored in src/engine/ai-spend.ts (tested)

export const FAL_MODEL = 'fal-ai/bria/background/remove'
export const FAL_USD_PER_IMAGE = 0.018

export const CLAUDE_MODEL = 'claude-opus-5-6'
const CLAUDE_USD_PER_MTOK = { input: 4, output: 20 }

export const MAX_PHOTO_BYTES = 2 * 1024 * 1024
export const CALL_TIMEOUT_MS = 60_000
export const STYLE_TIMEOUT_MS = 80_000 // the app gives up after 90 seconds
export const MAX_BRIEF_CHARS = 40_000
export const MAX_SHEETS = 3

export function claudeCostUsd(usage: { input_tokens: number; output_tokens: number }): number {
  return (usage.input_tokens * CLAUDE_USD_PER_MTOK.input + usage.output_tokens * CLAUDE_USD_PER_MTOK.output) / 1_000_000
}
