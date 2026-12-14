// Decoded photos, shared by the Gallery's renderers, so hovering a tile can warm up the photo its
// full-screen view needs.

const decoded = new Map<string, Promise<HTMLImageElement>>()
const ready = new Map<string, HTMLImageElement>()
// The same photos by their absolute address, as an <img>'s `src` and `currentSrc` give it.
const readyAt = new Map<string, HTMLImageElement>()

/** The photo at `url`, decoded; loads once per page. */
export function decodedImage(url: string): Promise<HTMLImageElement> {
  let image = decoded.get(url)
  if (!image) {
    const element = new Image()
    element.src = url
    // Kept by the absolute address the element reports, which drawable looks it up by.
    image = Promise.all([element.decode(), keepBitmap(element.src)]).then(() => {
      ready.set(url, element)
      readyAt.set(element.src, element)
      return element
    })
    // A failed load can be tried again.
    image.catch(() => decoded.delete(url))
    decoded.set(url, image)
  }
  return image
}

/** The photo at `url` if `decodedImage` has finished decoding it, without waiting. */
export function decodedNow(url: string): HTMLImageElement | undefined {
  return ready.get(url)
}

// The renderers upload photos by drawing them into a 2D canvas, which in Chrome decodes an
// <img> again on the main thread, for every upload, whether or not it was decoded to show
// (tens of milliseconds a photo on a phone). A bitmap decoded from the file's bytes is decoded
// off the main thread, once, and draws the same pixels. The most recently used are kept, up to
// this many bytes; the rest are drawn from their <img>.
const BITMAP_BUDGET = 48 * 1024 * 1024
const bitmaps = new Map<string, ImageBitmap>()
let bitmapBytes = 0

const bytesOf = (bitmap: ImageBitmap) => bitmap.width * bitmap.height * 4

/**
 * The file at `url` decoded off the main thread, for the caller to draw and close; null where
 * that isn't possible. The file is in the HTTP cache from its <img>'s own load.
 */
export async function decodeBitmap(url: string): Promise<ImageBitmap | null> {
  if (!('createImageBitmap' in globalThis)) return null
  try {
    const response = await fetch(url)
    if (!response.ok) return null
    return await createImageBitmap(await response.blob())
  } catch {
    return null
  }
}

async function keepBitmap(url: string) {
  if (bitmaps.has(url)) return
  const bitmap = await decodeBitmap(url)
  if (!bitmap) return
  if (bitmaps.has(url) || bytesOf(bitmap) > BITMAP_BUDGET) {
    bitmap.close()
    return
  }
  bitmaps.set(url, bitmap)
  bitmapBytes += bytesOf(bitmap)
  for (const [oldest, old] of bitmaps) {
    if (bitmapBytes <= BITMAP_BUDGET) break
    bitmaps.delete(oldest)
    bitmapBytes -= bytesOf(old)
    old.close()
  }
}

/**
 * The decoded bitmap of what `image` shows, if one is kept, to draw in its place; a photo
 * `decodedImage` loaded has one while it is among the most recently used. It is in the file's
 * own pixels: an <img> picked from a `srcset` by width reports a natural size scaled by its
 * density, so scale a source rect in its natural size by `bitmap.width / image.naturalWidth`.
 */
function bitmapOf(image: HTMLImageElement): ImageBitmap | undefined {
  const url = image.currentSrc || image.src
  const bitmap = bitmaps.get(url)
  if (
    !bitmap ||
    image.naturalWidth === 0 ||
    Math.abs(bitmap.width / bitmap.height - image.naturalWidth / image.naturalHeight) > 0.01
  )
    return undefined
  // Most recently used last.
  bitmaps.delete(url)
  bitmaps.set(url, bitmap)
  return bitmap
}

/** A source to draw a photo from, and the scale from its <img>'s natural size to its pixels. */
export type Drawable = { source: CanvasImageSource; scale: number }

/**
 * What to draw for `image` into a 2D canvas (`decoded`, its bitmap, if the caller has one), and
 * the scale from its natural size to that
 * source's pixels. Chrome reads an <img>'s source rect in its file's pixels, but an <img> picked
 * from a `srcset` by width reports a natural size scaled by its density (340 px for a 1600 px
 * file shown 340 px wide), so its natural size would draw only its top left corner. A kept
 * bitmap or a decoded copy without a `srcset` reports its file's own size.
 */
export function drawable(image: HTMLImageElement, decoded?: ImageBitmap): Drawable {
  if (image.naturalWidth === 0) return { source: image, scale: 1 }
  const bitmap = decoded ?? bitmapOf(image)
  if (bitmap) return { source: bitmap, scale: bitmap.width / image.naturalWidth }
  const plain = readyAt.get(image.currentSrc || image.src)
  if (plain && plain.naturalWidth > 0)
    return { source: plain, scale: plain.naturalWidth / image.naturalWidth }
  return { source: image, scale: 1 }
}
