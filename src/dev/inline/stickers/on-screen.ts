import { useEffect, useState } from 'react'
import type { RefObject } from 'react'

/**
 * Whether `ref`'s element is in the viewport of a visible tab, for ambient motion that should
 * rest while no one can see it. False until the first observation.
 */
export function useOnScreen(ref: RefObject<Element | null>) {
  const [inView, setInView] = useState(false)
  const [tabShown, setTabShown] = useState(true)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new IntersectionObserver(
      (entries) => setInView(!!entries.at(-1)?.isIntersecting),
      {
        rootMargin: '48px',
      },
    )
    observer.observe(element)
    const onVisibility = () => setTabShown(document.visibilityState === 'visible')
    onVisibility()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [ref])
  return inView && tabShown
}
