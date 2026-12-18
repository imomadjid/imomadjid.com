import { useSyncExternalStore } from 'react'
import type { RefObject } from 'react'

// Whether a treatment sits on the dark wall, as Tailwind's `dark:` variant decides it
// (src/theme.css): inside the Sunlit scene its tone follows the light's crossover
// (`data-scene-tone` on `main`, set by the renderer), so text turns as the light does; anywhere
// else, and before the renderer runs, it follows `.dark` on <html> (or on a wrapper, as the
// /dev fixtures set it). One pair of observers serves every subscriber.

const listeners = new Set<() => void>()
let observers: MutationObserver[] = []

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (observers.length === 0) {
    const notify = () => {
      for (const each of listeners) each()
    }
    const theme = new MutationObserver(notify)
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    // Only this attribute is watched, so the rest of the page's changes cost nothing.
    const scene = new MutationObserver(notify)
    scene.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-scene-tone'],
      subtree: true,
    })
    observers = [theme, scene]
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size > 0) return
    for (const observer of observers) observer.disconnect()
    observers = []
  }
}

/**
 * Calls `listener` whenever the theme or the Sunlit scene's tone may have turned, on the same pair
 * of observers: for a treatment that reads its colours from the page itself. Returns the unsubscribe.
 */
export const subscribeSceneTone = subscribe

/** Whether `element` (or, without one, the homepage's scene) is drawn dark. */
function isDark(element: Element | null) {
  const from = element ?? document.querySelector('[data-scene-tone]') ?? document.documentElement
  const tone = from.closest('[data-scene-tone]')?.getAttribute('data-scene-tone')
  if (tone) return tone === 'night'
  return from.closest('.dark') !== null
}

/**
 * Whether the wall under `ref` is dark, following the theme and the Sunlit crossover: for a
 * treatment that draws its colours in script (a canvas, a WebGL scene). Without `ref` it reads
 * the scene the paragraphs sit in. False on the server and while hydrating.
 */
export function useSceneDark(ref?: RefObject<Element | null>) {
  return useSyncExternalStore(
    subscribe,
    () => isDark(ref?.current ?? null),
    () => false,
  )
}
