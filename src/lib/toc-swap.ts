import type { CSSProperties } from 'react'

// How the homepage's contents turn into an open doohickey's, and back (src/components/
// table-of-contents.tsx). The Doohickeys row is the hinge. Opening, it rises to sit under the logo,
// and everything below it rises with it as one block, by as far: the rows below fade out as it
// goes, top-down, and the doohickeys fade in where they were, so the row under Doohickeys becomes
// Untitled 1, and so on. The rows above it fade where they are as it passes them, the nearest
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

/** The doohickeys' branch line, which comes and goes with the first of them but stays under the heading. */
export function branchLine(count: number, hinge: number, open: boolean): RowMotion {
  return { ...doohickeyRow(0, count, hinge, open), x: 0, fade: open ? after : (count - 1) * beat }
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
