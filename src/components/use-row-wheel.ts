import { useEffect, useEffectEvent, useRef } from 'react'
import type { RefObject } from 'react'

// A wheel gesture has ended once no event has come for this long, in ms. A trackpad's momentum
// follows the lift with no gap near it, so it counts as the same gesture.
const wheelSettle = 150

type Options = {
  /** Called on each wheel event over the row, before it's handled (to stop a glide). */
  onStart: () => void
  /** Called once a sideways gesture has stopped, with snapping still held off. */
  onSettle: (scroller: HTMLElement) => void
}

/**
 * Makes a wheel gesture over a horizontal row move only what it's for. A gesture is sideways or not
 * by its first event. Left to the browser, a trackpad's drift crosses over: a sideways swipe's
 * vertical drift scrolls the page too (Safari sends it on), and a vertical swipe with any sideways
 * drift sticks to the row in Chromium and leaves the page still; nothing in CSS stops one without
 * the other. So the row takes a sideways gesture's events, momentum included, and scrolls itself by
 * their horizontal part with snapping held off, until `onSettle` lands it; and a vertical gesture's
 * events that drift sideways scroll the page by their vertical part. A mouse wheel's (no drift) are
 * left to the browser, which smooths them.
 *
 * Returns a ref that is true while a sideways gesture moves the row from the main thread.
 */
export function useRowWheel(scrollerRef: RefObject<HTMLElement | null>, options: Options) {
  const wheelingRef = useRef(false)
  const start = useEffectEvent(() => options.onStart())
  const land = useEffectEvent((scroller: HTMLElement) => options.onSettle(scroller))
  useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return
    let axis: 'x' | 'y' | null = null
    let settle = 0
    const end = () => {
      const sideways = axis === 'x'
      axis = null
      wheelingRef.current = false
      if (sideways) land(scroller)
    }
    const onWheel = (event: WheelEvent) => {
      // A pinch on a trackpad arrives as a wheel with ctrlKey: the page's zoom, not a scroll.
      if (event.ctrlKey) return
      start()
      axis ??= Math.abs(event.deltaX) > Math.abs(event.deltaY) ? 'x' : 'y'
      window.clearTimeout(settle)
      settle = window.setTimeout(end, wheelSettle)
      const unit =
        event.deltaMode === WheelEvent.DOM_DELTA_LINE
          ? 16
          : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
            ? scroller.clientWidth
            : 1
      if (axis === 'x') {
        event.preventDefault()
        wheelingRef.current = true
        scroller.style.scrollSnapType = 'none'
        scroller.scrollLeft += event.deltaX * unit
      } else if (event.deltaX !== 0) {
        event.preventDefault()
        window.scrollBy({ top: event.deltaY * unit, behavior: 'instant' })
      }
    }
    scroller.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      scroller.removeEventListener('wheel', onWheel)
      window.clearTimeout(settle)
      wheelingRef.current = false
    }
  }, [scrollerRef])
  return wheelingRef
}
