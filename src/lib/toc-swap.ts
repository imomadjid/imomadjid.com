import type { CSSProperties } from 'react'

// How the homepage's contents turn into an open doohickey's, and back (src/components/
// table-of-contents.tsx). The Doohickeys row is the hinge. Opening, it rises to sit under the logo;
// the rows above it go as it passes them, the nearest first; the rows below go top-down, sliding
// into an indent; and the doohickeys come in top-down after them, from the left into that indent,
// each hung off a faint branch from the Doohickeys row. Closing runs it back: the doohickeys go
// bottom-up, the Doohickeys row sinks to its place, the rows above come back as it passes them,
// and the rows below slide back out of the indent. Our own timing: a beat of 35 ms between rows,
// 240 ms fades, the rise and fall on the contents' `.smooth`.

const beat = 35
/** Where the rows' second phase starts: the doohickeys coming in, or the rows below coming back. */
const after = 120
/** How far a row slides into or out of the indent, in px. */
const shift = 12
/** A row's height: a link's 32 px (min-h-8). */
export const rowHeight = 32
/** How far the doohickeys sit in from the Doohickeys row, room for their branches. */
export const indent = 20

/** A row's place and state: where it sits, whether it shows, and how long it waits to change. */
type RowMotion = { x: number; y: number; shown: boolean; delay: number }

/**
 * A row of the homepage's own (`index` among the rows under the logo), given which of them is the
 * hinge (`hinge`, -1 for none) and whether a doohickey is open.
 */
export function sectionRow(index: number, hinge: number, open: boolean): RowMotion {
  const home = index * rowHeight
  if (index === hinge)
    return open
      ? { x: 0, y: 0, shown: true, delay: 0 }
      : { x: 0, y: home, shown: true, delay: beat }
  const above = hinge >= 0 && index < hinge
  if (open) {
    return above
      ? { x: 0, y: home - shift, shown: false, delay: (hinge - 1 - index) * beat }
      : { x: shift, y: home, shown: false, delay: (index - hinge - 1) * beat }
  }
  return above
    ? { x: 0, y: home, shown: true, delay: beat + index * beat }
    : { x: 0, y: home, shown: true, delay: after + (index - hinge - 1) * beat }
}

/** A doohickey's row (`index` of `count`), under the hinge. */
export function doohickeyRow(index: number, count: number, open: boolean): RowMotion {
  const y = (index + 1) * rowHeight
  return open
    ? { x: 0, y, shown: true, delay: after + index * beat }
    : { x: -shift, y, shown: false, delay: (count - 1 - index) * beat }
}

/** A row's style for its motion: placed by `translate`, faded and blurred while it doesn't show. */
export function rowMotionStyle({ x, y, shown, delay }: RowMotion): CSSProperties {
  return {
    translate: `${x}px ${y}px`,
    opacity: shown ? 1 : 0,
    filter: shown ? 'blur(0px)' : 'blur(3px)',
    transitionDelay: `${delay}ms`,
  }
}
