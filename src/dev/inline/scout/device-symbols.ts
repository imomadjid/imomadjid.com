// Device glyphs for the web-to-mobile morph, drawn by hand in the manner of SF Symbols.
//
// These are NOT Apple's SF Symbols and contain none of Apple's path data: each was laid out
// by eye from raster renderings (Apple Support's device glyphs for iPhone, iPad and Mac, and
// the laptop in Apple's SF Symbols 7 artwork) as four rounded rectangles on a 24-unit grid.
//
// Every glyph is the same four subpaths in the same order with the same commands
// (outer, inner, mark, bar), so any one morphs into any other: interpolate the `d` strings
// (CSS `d: path()` transitions work, as the command lists match) or, better, interpolate
// the rectangles with `mixSymbols` and build the path with `symbolPath`.
// Draw with `fill=currentColor` and the default nonzero fill rule: `inner` runs
// counter-clockwise to cut the screen out of `outer`.
//
// The line weight is 1.5 units, about SF Symbols' regular weight at this scale; for a lighter
// or heavier set, move `inner` in or out from `outer`.

/** A rounded rectangle: left, top, right, bottom, then corner radii from top left, clockwise. */
export type SymbolRect = readonly [
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  topLeft: number,
  topRight: number,
  bottomRight: number,
  bottomLeft: number,
]

export type DeviceSymbol = {
  /** What it draws. */
  note: string
  /** The device's outline. */
  outer: SymbolRect
  /** The screen, cut out of the outline. */
  inner: SymbolRect
  /** The camera cutout: a Dynamic Island pill, a camera hole, or a point where there is none. */
  mark: SymbolRect
  /** The home indicator, the laptop's base, or the foldable's hinge line. */
  bar: SymbolRect
  /** The whole glyph as one path. */
  d: string
}

export const deviceSymbolViewBox = '0 0 24 24'

export const deviceSymbolNames = [
  'iphone',
  'ipad',
  'ipadLandscape',
  'macbook',
  'iphoneDuoClosed',
] as const

export type DeviceSymbolName = (typeof deviceSymbolNames)[number]

export const deviceSymbols = {
  // iPhone 18 Pro: tall rounded rectangle, the redesigned (narrower) Dynamic Island pill, home indicator.
  iphone: {
    note: 'iPhone 18 Pro: tall rounded rectangle, the redesigned (narrower) Dynamic Island pill, home indicator.',
    outer: [6.25, 2, 17.75, 22, 3.1, 3.1, 3.1, 3.1],
    inner: [7.75, 3.5, 16.25, 20.5, 1.6, 1.6, 1.6, 1.6],
    mark: [10.2, 4.95, 13.8, 6.25, 0.65, 0.65, 0.65, 0.65],
    bar: [10, 18.5, 14, 19.4, 0.45, 0.45, 0.45, 0.45],
    d: 'M9.35 2L14.65 2C16.362 2 17.75 3.388 17.75 5.1L17.75 18.9C17.75 20.612 16.362 22 14.65 22L9.35 22C7.638 22 6.25 20.612 6.25 18.9L6.25 5.1C6.25 3.388 7.638 2 9.35 2ZM9.35 3.5C8.466 3.5 7.75 4.216 7.75 5.1L7.75 18.9C7.75 19.784 8.466 20.5 9.35 20.5L14.65 20.5C15.534 20.5 16.25 19.784 16.25 18.9L16.25 5.1C16.25 4.216 15.534 3.5 14.65 3.5L9.35 3.5ZM10.85 4.95L13.15 4.95C13.509 4.95 13.8 5.241 13.8 5.6L13.8 5.6C13.8 5.959 13.509 6.25 13.15 6.25L10.85 6.25C10.491 6.25 10.2 5.959 10.2 5.6L10.2 5.6C10.2 5.241 10.491 4.95 10.85 4.95ZM10.45 18.5L13.55 18.5C13.799 18.5 14 18.701 14 18.95L14 18.95C14 19.199 13.799 19.4 13.55 19.4L10.45 19.4C10.201 19.4 10 19.199 10 18.95L10 18.95C10 18.701 10.201 18.5 10.45 18.5Z',
  },
  // iPad Pro, portrait: rounded rectangle and home indicator; no cutout, so the mark is collapsed to a point.
  ipad: {
    note: 'iPad Pro, portrait: rounded rectangle and home indicator; no cutout, so the mark is collapsed to a point.',
    outer: [4.5, 2, 19.5, 22, 2.6, 2.6, 2.6, 2.6],
    inner: [6, 3.5, 18, 20.5, 1.1, 1.1, 1.1, 1.1],
    mark: [12, 5.6, 12, 5.6, 0, 0, 0, 0],
    bar: [9.5, 18.5, 14.5, 19.4, 0.45, 0.45, 0.45, 0.45],
    d: 'M7.1 2L16.9 2C18.336 2 19.5 3.164 19.5 4.6L19.5 19.4C19.5 20.836 18.336 22 16.9 22L7.1 22C5.664 22 4.5 20.836 4.5 19.4L4.5 4.6C4.5 3.164 5.664 2 7.1 2ZM7.1 3.5C6.492 3.5 6 3.992 6 4.6L6 19.4C6 20.008 6.492 20.5 7.1 20.5L16.9 20.5C17.508 20.5 18 20.008 18 19.4L18 4.6C18 3.992 17.508 3.5 16.9 3.5L7.1 3.5ZM12 5.6L12 5.6C12 5.6 12 5.6 12 5.6L12 5.6C12 5.6 12 5.6 12 5.6L12 5.6C12 5.6 12 5.6 12 5.6L12 5.6C12 5.6 12 5.6 12 5.6ZM9.95 18.5L14.05 18.5C14.299 18.5 14.5 18.701 14.5 18.95L14.5 18.95C14.5 19.199 14.299 19.4 14.05 19.4L9.95 19.4C9.701 19.4 9.5 19.199 9.5 18.95L9.5 18.95C9.5 18.701 9.701 18.5 9.95 18.5Z',
  },
  // iPad Pro, landscape (how the M5 iPad Pro is held; its camera is on the long edge).
  ipadLandscape: {
    note: 'iPad Pro, landscape (how the M5 iPad Pro is held; its camera is on the long edge).',
    outer: [2, 4.5, 22, 19.5, 2.6, 2.6, 2.6, 2.6],
    inner: [3.5, 6, 20.5, 18, 1.1, 1.1, 1.1, 1.1],
    mark: [12, 7.6, 12, 7.6, 0, 0, 0, 0],
    bar: [9.5, 16, 14.5, 16.9, 0.45, 0.45, 0.45, 0.45],
    d: 'M4.6 4.5L19.4 4.5C20.836 4.5 22 5.664 22 7.1L22 16.9C22 18.336 20.836 19.5 19.4 19.5L4.6 19.5C3.164 19.5 2 18.336 2 16.9L2 7.1C2 5.664 3.164 4.5 4.6 4.5ZM4.6 6C3.992 6 3.5 6.492 3.5 7.1L3.5 16.9C3.5 17.508 3.992 18 4.6 18L19.4 18C20.008 18 20.5 17.508 20.5 16.9L20.5 7.1C20.5 6.492 20.008 6 19.4 6L4.6 6ZM12 7.6L12 7.6C12 7.6 12 7.6 12 7.6L12 7.6C12 7.6 12 7.6 12 7.6L12 7.6C12 7.6 12 7.6 12 7.6L12 7.6C12 7.6 12 7.6 12 7.6ZM9.95 16L14.05 16C14.299 16 14.5 16.201 14.5 16.45L14.5 16.45C14.5 16.699 14.299 16.9 14.05 16.9L9.95 16.9C9.701 16.9 9.5 16.699 9.5 16.45L9.5 16.45C9.5 16.201 9.701 16 9.95 16Z',
  },
  // MacBook Pro with PROLED XDR Display: lid with rounded top corners, the floating Dynamic Island pill, and the wider base bar.
  macbook: {
    note: 'MacBook Pro with PROLED XDR Display: lid with rounded top corners, the floating Dynamic Island pill, and the wider base bar.',
    outer: [3.5, 5.75, 20.5, 17, 2.2, 2.2, 0, 0],
    inner: [5, 7.25, 19, 16.4, 0.7, 0.7, 0, 0],
    mark: [10.7, 8.1, 13.3, 9.1, 0.5, 0.5, 0.5, 0.5],
    bar: [1, 16.4, 23, 18.25, 0.925, 0.925, 0.925, 0.925],
    d: 'M5.7 5.75L18.3 5.75C19.515 5.75 20.5 6.735 20.5 7.95L20.5 17C20.5 17 20.5 17 20.5 17L3.5 17C3.5 17 3.5 17 3.5 17L3.5 7.95C3.5 6.735 4.485 5.75 5.7 5.75ZM5.7 7.25C5.313 7.25 5 7.563 5 7.95L5 16.4C5 16.4 5 16.4 5 16.4L19 16.4C19 16.4 19 16.4 19 16.4L19 7.95C19 7.563 18.687 7.25 18.3 7.25L5.7 7.25ZM11.2 8.1L12.8 8.1C13.076 8.1 13.3 8.324 13.3 8.6L13.3 8.6C13.3 8.876 13.076 9.1 12.8 9.1L11.2 9.1C10.924 9.1 10.7 8.876 10.7 8.6L10.7 8.6C10.7 8.324 10.924 8.1 11.2 8.1ZM1.925 16.4L22.075 16.4C22.586 16.4 23 16.814 23 17.325L23 17.325C23 17.836 22.586 18.25 22.075 18.25L1.925 18.25C1.414 18.25 1 17.836 1 17.325L1 17.325C1 16.814 1.414 16.4 1.925 16.4Z',
  },
  // iPhone Duo, closed, from the front: squarer left (hinge) corners, large right corners, a full-height hinge line inside the left edge, round camera hole top right. Not an Apple glyph: no official foldable SF Symbol could be verified.
  iphoneDuoClosed: {
    note: 'iPhone Duo, closed, from the front: squarer left (hinge) corners, large right corners, a full-height hinge line inside the left edge, round camera hole top right. Not an Apple glyph: no official foldable SF Symbol could be verified.',
    outer: [5.25, 2.5, 18.75, 21.5, 1.2, 3.4, 3.4, 1.2],
    inner: [6.75, 4, 17.25, 20, 0.3, 1.9, 1.9, 0.3],
    mark: [13.65, 5.95, 15.55, 7.85, 0.95, 0.95, 0.95, 0.95],
    bar: [8, 4, 8.9, 20, 0, 0, 0, 0],
    d: 'M6.45 2.5L15.35 2.5C17.228 2.5 18.75 4.022 18.75 5.9L18.75 18.1C18.75 19.978 17.228 21.5 15.35 21.5L6.45 21.5C5.787 21.5 5.25 20.963 5.25 20.3L5.25 3.7C5.25 3.037 5.787 2.5 6.45 2.5ZM7.05 4C6.884 4 6.75 4.134 6.75 4.3L6.75 19.7C6.75 19.866 6.884 20 7.05 20L15.35 20C16.399 20 17.25 19.149 17.25 18.1L17.25 5.9C17.25 4.851 16.399 4 15.35 4L7.05 4ZM14.6 5.95L14.6 5.95C15.125 5.95 15.55 6.375 15.55 6.9L15.55 6.9C15.55 7.425 15.125 7.85 14.6 7.85L14.6 7.85C14.075 7.85 13.65 7.425 13.65 6.9L13.65 6.9C13.65 6.375 14.075 5.95 14.6 5.95ZM8 4L8.9 4C8.9 4 8.9 4 8.9 4L8.9 20C8.9 20 8.9 20 8.9 20L8 20C8 20 8 20 8 20L8 4C8 4 8 4 8 4Z',
  },
} satisfies { [Name in DeviceSymbolName]: DeviceSymbol }

const kappa = 0.5523

function point(x: number, y: number) {
  return `${Math.round(x * 1000) / 1000} ${Math.round(y * 1000) / 1000}`
}

function rectPath([x0, y0, x1, y1, tl, tr, br, bl]: SymbolRect, counterClockwise = false) {
  if (counterClockwise) {
    return [
      `M${point(x0 + tl, y0)}`,
      `C${point(x0 + tl - tl * kappa, y0)} ${point(x0, y0 + tl - tl * kappa)} ${point(x0, y0 + tl)}`,
      `L${point(x0, y1 - bl)}`,
      `C${point(x0, y1 - bl + bl * kappa)} ${point(x0 + bl - bl * kappa, y1)} ${point(x0 + bl, y1)}`,
      `L${point(x1 - br, y1)}`,
      `C${point(x1 - br + br * kappa, y1)} ${point(x1, y1 - br + br * kappa)} ${point(x1, y1 - br)}`,
      `L${point(x1, y0 + tr)}`,
      `C${point(x1, y0 + tr - tr * kappa)} ${point(x1 - tr + tr * kappa, y0)} ${point(x1 - tr, y0)}`,
      `L${point(x0 + tl, y0)}`,
      'Z',
    ].join('')
  }
  return [
    `M${point(x0 + tl, y0)}`,
    `L${point(x1 - tr, y0)}`,
    `C${point(x1 - tr + tr * kappa, y0)} ${point(x1, y0 + tr - tr * kappa)} ${point(x1, y0 + tr)}`,
    `L${point(x1, y1 - br)}`,
    `C${point(x1, y1 - br + br * kappa)} ${point(x1 - br + br * kappa, y1)} ${point(x1 - br, y1)}`,
    `L${point(x0 + bl, y1)}`,
    `C${point(x0 + bl - bl * kappa, y1)} ${point(x0, y1 - bl + bl * kappa)} ${point(x0, y1 - bl)}`,
    `L${point(x0, y0 + tl)}`,
    `C${point(x0, y0 + tl - tl * kappa)} ${point(x0 + tl - tl * kappa, y0)} ${point(x0 + tl, y0)}`,
    'Z',
  ].join('')
}

type SymbolRects = Pick<DeviceSymbol, 'outer' | 'inner' | 'mark' | 'bar'>

/** One glyph's path from its four rectangles (the same string as its `d`). */
export function symbolPath({ outer, inner, mark, bar }: SymbolRects) {
  return rectPath(outer) + rectPath(inner, true) + rectPath(mark) + rectPath(bar)
}

function mixRect(from: SymbolRect, to: SymbolRect, t: number): SymbolRect {
  const mix = (index: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7) => from[index] + (to[index] - from[index]) * t
  return [mix(0), mix(1), mix(2), mix(3), mix(4), mix(5), mix(6), mix(7)]
}

/** The glyph a share `t` of the way from one to another; `t` may overshoot for a spring. */
export function mixSymbols(from: SymbolRects, to: SymbolRects, t: number): SymbolRects {
  return {
    outer: mixRect(from.outer, to.outer, t),
    inner: mixRect(from.inner, to.inner, t),
    mark: mixRect(from.mark, to.mark, t),
    bar: mixRect(from.bar, to.bar, t),
  }
}
