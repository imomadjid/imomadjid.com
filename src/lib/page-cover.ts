// Whether an open doohickey covers the homepage: from the moment its view has landed open, its
// solid backdrop over the whole page, until a close starts to fly it home. Work that only shows on
// the page stops meanwhile and picks up again as the close begins, the page showing through from
// its first frame: the Sunlit light's frames (ambient-light.ts subscribes), and the column's CSS
// and Web animations that loop for ever (the About section's marks, sky, bob and doc), which kept
// restyling and repainting under the view. Only endless loops hold: an entrance still running under
// a doohickey opened on load plays on, or the page would wait blank for it as the view closes. They
// hold through the Web Animations API rather than a stylesheet rule on the column, which would
// restyle all of its 2,000 elements (flight.ts's inertPage), and a CSS loop that starts while
// covered (a direct visit covers the page before the About section has started its own) is held
// as it starts. The About section's JS loops and timers follow it through `useOnScreen` and
// `useFrames` (src/components/about/shared/on-screen.ts). flight.ts sets it.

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
let column: Element | null = null

const endless = (animation: Animation) =>
  animation.playState === 'running' && animation.effect?.getComputedTiming().iterations === Infinity

function hold(animations: Animation[]) {
  for (const animation of animations.filter(endless)) {
    animation.pause()
    held.push(animation)
  }
}

const onStart = (event: Event) => {
  if (event.target instanceof Element) hold(event.target.getAnimations())
}

function holdLoops(on: boolean) {
  if (!on) {
    column?.removeEventListener('animationstart', onStart, true)
    column = null
    for (const animation of held) if (animation.playState === 'paused') animation.play()
    held = []
    return
  }
  column = document.querySelector('[data-sunlit-anchor]')
  if (!column) return
  hold(column.getAnimations({ subtree: true }))
  column.addEventListener('animationstart', onStart, true)
}

/** Calls `listener` whenever the page is covered or uncovered; returns the unsubscribe. */
export function onPageCover(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
