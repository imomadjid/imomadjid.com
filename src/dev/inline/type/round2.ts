import { useEffect, useRef, useSyncExternalStore } from 'react'

const reducedQuery = '(prefers-reduced-motion: reduce)'
const subscribeReduced = (listener: () => void) => {
  const query = window.matchMedia(reducedQuery)
  query.addEventListener('change', listener)
  return () => query.removeEventListener('change', listener)
}
/**
 * Whether the visitor asked for less motion. The server and the first client render both say no,
 * so a demo can derive its still state from it without the markup disagreeing on hydration.
 */
export const useReduced = () =>
  useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia(reducedQuery).matches,
    () => false,
  )

/** Marks an element `data-away` while it is off screen, so its CSS animation can pause. */
export function useAway<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const seen = new IntersectionObserver((entries) => {
      if (entries.at(-1)?.isIntersecting) delete el.dataset.away
      else el.dataset.away = ''
    })
    seen.observe(el)
    return () => seen.disconnect()
  }, [])
  return ref
}
