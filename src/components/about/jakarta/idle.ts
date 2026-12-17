import { useEffect, useState } from 'react'
import type { RefObject } from 'react'

/**
 * True from the first idle moment after `ready` turns true, so a treatment's heavier parts (a
 * renderer, its textures) load once the page's entrance has settled, not during it. Safari has
 * no `requestIdleCallback`: there it waits a moment instead.
 */
export function useIdleAfter(ready: boolean) {
  const [idle, setIdle] = useState(false)
  useEffect(() => {
    if (!ready || idle) return
    const done = () => setIdle(true)
    if ('requestIdleCallback' in window) {
      const handle = requestIdleCallback(done, { timeout: 2000 })
      return () => cancelIdleCallback(handle)
    }
    const timer = setTimeout(done, 200)
    return () => clearTimeout(timer)
  }, [ready, idle])
  return idle
}

/**
 * Whether `ref`'s element is within `margin` of the viewport, whatever the tab is doing: for
 * what is costly to make and keeps no time, such as a WebGL context, which a hidden tab needn't
 * give back. False on the server and until the first observation.
 */
export function useNear(ref: RefObject<Element | null>, margin: string) {
  const [near, setNear] = useState(false)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new IntersectionObserver(
      (entries) => setNear(!!entries.at(-1)?.isIntersecting),
      { rootMargin: margin },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref, margin])
  return near
}
