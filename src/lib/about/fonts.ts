// Display faces the About treatments set words in, self-hosted under public/fonts/<family>/ with
// their licences, as Allo is. A face shown at rest is declared with @font-face in its package's
// sheet, so it is in the server-rendered stylesheet and the browser fetches it as the word paints;
// if it is small, the homepage preloads it (`fontPreload`). A face shown only after an interaction
// (the font picker on “how”) is registered here, from script, when it is first needed.

/** A self-hosted face to register from script: its family, its woff2 file and its descriptors. */
export type LazyFace = {
  family: string
  /** Under /fonts/, as public/ serves it: `/fonts/avara/avara-bold-italic.woff2`. */
  url: string
  descriptors?: FontFaceDescriptors
}

const registered = new Map<string, Promise<boolean>>()

/**
 * Registers `face` with the document once and loads it. Resolves true once it can render, false
 * if it failed to load (the text keeps its fallback). Client only: call it in an effect or a
 * handler.
 */
export function loadFace({ family, url, descriptors }: LazyFace) {
  const key = `${family}|${url}|${JSON.stringify(descriptors ?? {})}`
  let loading = registered.get(key)
  if (!loading) {
    const face = new FontFace(family, `url(${url}) format('woff2')`, descriptors)
    document.fonts.add(face)
    loading = face.load().then(
      () => true,
      () => false,
    )
    registered.set(key, loading)
  }
  return loading
}

// How long a treatment waits for a face before it measures in the fallback.
const fontTimeout = 3000

/**
 * Resolves once the face `font` names (CSS shorthand: `600 16px Geist Mono`) has loaded,
 * whether @font-face or `loadFace` declared it, or after a few seconds without it, so a treatment
 * that measures its letters measures the face it shows. Client only.
 */
export function fontReady(font: string) {
  if (document.fonts.check(font)) return Promise.resolve()
  const timeout = new Promise<void>((resolve) => setTimeout(resolve, fontTimeout))
  return Promise.race([document.fonts.load(font).then(() => {}), timeout]).catch(() => {})
}

/**
 * A `<link rel="preload">` for a small face shown at rest, for the homepage's `head().links`, so it
 * arrives with the page and doesn't swap in after the word has painted. Fonts are fetched in CORS
 * mode, so the preload must be too or the browser fetches the file twice.
 */
export const fontPreload = (href: string) => ({
  rel: 'preload',
  href,
  as: 'font',
  type: 'font/woff2',
  crossOrigin: 'anonymous' as const,
})
