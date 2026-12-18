// Whether an open doohickey covers the homepage: from the moment its view has landed open, its
// solid backdrop over the whole page, until a close starts to fly it home. Work that only shows on
// the page stops meanwhile and picks up again as the close begins, the page showing through from
// its first frame: the Sunlit light's frames (ambient-light.ts subscribes), and the column's CSS
// and Web animations that loop for ever (the About section's marks, sky, bob and doc), which kept
// restyling and repainting under the view. Only endless loops hold: an entrance still running under
// a doohickey opened on load plays on, or the page would wait blank for it as the view closes. They
// hold through the Web Animations API rather than a stylesheet rule on the column, which would
// restyle all of its 2,000 elements (flight.ts's inertPage). flight.ts sets it.

let covered = false
const listeners = new Set<() => void>()

/** Whether an open doohickey covers the homepage now. */
export function pageCovered() {
  return covered
}

/** Called by the flight as its view lands open (true) and as a close or a reset begins (false). */
export function coverPage(next: boolean) {
  if (next === covered) return
  covered = next
  holdLoops(next)
  for (const listener of listeners) listener()
}

let held: Animation[] = []

function holdLoops(hold: boolean) {
  if (!hold) {
    for (const animation of held) if (animation.playState === 'paused') animation.play()
    held = []
    return
  }
  const column = document.querySelector('[data-sunlit-anchor]')
  if (!column) return
  held = column
    .getAnimations({ subtree: true })
    .filter(
      (animation) =>
        animation.playState === 'running' &&
        animation.effect?.getComputedTiming().iterations === Infinity,
    )
  for (const animation of held) animation.pause()
}

/** Calls `listener` whenever the page is covered or uncovered; returns the unsubscribe. */
export function onPageCover(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
