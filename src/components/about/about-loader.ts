import type { AboutParagraphs } from '#/components/about/about-paragraphs'

// The About paragraphs' code (every treatment in src/components/about/) stays out of the
// homepage's first load. The server renders the paragraphs whole, so the page shows them, and
// their entrance plays, before this has loaded: the homepage hydrates them through `lazy`, which
// keeps the server's HTML in place until the code is in. The homepage's route loader loads it,
// so the server and a client-side visit render the paragraphs as they are.

let loaded: typeof AboutParagraphs | undefined

/** Loads the paragraphs' code. */
export function loadAboutParagraphs() {
  return import('#/components/about/about-paragraphs').then((module) => {
    loaded = module.AboutParagraphs
    return module
  })
}

/** The paragraphs, once their code has loaded, to render as they are rather than through `lazy`. */
export const loadedAboutParagraphs = () => loaded
