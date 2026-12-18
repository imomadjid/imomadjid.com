import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import type { RefObject } from 'react'

import { onPageCover, pageCovered } from '#/lib/page-cover'

// Ambient motion runs only where someone can see it: on screen, in a showing tab, with no
// doohickey open over the page (`src/lib/page-cover.ts`). Treatments that move by themselves gate
// on `useOnScreen` (CSS animations, timers) or drive their frames with `useFrames`, which stops
// its loop off screen, in a hidden tab and under a doohickey without being asked.
// Neither checks reduced motion: hold the still state with `useCalm` as well.

const visibleTab = () => document.visibilityState === 'visible'

/**
 * Whether `ref`'s element is within `margin` of the viewport in a showing tab, uncovered. False
 * on the server and until the first observation.
 */
export function useOnScreen(ref: RefObject<Element | null>, margin = '48px') {
  const [inView, setInView] = useState(false)
  const [tabShown, setTabShown] = useState(true)
  const covered = useSyncExternalStore(onPageCover, pageCovered, () => false)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new IntersectionObserver(
      (entries) => setInView(!!entries.at(-1)?.isIntersecting),
      { rootMargin: margin },
    )
    observer.observe(element)
    const onVisibility = () => setTabShown(visibleTab())
    onVisibility()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [ref, margin])
  return inView && tabShown && !covered
}

/**
 * Calls `frame` every animation frame while `ref`'s element is near the viewport in a showing
 * tab, uncovered, and `enabled` holds, with the seconds since the last frame (at most 1/30, so a stall
 * doesn't jump) and the seconds it has run in all. `frame` returns false once nothing moves,
 * which puts the loop to sleep until the returned `wake` is called (from a pointer handler, say).
 */
export function useFrames(
  ref: RefObject<Element | null>,
  frame: (dt: number, seconds: number) => boolean | void,
  enabled = true,
) {
  const latest = useRef(frame)
  useLayoutEffect(() => {
    latest.current = frame
  })
  const wakeLoop = useRef(() => {})

  useEffect(() => {
    const element = ref.current
    if (!element || !enabled) return
    let raf = 0
    let near = false
    let asleep = false
    let last = 0
    let seconds = 0
    const tick = (now: number) => {
      raf = 0
      const dt = Math.min(1 / 30, Math.max(0, (now - last) / 1000))
      last = now
      seconds += dt
      if (latest.current(dt, seconds) === false) asleep = true
      else raf = requestAnimationFrame(tick)
    }
    const sync = () => {
      const run = near && visibleTab() && !pageCovered() && !asleep
      if (run && !raf) {
        last = performance.now()
        raf = requestAnimationFrame(tick)
      } else if (!run && raf) {
        cancelAnimationFrame(raf)
        raf = 0
      }
    }
    const observer = new IntersectionObserver(
      (entries) => {
        near = !!entries.at(-1)?.isIntersecting
        sync()
      },
      { rootMargin: '64px' },
    )
    observer.observe(element)
    document.addEventListener('visibilitychange', sync)
    const uncover = onPageCover(sync)
    wakeLoop.current = () => {
      asleep = false
      sync()
    }
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', sync)
      uncover()
      cancelAnimationFrame(raf)
      wakeLoop.current = () => {}
    }
  }, [ref, enabled])

  return useCallback(() => wakeLoop.current(), [])
}
