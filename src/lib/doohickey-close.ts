// How the homepage's contents (src/components/table-of-contents.tsx) close the open doohickey
// from their back row. Only the view (src/components/doohickey-view.tsx) knows how: Back where
// the page pushed the doohickey's address, else a replace to /. It registers itself here while
// it is mounted.

let closer: (() => void) | null = null

/** Registers the view's close; returns the unregister. */
export function setDoohickeyCloser(close: () => void) {
  closer = close
  return () => {
    if (closer === close) closer = null
  }
}

/** Closes the open doohickey, as its back button would. */
export function closeDoohickey() {
  closer?.()
}
