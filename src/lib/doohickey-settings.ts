import { galleryTuning } from '#/lib/gallery-settings'
import { swiftui } from '#/lib/transition'

// The motion of a doohickey opening out of its card and back (src/components/doohickey-view.tsx).
// Each spring says whether it is Apple's (DESIGN.md) or tuned.
export const doohickeyTuning = {
  open: {
    /**
     * Apple's: SwiftUI's `.smooth` (its default `.spring`), 0.5 s at a damping ratio of 1, the
     * spring a `matchedGeometryEffect` moves a shared element on. The app open's 0.24 s, tried
     * first, read as too quick for a card that only grows into a larger card.
     */
    motion: swiftui.smooth,
    /**
     * Our own: the open card, as wide as the homepage's column (`column` px at most, `side` px in
     * from the screen's sides, as the column is) and centred as it is, `height` of the screen tall,
     * as far down as `top` (`narrow` below `wide` px across, as on a phone). Its corners keep the
     * card's radius as it grows (doohickey-flight.ts).
     */
    card: {
      column: 544,
      side: 24,
      top: { narrow: 24, wide: 48 },
      wide: 640,
      height: 0.5,
    },
    /** Our own: the open card's content, but for shared elements, fades in over this last share. */
    fade: 0.4,
  },
  /** Apple's: the same `.smooth` back, as SwiftUI moves a shared element home on the same spring. */
  close: swiftui.smooth,
  /**
   * Landing, the flying card (above the Sunlit light, so unlit) fades out over this many seconds
   * over its card as the card's light and shadow come in, rather than switching on at once.
   */
  relight: 0.3,
  /**
   * Taking off, the flying card fades in over this many seconds as the card's light and shadow
   * go, the mirror of `relight`; quicker, as the flying card leaves the card as it grows.
   */
  takeoff: 0.15,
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
