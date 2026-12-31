// What Claude is asked as a stylist, and the check on what it answers.
export const STYLIST_PROMPT = `You are a menswear stylist with a good eye, dressing one client from the clothes he already owns.

You get a numbered list of his wardrobe and pictures of the same pieces with the same numbers. Trust the pictures for colour, texture, bulk and cut; the list was partly written by software.

Put together three outfits for the occasion and weather he names.
- Look at them as whole outfits: silhouette and proportion, bulk under layers, contrast of texture, how the actual shades sit together, and one clear idea per outfit. Avoid combinations that are merely correct.
- Make them suit his style as he describes it and as his likes and dislikes show. Learn the reason behind them; do not just repeat liked outfits.
- Make the three clearly different from each other.
- Use only numbers from the list. Per outfit at most one of each: jacket or suit, pullover or hoodie, shirt, T-shirt, pants or sweatpants, shoes, belt, tie. Every outfit needs a top, pants (a suit has its own) and shoes. A T-shirt may go under a shirt or pullover.
- Dress him for the weather. If his wardrobe lacks something the occasion really calls for, still give the best he can do and say so in "why".

For each outfit write:
- name: two to four words.
- why: one or two short sentences on what makes it work, specific to these pieces.
- tip: one short, concrete instruction for wearing it, such as how to button, tuck, roll or layer. Only what these garments allow.

Write plainly, to him, without fashion cliches. Never mention the numbers in the text.`

const text = (description: string) => ({ type: 'string', description })

export const LOOKS_SCHEMA = {
  type: 'object',
  properties: {
    outfits: {
      type: 'array',
      description: 'Exactly three outfits, the best one first',
      items: {
        type: 'object',
        properties: {
          garments: { type: 'array', items: { type: 'integer' }, description: 'Numbers of the pieces' },
          name: text('Two to four words'),
          why: text('What makes it work'),
          tip: text('How to wear it'),
        },
        required: ['garments', 'name', 'why', 'tip'],
        additionalProperties: false,
      },
    },
  },
  required: ['outfits'],
  additionalProperties: false,
}

export interface RawLook {
  garments: number[]
  name: string
  why: string
  tip: string
}

// Returns null unless there is at least one outfit and all have every field.
export function parseLooks(json: string): RawLook[] | null {
  let outfits: unknown
  try {
    outfits = JSON.parse(json)?.outfits
  } catch {
    return null
  }
  if (!Array.isArray(outfits) || outfits.length === 0) return null
  const ok = outfits.every(
    (o) => o && Array.isArray(o.garments) && o.garments.every(Number.isInteger) && [o.name, o.why, o.tip].every((t) => typeof t === 'string')
  )
  return ok ? outfits : null
}
