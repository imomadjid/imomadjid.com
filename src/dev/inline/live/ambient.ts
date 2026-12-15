import { useEffect, useState } from 'react'
import type { RefObject } from 'react'

import { useCalm } from './shared'

/**
 * Whether an element's own idle motion should run: it is on screen (or near it), the tab is
 * showing and the visitor hasn't asked for reduced motion. Put the result on the element as
 * `data-ambient` (`ambientAttr`) and live-a.css pauses its CSS animations while it is off.
 */
export function useAmbient(ref: RefObject<Element | null>) {
  const calm = useCalm()
  const [seen, setSeen] = useState(false)
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    const node = ref.current
    if (!node) return
    const observer = new IntersectionObserver(
      (entries) => setSeen(!!entries.at(-1)?.isIntersecting),
      { rootMargin: '64px' },
    )
    observer.observe(node)
    const visibility = () => setHidden(document.hidden)
    visibility()
    document.addEventListener('visibilitychange', visibility)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [ref])
  return seen && !hidden && !calm
}

/** `data-ambient` for an element whose CSS animations pause while `running` is false. */
export const ambientAttr = (running: boolean) => (running ? 'on' : 'off')
