import { useInView, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useSyncExternalStore } from 'react'
import type { RefObject } from 'react'

// Motion an object plays by itself: only while it is on screen in a visible tab, and never under
// reduced motion, where each object shows a still state instead.

const subscribeShown = (change: () => void) => {
  document.addEventListener('visibilitychange', change)
  return () => document.removeEventListener('visibilitychange', change)
}

/** Whether `ref` may move by itself now: on screen, its tab showing, and motion allowed. */
export function useLive(ref: RefObject<Element | null>) {
  const reduce = useReducedMotion()
  const inView = useInView(ref)
  const shown = useSyncExternalStore(
    subscribeShown,
    () => !document.hidden,
    () => true,
  )
  return inView && shown && !reduce
}

/** Calls `beat` every `every` ms while `live`, the first time after `first` ms. */
export function useBeat(live: boolean, every: number, beat: () => void, first = every) {
  const latest = useRef(beat)
  useEffect(() => {
    latest.current = beat
  })
  useEffect(() => {
    if (!live) return
    let timer = setTimeout(function tick() {
      latest.current()
      timer = setTimeout(tick, every)
    }, first)
    return () => clearTimeout(timer)
  }, [live, every, first])
}
