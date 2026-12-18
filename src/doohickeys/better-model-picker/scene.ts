/**
 * The Better Model Picker doohickey's hero: a desktop AI chat composer with the model picker beside
 * its send button (src/doohickeys/better-model-picker/hero.tsx). The composer is no one app's: it
 * is the common shape of the ones that keep the picker in the composer, read off Mobbin's web
 * captures of Claude, Perplexity, Langdock, Plane, Notion, Cursor, v0 and Gemini (screenshots 768
 * px wide of a 1440 px window, so each length is about 1.875 times what the capture shows). Those
 * measure 610 to 675 px wide and 110 to 116 px tall with one line of text, their buttons 28 to 32
 * px, about 12 px in from the composer's sides and foot, and all but Gemini put the picker just
 * left of the send button. Everything is in CSS px of that window, the drawing's points.
 */

/** The composer's frame. */
export const frame = { width: 660, height: 112, radius: 20 } as const

/** How far its controls sit in from its sides and foot, and their size. */
const inset = 12
const control = 32

type Box = { left: number; top: number; width: number; height: number }

const row = frame.height - inset - control

/** The attach button, at the foot's left. */
export const attach: Box = { left: inset, top: row, width: control, height: control }

/** The send button, a circle at the foot's right. */
export const send: Box = {
  left: frame.width - inset - control,
  top: row,
  width: control,
  height: control,
}

/**
 * The open picker's content, twice the closed picker's: a 32 px logo and 28 px Allo, 12 px apart,
 * the tier and version 0.25 em apart. Its width follows the picked model, measured in the browser
 * once the font has loaded; this is what Chromium measures for the model it starts on (Claude Opus
 * 5.5 at Medium), for the first paint.
 */
export const popoverContent = {
  width: 258.6,
  height: 32,
  gap: 12,
  nameGap: 0.25,
  fontSize: 28,
} as const
const popoverPadding = 24

/**
 * The closed picker: a pill whose right edge stands 8 px left of the send button, its content at
 * half the open size and 12 px a side, so a longer name grows it leftward.
 */
export const picker = {
  right: send.left - 8,
  top: row,
  height: control,
  /** How wide it is for content `content` wide at the open size. */
  width: (content: number) => content / 2 + 12 * 2,
} as const

/**
 * The middle of the picker as it starts, which the drawing puts in the middle of its box. The
 * drawing stays put whatever is picked, so the composer doesn't slide as the pill's width changes.
 */
export const pickerMiddle = {
  x: picker.right - picker.width(popoverContent.width) / 2,
  y: picker.top + control / 2,
}

/**
 * The open picker, a popover over the composer, centred on the closed pill. It fits its content
 * with 24 px all round, 80 px tall, and is a pill, as the closed picker is: its corners are half
 * its height. Our own sizes, to tune by eye.
 */
export const popover = {
  height: popoverContent.height + popoverPadding * 2,
  /** How wide it is for content `content` wide. */
  width: (content: number) => content + popoverPadding * 2,
  radius: (popoverContent.height + popoverPadding * 2) / 2,
  scale: 2,
} as const

/**
 * The message being typed, in Allo at 16 px on the composer's first line, 18 px in: 553 px of text,
 * so it ends well before the frame's right edge. The wording is a placeholder, not Imo's.
 */
export const prompt = {
  text: 'Help me plan three days in Kyoto, with a good coffee spot for each morning',
  left: 18,
  baseline: 34,
  size: 16,
} as const

/**
 * The box the drawing is sized against, in points: the composer's right side stands in the middle
 * of a box this wide (the picker's middle at its centre, the frame's right edge 123 points on, so
 * about 47 points clear), or this tall, whichever is tighter. A wide box shows more of the composer
 * off to the left, where it fades out.
 */
export const fitted = { width: 340, height: 360 } as const

/**
 * A wheel's rows, in points: each as tall as the logo, 8 apart, or 14 for the logos, which fill
 * their rows where a word's letters leave room above and below. They sit on the drum (`drum.ts`),
 * whose silhouette is at the popover's top and bottom edges, so nothing passes the popover. The
 * picked row always shows in the band `band` either side of the middle, which lies flat at rest
 * and bends onto the drum only while a wheel turns; the rows above and below come in while the
 * wheel is hovered or turning, dimming to nothing toward the rim. A wheel is as wide as its row at
 * its position, going from one row's width to the next's as it turns; a row wider than its wheel
 * is cut at the wheel's edge, fading out over the `fade` em before it rather than ending in an
 * ellipsis. The drum's canvas is `canvasWidth` across, wider than any popover, and the popover's
 * height. The popover's rim is a lens, as liquid glass's is: in a band `rim` deep along its top and
 * bottom edges each line is drawn narrower about the popover's middle, by up to `lean` of its width
 * (the drum's own perspective included) `turn` of the way through the band, then wider again to
 * the edge, so an upright stroke bends in toward the middle in one smooth curve and curls back out
 * as it meets the rim; and its red and blue split from it by up to `fringe`, at up to
 * `fringeStrength`. Our own values, by eye.
 */
export const wheelRow = {
  height: 32,
  gap: 8,
  logoGap: 14,
  band: 16,
  fade: 0.75,
  canvasWidth: 480,
  rim: 14,
  lean: 0.05,
  turn: 0.6,
  fringe: 1.5,
  fringeStrength: 0.6,
} as const
