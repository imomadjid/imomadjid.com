/**
 * Allo's x-height over its em (1118 of 2048). A word set in another face with
 * `font-size-adjust: ex-height` at this lines its lowercase up with the paragraph's, whatever its
 * own proportions: `from-font` would read the word's own face, not Allo's.
 */
export const alloEx = `ex-height 0.546`

/**
 * The faces the type treatments show at rest (declared in ./type.css), for the homepage to
 * preload with `fontPreload`: each is a subset of a few glyphs, a kilobyte or two, so it arrives
 * with the page and no word changes width as it swaps in.
 */
export const typeFontPreloads = [
  '/fonts/newsreader/newsreader-italic-subset.woff2',
  '/fonts/geist-mono/geist-mono-subset.woff2',
  '/fonts/geist-serif/geist-serif-hearts-subset.woff2',
  '/fonts/instrument-serif/instrument-serif-regular-subset.woff2',
  '/fonts/instrument-serif/instrument-serif-italic-subset.woff2',
  '/fonts/averia-serif-libre/averia-italic-subset.woff2',
]
