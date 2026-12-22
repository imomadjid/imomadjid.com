import { DoohickeyCover } from '#/doohickeys/cover'
import { registerDoohickeyCode } from '#/doohickeys/open-loader'
import DoohickeyView from '#/doohickeys/view'

/** What an open doohickey needs, in one chunk (src/doohickeys/open-loader.ts). */
export const doohickeyCode = { Cover: DoohickeyCover, View: DoohickeyView }

registerDoohickeyCode(doohickeyCode)

/**
 * The open doohickey's route component, so that Start preloads this chunk from the server's HTML
 * at a doohickey's own address, and only there: it preloads what a matched route's component
 * imports statically. It renders nothing itself, as the homepage's layout draws the cover and the
 * view (src/routes/_home.tsx).
 */
export function OpenDoohickeyCode() {
  return null
}
