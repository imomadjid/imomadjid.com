import { easing, spring } from '#/lib/transition'

// The Gallery's motion: its tiles' zoom, a photo's flight out and back, the readout under it,
// stepping between photos, and the page receding behind them. Each spring and curve says whether
// it is Apple's (DESIGN.md) or tuned: our own, set by eye, and deliberately not Apple's. The other
// values (leads, bends, shifts) are the site's own; Apple has no counterpart for them.
export const galleryTuning = {
  /** The See more tile's zoom out to the whole grid. */
  seeMore: {
    /** Tuned: a strong ease-out of our own, not one of Apple's four curves. */
    motion: easing(0.5, [0.22, 1, 0.36, 1]),
    /** Seconds the corners start after the middle. */
    lead: 0.15,
    /** Extra magnification of the middle halfway through a move. */
    bulge: 0,
  },
  /** A featured photo's zoom inside its tile on hover. */
  photo: {
    /** Tuned: the See more zoom's curve, a little slower. */
    motion: easing(0.6, [0.22, 1, 0.36, 1]),
    lead: 0.12,
    /** How far the photo zooms in: 0.06 is 6%. */
    zoom: 0.06,
  },
  /**
   * A photo flying out of its tile, or the See more grid into the overlay, and back: a spring per
   * corner without bounce, its visual duration the corners' average response. It settles in about
   * one and a half responses.
   */
  expand: {
    /**
     * Tuned: Apple's app open runs on 0.24 s at a damping ratio of 1; ours takes over twice as
     * long.
     */
    open: spring(0.55),
    /**
     * Tuned: back into the tile, quicker than the open. Apple's close (0.336 s) is slower than
     * its open.
     */
    close: spring(0.38),
    /**
     * How far the corners' responses spread either side of it on the most lopsided move: 0.5 is
     * half, Apple's, as it spreads the rows of its app open.
     */
    spread: 0.5,
    /**
     * How late a single photo's far side sets off behind its leading corner, in responses, for a
     * corner lagging by the viewport's diagonal, growing with the square of the lag, so the
     * leader keeps the spring's snap and the photo's edges bend on the way. Late points' springs
     * are quickened to make it up (up to twice), so the photo lands when the four corners alone
     * would have. A tile centred across the screen doesn't bend, and 0 is the four corners'
     * flight as it was. On the dev site, `?flight.bend=`.
     */
    bend: 1.2,
    /**
     * `bend` for the See more grid flying into the overlay, as one sheet led from its far
     * corner. The sheet spans the screen, so at the photo's bend its near side would hold back
     * long enough to pinch it into blades. On the dev site, `?flight.cellsBend=`.
     */
    cellsBend: 0.2,
    /**
     * How long the far side eases into its spring, in responses at a bend of 1 or more (less at
     * a slighter bend), tapering to nothing at the leading corner, so the line between the points under way and those still waiting curves
     * rather than creases. On the dev site, `?flight.ease=`.
     */
    ease: 0.25,
    /** Seconds a closed photo takes to fade into its tile, bringing the Sunlit light back in. */
    relight: 0.3,
  },
  /**
   * The See more close's landing: the photos fly into the tile's whole 4x4 grid a little small,
   * and the grid springs on from there into the tile's 2x crop (or the whole grid it shows
   * zoomed out, or a phone's 2x2), in one motion, as the springs carry the photos home.
   */
  landing: {
    /** How large the grid the photos land in is, against the tile: 0.88 is 88%. */
    scale: 0.88,
    /**
     * Tuned in DialKit: the photos' flight into that grid, a 0.39 s response with a bounce of
     * 0.13, so the photos ease into the small 4x4 and settle with the faintest give (0.4% past
     * it).
     */
    flight: spring(0.39, 0.13),
    /**
     * `expand.spread` for that flight: the nearest photo still leads, but the farthest trail on
     * springs only a quarter slower, so they don't creep in after the rest have made the 4x4.
     */
    spread: 0.25,
    /**
     * Tuned in DialKit: the spring on into the tile, relaxed, so the whole grid shows a moment
     * before it eases on, with some bounce (4.6% past it), so it springs rather than eases. Apple
     * lands things in place without bounce; this one is meant to spring.
     */
    motion: spring(0.7, 0.3),
    /**
     * When the spring on sets off: once every photo has made this share of its way into the
     * small grid, so the whole 4x4 shows before it springs on. It starts from rest, so the turn is
     * one motion.
     */
    start: 0.99,
    /** Tuned: the See more tile's grid shrinking to `scale` while pressed, and back. */
    press: spring(0.3, 0.15),
  },
  /** The exposure readout under an open photo. */
  readout: {
    /**
     * How far into the photo's open it starts coming up, in the open's responses: before the
     * photo lands, so the two overlap rather than run one after the other.
     */
    start: 0.6,
    /**
     * Tuned: each readout's rise, crossfade and unblur. Apple has no counterpart; it has no
     * bounce, as Apple's springs that land in place don't.
     */
    motion: spring(0.45),
    /** Seconds each readout starts after the one before it. */
    stagger: 0.04,
  },
  /**
   * Stepping to the next or previous photo while one is open: the new photo fades up over the
   * last through a blur, sliding a little the way the step goes, while the rounded outline they
   * show through moves from one photo's shape to the other's. Nothing zooms, and the last photo
   * holds still under the new one.
   */
  navigate: {
    /**
     * Apple's: SwiftUI's `.smooth`, for the new photo's slide and its fade where the outline
     * narrows to it.
     */
    motion: spring(0.5),
    /**
     * Tuned: the outline's move between a portrait and a landscape photo, the blur, and the
     * readout following the photo's bottom. No bounce: an outline that overshoots reads as a zoom.
     */
    frame: spring(0.45),
    /**
     * Tuned: the new photo's fade where the outline widens to it, so its sides arrive nearly
     * opaque.
     */
    reveal: spring(0.3),
    /**
     * How far the new photo slides in, in px, under photos 800 px wide or wider; narrower sets (a
     * phone) slide and blur in proportion.
     */
    shift: 14,
    /** How blurred the new photo comes in, in px, scaled as `shift` is. */
    blur: 10,
  },
  /** The page shrinking behind an open photo or the See more overlay, as iOS's Home Screen does. */
  recede: {
    /** Tuned: how small the page gets, 0.94 is 94%. Apple's Home Screen shrinks to 0.88. */
    scale: 0.94,
    /** Apple's: the Home Screen's spring, 0.7 s at a damping ratio of 0.88. */
    open: spring(0.7, 0.12),
    /**
     * Tuned: Apple grows the Home Screen back on the same 0.7 s spring; ours is quicker and
     * doesn't bounce, so the page is at full size by the time a closing photo lands in its tile.
     */
    close: spring(0.45),
  },
}

export type GalleryTuning = typeof galleryTuning
