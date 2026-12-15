import { useInView, useReducedMotion } from 'motion/react'
import { useSyncExternalStore } from 'react'
import type { CSSProperties, RefObject } from 'react'

// Motion the second type batch's concepts play by themselves: only while they are on screen in a
// visible tab, and never under reduced motion, where each shows a still state instead.

const subscribeShown = (change: () => void) => {
  document.addEventListener('visibilitychange', change)
  return () => document.removeEventListener('visibilitychange', change)
}

/** Whether `ref` may move by itself now: on screen, its tab showing, and motion allowed. */
export function useLive(ref: RefObject<Element | null>) {
  const reduced = useReducedMotion()
  const inView = useInView(ref, { margin: '48px' })
  const shown = useSyncExternalStore(
    subscribeShown,
    () => !document.hidden,
    () => true,
  )
  return inView && shown && !reduced
}

/**
 * The switch `type-b.css`'s ambient animations read: they run under an element that carries
 * `playing(true)` and hold their frame anywhere else.
 */
export const playing = (live: boolean): CSSProperties =>
  // SAFETY: a custom property, which an inline style takes as a string value.
  ({ '--type-b-play': live ? 'running' : 'paused' }) as CSSProperties
