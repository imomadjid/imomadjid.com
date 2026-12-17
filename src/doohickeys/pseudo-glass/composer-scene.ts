/**
 * The Pseudo Glass doohickey's hero: the bottom of an iPhone 18 Pro in Messages, typing a reply,
 * with only what iOS 27 draws in Liquid Glass drawn in pseudo glass and the rest as outlines
 * (src/doohickeys/pseudo-glass/composer.tsx). Everything is in points, at the phone's real
 * proportions: the composer was measured in the iOS 27.2 simulator (a 402 pt screen at 3x) and
 * its keyboard-down margins in a 9to5Mac screenshot of the same phone, where the bar sits in from
 * the screen's rounded corners. Nothing passes under the glass: the bubbles end above it, as in
 * Messages.
 */

/**
 * The drawing's box: the phone's body, a point of room either side for the outline's stroke. It
 * stands on its box's foot and runs up as far as a tall box shows; only its lowest `shown` points
 * have to fit.
 */
export const scene = { width: 432, height: 516, shown: 280 } as const

/** The phone's body and screen, from the drawing's top-left corner; both run off its top. */
export const body = { left: 1, right: 431, bottom: scene.height - 1, radius: 76 } as const
export const screen = { left: 15, right: 417, bottom: scene.height - 15, radius: 62 } as const

/** A height above the screen's bottom edge, as a distance down the drawing. */
const up = (points: number) => screen.bottom - points

type Box = { left: number; top: number; width: number; height: number }

/** The composer, 28 pt in from the screen's sides and bottom with the keyboard down. */
const inset = 28
const bar = 40
export const plus: Box = {
  left: screen.left + inset,
  top: up(inset + bar),
  width: bar,
  height: bar,
}
export const field: Box = {
  left: plus.left + bar + 12,
  top: plus.top,
  width: screen.right - inset - (plus.left + bar + 12),
  height: bar,
}
/** The send button, inside the field's end and concentric with it: 7 pt in. */
export const send: Box = {
  left: field.left + field.width - 7 - 38,
  top: field.top + 7,
  width: 38,
  height: 26,
}

/** The home indicator, 8 pt above the screen's bottom edge. */
export const homeIndicator: Box = {
  left: (screen.left + screen.right) / 2 - 67,
  top: up(8 + 5),
  width: 134,
  height: 5,
}

export type Bubble = Box & { from: 'them' | 'me'; tail: boolean; text: string; textWidth: number }

/**
 * The conversation above the composer, in outline with its text in a faint grey, so nothing in it
 * reads louder than the glass. Placed as iOS 27 places them (measured in the simulator's Messages
 * at 3x): 40 pt tall, 16 pt in from the screen's side, 4 pt apart within one sender's run and
 * 12 pt between senders, the last of a run with a tail. Each is as wide as its text in Allo, the
 * site's font, at 17 pt (measured in Chromium with `getComputedTextLength`; remeasure if the text or
 * the font changes) and 13.9 pt either side, as iOS pads it: its "it's just CSS" was 119 pt for
 * 91.2 pt of text.
 */
const side = 16
const height = 40
const pad = 13.9
const bubble = (
  from: Bubble['from'],
  tail: boolean,
  top: number,
  text: string,
  textWidth: number,
) => {
  const width = textWidth + 2 * pad
  const left = from === 'them' ? screen.left + side : screen.right - side - width
  return { from, tail, top, text, textWidth, left, width, height }
}
export const bubbles: readonly Bubble[] = [
  bubble('me', true, up(484), 'morning', 63.98),
  bubble('them', false, up(432), 'hey', 27.84),
  bubble('them', true, up(388), 'did you redo your site?', 175.97),
  bubble('me', false, up(336), 'yeah!', 41.7),
  bubble('me', true, up(292), 'the buttons are liquid glass now', 245.69),
  bubble('them', false, up(240), 'wait, how??', 90.47),
  bubble('them', true, up(196), 'is that real liquid glass', 170.94),
  bubble('me', true, up(144), 'nope', 39.34),
]

/** Where a bubble's text sits: in from its leading side by its padding, its baseline 26 pt down. */
export const textOrigin = ({ left, top }: Bubble) => ({ x: left + pad, y: top + 26 })

/**
 * "Delivered" under the last bubble of mine, where iOS 27 sets it (measured in the simulator): in
 * 11 pt semibold, its baseline 16.3 pt under the bubble and its end 37.3 pt in from the screen's
 * side, so it ends left of the tail.
 */
export const delivered = {
  right: screen.right - 37.3,
  baseline: up(104) + 16.3,
} as const

/**
 * iOS 27's tail, traced from a bubble sent in the iOS 27.2 simulator's Messages, captured at 3x,
 * at its outline's half-coverage contour, smoothed and resampled every half point (a 9to5Mac
 * screenshot of the same phone traces within a tenth of a point of it): [in from the bubble's side, down from its bottom], in
 * points, from where it leaves the corner's arc, round its tip (8.5 pt in, 6.8 pt down) and back
 * along a near-straight diagonal to the bottom edge, 24 pt in. It droops under the corner rather
 * than sticking out sideways.
 */
const tailOutline: readonly (readonly [number, number])[] = [
  [-9.46, -2.64],
  [-9.75, -2.23],
  [-9.95, -1.78],
  [-10.13, -1.31],
  [-10.28, -0.83],
  [-10.4, -0.35],
  [-10.48, 0.14],
  [-10.49, 0.64],
  [-10.44, 1.14],
  [-10.33, 1.63],
  [-10.19, 2.11],
  [-10.02, 2.58],
  [-9.81, 3.03],
  [-9.58, 3.47],
  [-9.32, 3.9],
  [-9.05, 4.32],
  [-8.79, 4.75],
  [-8.59, 5.21],
  [-8.5, 5.7],
  [-8.58, 6.19],
  [-8.87, 6.59],
  [-9.33, 6.75],
  [-9.82, 6.7],
  [-10.3, 6.54],
  [-10.76, 6.35],
  [-11.22, 6.15],
  [-11.67, 5.93],
  [-12.11, 5.7],
  [-12.56, 5.47],
  [-13.0, 5.24],
  [-13.44, 5.0],
  [-13.88, 4.76],
  [-14.31, 4.51],
  [-14.74, 4.25],
  [-15.16, 3.99],
  [-15.59, 3.72],
  [-16.0, 3.44],
  [-16.42, 3.16],
  [-16.83, 2.88],
  [-17.24, 2.6],
  [-17.65, 2.31],
  [-18.06, 2.03],
  [-18.47, 1.73],
  [-18.87, 1.44],
  [-19.28, 1.16],
  [-19.7, 0.88],
  [-20.14, 0.64],
  [-20.58, 0.42],
  [-21.05, 0.24],
  [-21.54, 0.12],
  [-22.03, 0.06],
  [-22.53, 0.03],
  [-23.03, 0.02],
  [-23.53, 0.02],
  [-23.88, 0.02],
]

/** A bubble's outline, with iOS 27's tail under its corner on the sender's side if it ends a run. */
export function bubblePath({ from, tail, left, top, width, height }: Bubble) {
  const r = height / 2
  const bottom = top + height
  // Drawn as a bubble from me (tail bottom right), mirrored about its middle for one from them.
  const x = (value: number) => (from === 'me' ? left + value : left + width - value)
  const sweep = from === 'me' ? 1 : 0
  const [start, ...rest] = tailOutline
  const corner = tail
    ? [
        // Round the corner to where the tail leaves it, then along the traced tail.
        `A ${r} ${r} 0 0 ${sweep} ${x(width + start[0])} ${bottom + start[1]}`,
        ...rest.map(([along, down]) => `L ${x(width + along)} ${bottom + down}`),
      ]
    : [`A ${r} ${r} 0 0 ${sweep} ${x(width - r)} ${bottom}`]
  return [
    `M ${x(r)} ${top}`,
    `H ${x(width - r)}`,
    `A ${r} ${r} 0 0 ${sweep} ${x(width)} ${top + r}`,
    ...corner,
    `H ${x(r)}`,
    `A ${r} ${r} 0 0 ${sweep} ${x(0)} ${bottom - r}`,
    `A ${r} ${r} 0 0 ${sweep} ${x(r)} ${top}`,
    'Z',
  ].join(' ')
}

/** The body's or the screen's outline: up each side, round the bottom corners. */
export function devicePath({
  left,
  right,
  bottom,
  radius,
}: {
  left: number
  right: number
  bottom: number
  radius: number
}) {
  return [
    `M ${left} 0`,
    `V ${bottom - radius}`,
    `A ${radius} ${radius} 0 0 0 ${left + radius} ${bottom}`,
    `H ${right - radius}`,
    `A ${radius} ${radius} 0 0 0 ${right} ${bottom - radius}`,
    `V 0`,
  ].join(' ')
}
