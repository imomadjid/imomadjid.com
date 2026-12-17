/**
 * The Pseudo Glass doohickey's hero: the bottom of an iPhone 18 Pro in Messages, typing a reply,
 * with only what iOS 27 draws in Liquid Glass drawn in pseudo glass and the rest as outlines
 * (src/components/doohickey-composer.tsx). Everything is in points, at the phone's real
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
export const scene = { width: 432, height: 420, shown: 280 } as const

/** The phone's body and screen, from the drawing's top-left corner; both run off its top. */
export const body = { left: 1, right: 431, bottom: 419, radius: 76 } as const
export const screen = { left: 15, right: 417, bottom: 405, radius: 62 } as const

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

export type Bubble = Box & { from: 'them' | 'me'; tail: boolean }

/**
 * The conversation above the composer, as outlines with a bar for each one's line of text, so
 * nothing in it reads louder than the glass. Placed as iOS 27 places them (measured in a 9to5Mac
 * screenshot of the same phone): 40 pt tall, 16.5 pt in from the screen's side, 4 pt apart within
 * one sender's run and 12 pt between senders, the last of a run with a tail.
 */
const side = 16.5
const height = 40
export const bubbles: readonly Bubble[] = [
  { from: 'them', tail: true, left: screen.left + side, top: up(388), width: 170, height },
  { from: 'me', tail: false, left: screen.right - side - 120, top: up(336), width: 120, height },
  { from: 'me', tail: true, left: screen.right - side - 190, top: up(292), width: 190, height },
  { from: 'them', tail: false, left: screen.left + side, top: up(240), width: 212, height },
  { from: 'them', tail: true, left: screen.left + side, top: up(196), width: 150, height },
  { from: 'me', tail: true, left: screen.right - side - 176, top: up(144), width: 176, height },
]

/** "Delivered" under the last bubble of mine, 25 pt in from the screen's side. */
export const delivered: Box = { left: screen.right - 25 - 62, top: up(96.5), width: 62, height: 8 }

/**
 * A bubble's outline. iOS 27's tail droops from under the bubble's corner on the sender's side,
 * 6.5 pt down and about 9 pt in, rather than sticking out sideways.
 */
export function bubblePath({ from, tail, left, top, width, height }: Bubble) {
  const r = height / 2
  const bottom = top + height
  // Drawn as a bubble from me (tail bottom right), mirrored about its middle for one from them.
  const x = (value: number) => (from === 'me' ? left + value : left + width - value)
  const sweep = from === 'me' ? 1 : 0
  const corner = tail
    ? [
        // Round the corner to where the tail leaves it, down to the tip and back along the bottom.
        `A ${r} ${r} 0 0 ${sweep} ${x(width - 10.5)} ${bottom - 2.6}`,
        `C ${x(width - 9.5)} ${bottom + 1} ${x(width - 8)} ${bottom + 5} ${x(width - 8.5)} ${bottom + 6.5}`,
        `C ${x(width - 12)} ${bottom + 6} ${x(width - 16)} ${bottom} ${x(width - 24)} ${bottom}`,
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
