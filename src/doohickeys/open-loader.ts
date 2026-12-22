import type { DoohickeyCover } from '#/doohickeys/cover'
import type DoohickeyView from '#/doohickeys/view'

// The code of an open doohickey: its cover and its view, with every doohickey's essay. It stays
// out of the homepage's first load, so this module names the components as types only.

type DoohickeyCode = { Cover: typeof DoohickeyCover; View: typeof DoohickeyView }

let loaded: DoohickeyCode | undefined

/** Keeps the pair as its module runs (src/doohickeys/open-code.tsx), whoever loaded that. */
export function registerDoohickeyCode(code: DoohickeyCode) {
  loaded = code
}

/** Loads the pair: the open doohickey's route loader does, which a hover on a card preloads. */
export const loadDoohickeyCode = () =>
  import('#/doohickeys/open-code').then(({ doohickeyCode }) => doohickeyCode)

/** The pair, once its code has loaded, to render as it is rather than through `lazy`. */
export const loadedDoohickeyCode = () => loaded
