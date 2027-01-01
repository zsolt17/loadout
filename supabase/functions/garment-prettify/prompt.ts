// Writes the instruction for the picture model from a garment's tags. Pure, tested in src/engine.
export interface PromptTags {
  category: string
  subcategory: string | null
  colorMain: string
}

const TOP = 'front view, flat lay, symmetrical, sleeves resting naturally at the sides'
const LEGS = 'front view, flat lay, legs straight and parallel'
const FABRIC =
  'Smooth out wrinkles and creases and straighten the garment so it looks freshly steamed, with soft, even studio lighting.'
const ONE = 'One item only'

interface Kind {
  noun: string
  // Only parts this kind of garment has. Naming others, like quilting for boots, makes the model add them.
  parts: string
  layout: string
  care: string
  count: string
}

const top = (noun: string, parts: string): Kind => ({ noun, parts, layout: TOP, care: FABRIC, count: ONE })
const legs = (noun: string): Kind => ({ noun, parts: 'seams, waistband, pockets and hems', layout: LEGS, care: FABRIC, count: ONE })

const KINDS: Record<string, Kind> = {
  tshirt: top('T-shirt', 'neckline, seams, hems and any print'),
  shirt: top('shirt', 'collar, buttons, seams, cuffs and pockets'),
  pullover: top('pullover', 'knit, neckline, cuffs and hem'),
  hoodie: top('hoodie', 'hood, closure, pockets, cuffs and any print'),
  jacket: top('jacket', 'collar or hood, closure, panels, seams, pockets and cuffs'),
  pants: legs('pants'),
  sweatpants: legs('sweatpants'),
  suit: {
    noun: 'suit',
    parts: 'lapels, buttons, pockets and seams',
    layout: 'front view, jacket and trousers as shown in the photo',
    care: FABRIC.replace('the garment so it looks', 'both pieces so they look'),
    count: 'Only the jacket and trousers of this suit',
  },
  shoes: {
    noun: 'shoes',
    parts: 'shape, panels, seams, closure and sole',
    layout: 'the pair close together, both pointing the same way, one slightly behind the other, from the same angle as the photo',
    care: 'Remove dust and dirt and keep the shape of the shoes, with soft, even studio lighting.',
    count: 'Only this one pair',
  },
  belt: {
    noun: 'belt',
    parts: 'buckle, holes and edges',
    layout: 'laid out neatly, same arrangement as the photo',
    care: 'Remove dust and smudges, with soft, even studio lighting.',
    count: ONE,
  },
  tie: {
    noun: 'tie',
    parts: 'weave, pattern and width',
    layout: 'laid out neatly, same arrangement as the photo',
    care: 'Smooth out wrinkles and creases, with soft, even studio lighting.',
    count: ONE,
  },
}

export function prettifyPrompt({ category, subcategory, colorMain }: PromptTags): string {
  const kind = KINDS[category]
  if (!kind) throw new Error(`No prompt for category ${category}`)
  const colour = colorMain === 'other' ? '' : colorMain.replace('_', ' ')
  let noun = subcategory?.trim() || kind.noun
  // Tags name one shoe ("combat boot"), the photo shows two.
  if (category === 'shoes' && !noun.endsWith('s')) noun += 's'
  const item = [category === 'shoes' ? 'pair of' : '', colour, noun].filter(Boolean).join(' ')
  return [
    `Professional e-commerce product photo of this exact ${item}, ${kind.layout}.`,
    'Remove the hanger, hands, person, background and shadows.',
    kind.care,
    `Keep the garment itself identical: same colour and shade, material, surface texture, ${kind.parts}, with the same proportions.`,
    'Copy only details that can be seen in the photo. Smooth areas stay smooth and plain areas stay plain. Anything the photo does not show is kept as simple as possible, with nothing decorative added.',
    'Do not add, remove or redesign any detail. Do not lighten dark colours.',
    `${kind.count}, centred, fully visible, no props, no text.`,
  ].join(' ')
}
