import { generator } from '#/lib/seeded-random'

// The stickers on “messy”: baked die-cut stickers from Fluent UI Emoji 3D, rim and shadow included
// (src/assets/about/intro-marks/NOTICE.txt). Three are stuck by the word at rest; a hover bombs it
// with five more, like a laptop lid, things from Imo's own work.

const files = import.meta.glob<string>('../../../assets/about/intro-marks/stickers/*.webp', {
  query: '?no-inline',
  import: 'default',
  eager: true,
})

/** The URL of a sticker in src/assets/about/intro-marks/stickers/. A missing one fails the build. */
export function stickerSrc(name: string) {
  const url = files[`../../../assets/about/intro-marks/stickers/${name}.webp`]
  if (url === undefined) throw new Error(`No sticker at src/assets/about/intro-marks/${name}.webp`)
  return url
}

// The three stuck on at rest: one at each end of the word, in room the sentence keeps for them,
// and a small one on its top corner, in the gap between the lines. `x` is the sticker's middle
// from the word's left or right edge and `y` from the top of its 1.8em line, in em; `rock` is how
// far each rocks and `time` how long a rock takes.
export const restStickers = [
  { name: 'laptop', edge: 'left', x: -0.6, y: 0.94, size: 1.5, turn: -9, rock: 2.5, time: 6.4 },
  { name: 'rocket', edge: 'right', x: 0.64, y: 1, size: 1.45, turn: 8, rock: 3, time: 7.8 },
  { name: 'sparkles', edge: 'right', x: -0.12, y: 0.2, size: 1, turn: 14, rock: 5, time: 5.2 },
] as const
/** The room the sentence keeps either side of the word for the stickers at its ends, in em. */
export const restRoom = { before: 1.22, after: 1.16 }

export const bombStickers = [
  'camera-with-flash',
  'balance-scale',
  'red-apple',
  'graduation-cap',
  'film-frames',
] as const
// Places above and below the word, clear of its x-height: x as a share of the word's width, y in
// em from the top of its 1.8em line.
const bombSlots = [
  { x: 0.02, y: 0.06 },
  { x: 0.5, y: -0.08 },
  { x: 0.98, y: 0.02 },
  { x: 0.08, y: 1.8 },
  { x: 0.54, y: 1.9 },
  { x: 1.08, y: 1.86 },
]

type BombSticker = {
  name: string
  x: number
  y: number
  nudge: number
  rotate: number
  size: number
}

/** A pile of the five, each in its own slot, turned and sized by `seed`, so each bomb differs. */
export function dealBomb(seed: number): BombSticker[] {
  const random = generator(seed)
  const slots = bombSlots
    .map((slot) => ({ slot, order: random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ slot }) => slot)
  return bombStickers.map((name, index) => {
    const slot = slots[index] ?? { x: 0.5, y: 0 }
    return {
      name,
      x: slot.x,
      y: slot.y + (random() - 0.5) * 0.2,
      nudge: (random() - 0.5) * 0.3,
      rotate: (random() - 0.5) * 50,
      size: 1.15 + random() * 0.35,
    }
  })
}
