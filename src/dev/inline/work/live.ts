import { useEffect, useState } from 'react'
import type { RefObject } from 'react'

import { useMediaQuery } from '#/lib/media-query'

/**
 * Reduced motion as a plain boolean. The server's HTML is drawn with motion on, so a hydrating
 * render answers false and the true answer follows at once; an answer that differed on the first
 * client render would leave the server's attributes in place.
 */
export const useCalm = () => useMediaQuery('(prefers-reduced-motion: reduce)')

/**
 * Whether `ref`'s element may move by itself now: on screen, in a showing tab, and with motion
 * allowed. Ambient motion runs only while this is true; otherwise a concept holds a still state.
 */
export function useLive(ref: RefObject<Element | null>) {
  const reduced = useCalm()
  const [inView, setInView] = useState(false)
  const [shown, setShown] = useState(true)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new IntersectionObserver(
      (entries) => setInView(!!entries.at(-1)?.isIntersecting),
      {
        rootMargin: '32px',
      },
    )
    observer.observe(el)
    const onVisibility = () => setShown(!document.hidden)
    onVisibility()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [ref])
  return inView && shown && !reduced
}
