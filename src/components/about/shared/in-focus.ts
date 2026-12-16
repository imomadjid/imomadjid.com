import { useEffect, useState } from 'react'
import type { RefObject } from 'react'

import { timerSlot } from './timer'

// The homepage enters calmly (src/styles.css): each About word is an `animate-enter-word` span
// that comes into focus out of a soft blur, in reading order, and other pieces are `animate-enter`
// blocks. A treatment's own entrance (a pen sketch, stickers landing) waits until its word has
// come into focus, so it never plays behind the blur.

const entrances = new Set(['enter-focus', 'enter-fade'])

/** The entrance animation running on `element`'s word or block, if it hasn't finished. */
function entranceOf(element: Element) {
  const word = element.closest('.animate-enter-word, .animate-enter')
  return word
    ?.getAnimations()
    .find(
      (animation) => animation instanceof CSSAnimation && entrances.has(animation.animationName),
    )
}

/**
 * True once the word (or `animate-enter` block) holding `ref`'s element has come into focus in
 * the page's entrance, and `delay` ms more have passed. It reads the word's own CSS animation, so
 * it holds whenever the element mounts: on a direct load it waits out the word's slot; after the
 * entrance, or outside one (a /dev fixture), it is true at once. False on the server and while
 * hydrating, so the server renders the state before the treatment's entrance.
 */
export function useInFocus(ref: RefObject<Element | null>, delay = 0) {
  const [inFocus, setInFocus] = useState(false)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    let live = true
    const timer = timerSlot()
    const land = () => {
      if (!live) return
      if (delay > 0) timer.start(() => setInFocus(true), delay)
      else setInFocus(true)
    }
    const entrance = entranceOf(element)
    // `finished` rejects if the word unmounts mid-entrance; `live` drops that.
    if (entrance) void entrance.finished.then(land, land)
    else land()
    return () => {
      live = false
      timer.stop()
    }
  }, [ref, delay])
  return inFocus
}
