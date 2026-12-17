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
 * The picker, 8 px left of the send button. Its width is set rather than its content's, so the
 * drawing can stand it in the middle of the box: its content in Allo at 14 px (the 16 px logo,
 * "Opus 5.5" at 58.6 px and "High" at 30.1 px, 6 px apart, measured in Chromium) and 12 px a side.
 */
export const picker: Box = {
  left: send.left - 8 - 142,
  top: row,
  width: 142,
  height: control,
}

/** The middle of the picker, which the drawing puts in the middle of its box. */
export const pickerMiddle = { x: picker.left + picker.width / 2, y: picker.top + control / 2 }

// The open picker's logo and text, twice the closed picker's: a 32 px logo and 28 px Allo, 12 px
// apart, 217.6 px across (measured in Chromium).
const popoverContent = { width: 217.6, height: 32 }
const popoverPadding = 24

/**
 * The open picker, a popover over the composer, centred on the closed pill. It fits its logo and
 * text with 24 px all round, 265 x 80 px, and its 20 px corners keep it a rounded box rather than
 * a pill. Our own sizes, to tune by eye; nothing else is in it yet.
 */
export const popover = {
  width: Math.round(popoverContent.width + popoverPadding * 2),
  height: popoverContent.height + popoverPadding * 2,
  radius: 20,
  middle: pickerMiddle,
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
 * What each part of the open picker turns through, top to bottom, and which one it shows. The labs
 * (OpenAI, then Anthropic, then Google); Claude's tiers, the most capable at the top: Mythos and
 * Fable, the Mythos class above Opus (Mythos itself is for invited partners), then Opus, Sonnet and
 * Haiku; Opus's versions, newest first, none above 5.5; and the thinking efforts, most at the top
 * (the API's max, xhigh, high, medium and low, as Claude's apps name them). From Anthropic's models
 * overview and effort docs, December 2026.
 */
export const wheels = {
  lab: { items: ['openai', 'claude', 'gemini'], shown: 1 },
  tier: { items: ['Mythos', 'Fable', 'Opus', 'Sonnet', 'Haiku'], shown: 2 },
  version: { items: ['5.5', '5', '4.8', '4.7', '4.6', '4.5', '4.1', '4'], shown: 0 },
  effort: { items: ['Max', 'Extra high', 'High', 'Medium', 'Low'], shown: 2 },
} as const

/**
 * A wheel's rows, in points: each as tall as the logo, 2 apart, or 8 for the logos, which fill
 * their rows where a word's letters leave room above and below. The rows above and below fade out
 * from the shown row's own edges (`solid`, from its middle) on an ease (`wheelFade`) to nothing just
 * inside the popover's top and bottom (`clear`), so the nearest peeks in faintly and nothing passes the popover. A row wider
 * than its wheel (the shown row's width) is cut at the wheel's edge, fading out over the 0.75 em
 * before it rather than ending in an ellipsis.
 */
export const wheelRow = {
  height: 32,
  gap: 2,
  logoGap: 8,
  solid: 16,
  clear: popover.height / 2 - 4,
} as const

/** How opaque a wheel's other rows are along their fade (0 at `solid`, 1 at `clear`): an ease-out of the opacity, so they thin quickly and tail off to nothing rather than ending in a visible cut. */
export const wheelFade = [1, 0.82, 0.62, 0.42, 0.24, 0.09, 0] as const
