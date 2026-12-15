import { useEffect, useState } from 'react'
import type { RefObject } from 'react'

import { useCalm } from './shared'

/**
 * Whether an element's own idle motion may run: it is on screen or near it, the tab is showing and
 * the visitor hasn't asked for reduced motion. Put `idleAttr(running)` on the element as
 * `data-liveb-idle`, and live-b.css pauses every animation under it while it is off.
 */
export function useIdle(ref: RefObject<Element | null>) {
  const calm = useCalm()
  const [seen, setSeen] = useState(false)
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    const node = ref.current
    if (!node) return
    const observer = new IntersectionObserver(
      (entries) => setSeen(!!entries.at(-1)?.isIntersecting),
      { rootMargin: '48px' },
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

export const idleAttr = (running: boolean) => (running ? 'on' : 'off')
