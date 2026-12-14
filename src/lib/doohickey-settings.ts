import { galleryTuning } from '#/lib/gallery-settings'
import { spring, swiftui } from '#/lib/transition'

// The motion of a doohickey opening out of its card and back (src/components/doohickey-view.tsx).
// Each spring says whether it is Apple's (DESIGN.md) or tuned.
export const doohickeyTuning = {
  /** Apple's: the app open's card, 0.24 s at a damping ratio of 1. */
  open: spring(0.24),
  /** Apple's: the app close's card, 0.336 s at 1, slower than the open as Apple's is. */
  close: spring(0.336),
  /**
   * The page behind, as the Gallery recedes it (galleryTuning.recede), so the two read as one
   * system: shrinking on Apple's Home Screen spring, growing back on our quicker one.
   */
  recede: galleryTuning.recede,
  /**
   * Our own: how far into the open (as a share of the way) the card's glass has faded into the
   * open view, and how far from the end of a close it fades back. Apple fades the icon over the
   * first 0.15 s of the open; Salaja's guess, not measured.
   */
  face: 0.35,
  /** Our own: how far into the open the card's rim and shadow start to fade, gone as it lands. */
  edge: 0.75,
  /** Stepping to the next doohickey: its content comes in on SwiftUI's `.smooth`. */
  step: { motion: swiftui.smooth, shift: 24, blur: 6 },
  /** A swipe down from the top edge, on a touch screen. */
  swipe: {
    /** How far, as a share of the viewport's height, takes the open view all the way home. */
    span: 0.75,
    /** Our own: a swipe this far (px) or this fast (px/s) down closes it; less springs it back. */
    distance: 96,
    speed: 600,
    /** The strip at the top it starts in, in px. */
    edge: 56,
  },
}
