import type { CSSProperties } from 'react'

// How the homepage's contents turn into an open doohickey's, and back (src/components/
// table-of-contents.tsx). The Doohickeys row is the hinge. Opening, it rises to sit under the logo,
// and everything below it rises with it as one block, by as far: the rows below fade out as it
// goes, top-down, and the doohickeys fade in where they were, so the row under Doohickeys becomes
// the first doohickey, and so on. The rows above it fade where they are as it passes them, the nearest
// first. Closing runs it back. Nothing moves sideways. Our own timing: a beat of 35 ms between
// rows, 240 ms fades, the moves on the contents' `.smooth`, all at once.

const beat = 35
/** When the doohickeys start fading in, or the rows below them back. */
const after = 80
/** The beat between the doohickeys as they come in, a little slower than the rest so they read as a cascade. */
const cascade = 50
/** A row's height: a link's 32 px (min-h-8). */
export const rowHeight = 32
/** How far the doohickeys sit in from the Doohickeys row, room for their branches. */
export const indent = 20

/** A row's place and state: where it sits, whether it shows, and when its move and fade start. */
type RowMotion = { x?: number; y: number; shown: boolean; move: number; fade: number }

/**
 * A row of the homepage's own (`index` among the rows under the logo), given which of them is the
 * hinge (`hinge`, -1 for none) and whether a doohickey is open.
 */
export function sectionRow(index: number, hinge: number, open: boolean): RowMotion {
  const home = index * rowHeight
  const rise = Math.max(0, hinge) * rowHeight
  if (index === hinge) return { y: open ? 0 : home, shown: true, move: 0, fade: 0 }
  if (hinge >= 0 && index < hinge) {
    // Above the hinge: it fades where it is as the hinge passes, and back as it passes again.
    return open
      ? { y: home, shown: false, move: 0, fade: (hinge - 1 - index) * beat }
      : { y: home, shown: true, move: 0, fade: beat + index * beat }
  }
  // Below it: it rises with the hinge, fading out top-down, and comes back fading in.
  const below = index - hinge - 1
  return open
    ? { x: indent, y: home - rise, shown: false, move: below * cascade, fade: below * beat }
    : { y: home, shown: true, move: 0, fade: after + below * beat }
}

/**
 * A doohickey's row (`index` of `count`), under the hinge: it rises with the hinge from where the
 * rows below it were, and in from their edge into the indent as they slide into it, so the row in
 * its place seems to become it; it goes back down and out with it, fading out bottom-up.
 */
export function doohickeyRow(
  index: number,
  count: number,
  hinge: number,
  open: boolean,
): RowMotion {
  const y = (index + 1) * rowHeight
  return open
    ? { y, shown: true, move: index * cascade, fade: after + index * cascade }
    : {
        x: -indent,
        y: y + Math.max(0, hinge) * rowHeight,
        shown: false,
        move: 0,
        fade: (count - 1 - index) * beat,
      }
}

/**
 * Where the doohickeys' branches hang: with the first of them, under the heading. They never fade:
 * they draw themselves in and out (`branch`).
 */
export function branchLine(count: number, hinge: number, open: boolean): RowMotion {
  return { ...doohickeyRow(0, count, hinge, open), x: 0, shown: true }
}

// The branches, in px from where they hang: the line drops from just under the heading (`top`),
// down the left of the names (`left`, the middle of a 1 px stroke on a whole pixel), turns on a
// quarter circle (`turn`) and runs on into the name (`end`), level with its middle.
const top = -6
const left = 5.5
const turn = 6
const end = 15.5
/** How fast a branch draws, px a ms: a row's height a cascade beat, so its tip keeps up with them. */
const speed = rowHeight / cascade

/** How far into a name's fade its branch's tip reaches it, so the tip arrives with the name, not before. */
const settleIn = 120

/** A doohickey's branch: its path, its length and how it draws in or out. */
type Branch = { d: string; length: number; duration: number; delay: number }

/**
 * The branch to a doohickey (`index` of `count`): one path down the line and round into its name,
 * drawn along its length at one speed for all, so where they share the line their tips run
 * together, and each turns off into its name as the tip passes, as the name comes in. Closing,
 * the deepest goes first, and each starts back as the one below's tip passes its turn.
 */
export function branch(index: number, count: number, open: boolean): Branch {
  const middle = index * rowHeight + rowHeight / 2
  const drop = middle - turn - top
  const length = drop + (Math.PI * turn) / 2 + (end - left - turn)
  const d = `M${left} ${top}V${middle - turn}A${turn} ${turn} 0 0 0 ${left + turn} ${middle}H${end}`
  const first = rowHeight / 2 - turn - top + (Math.PI * turn) / 2 + (end - left - turn)
  const delay = open ? after + settleIn - first / speed : ((count - 1 - index) * rowHeight) / speed
  return { d, length, duration: length / speed, delay }
}

/**
 * A row's style for its motion: placed by `translate`, faded and blurred while it doesn't show,
 * its move and its fade each on their own delay (in the order of the rows' transition-property).
 */
export function rowMotionStyle({ x = 0, y, shown, move, fade }: RowMotion): CSSProperties {
  return {
    translate: `${x}px ${y}px`,
    opacity: shown ? 1 : 0,
    filter: shown ? 'blur(0px)' : 'blur(3px)',
    transitionDelay: `${move}ms, ${fade}ms, ${fade}ms`,
  }
}
