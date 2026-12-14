import { galleryTuning } from '#/lib/gallery-settings'
import { spring, swiftui } from '#/lib/transition'

// The motion of a doohickey opening out of its card and back (src/components/doohickey-view.tsx).
// Each spring says whether it is Apple's (DESIGN.md) or tuned.
export const doohickeyTuning = {
  open: {
    /** Apple's: the app open's card, 0.24 s at a damping ratio of 1. */
    motion: spring(0.24),
    /**
     * Our own: the open card, as wide as the screen less its padding (`narrow` below `wide` px
     * across, as on a phone, else `wide`), `height` of the screen tall, its corners `radius`.
     */
    card: { padding: { narrow: 24, wide: 48 }, wide: 640, height: 0.5, radius: 32 },
    /** Our own: the open card's content, but for shared elements, fades in over this last share. */
    fade: 0.4,
  },
  /** Apple's: the app close's card, 0.336 s at 1, slower than the open as Apple's is. */
  close: spring(0.336),
  /**
   * The page behind, as the Gallery recedes it (galleryTuning.recede), so the two read as one
   * system: shrinking on Apple's Home Screen spring, growing back on our quicker one.
   */
  recede: galleryTuning.recede,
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
