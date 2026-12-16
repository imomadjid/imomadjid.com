import { useSyncExternalStore } from 'react'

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
