import { useEffect, useState } from 'react'
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react'

import { useGoogleFonts } from '../kit'
import { faces } from '../type/disciplines'
import { LAND_AT, useCanHover } from '../type/shared'
import { useCalm } from '../work/live'

type Trio = {
  /** Discipline `index` of the list: design, engineering, product. */
  word: (index: number) => ReactNode
  /** “design engineer”, the conclusion. */
  joined: ReactNode
}

/**
 * Design, engineering and product set apart, and “design engineer” as what they add up to
 * (type-recursive-trio, its default variation, serif + mono), as the words alone. The concept's
 * own component holds its whole sentence and its chips, so this runs the same variation and
 * hands back its parts. The paragraph they go in wears `type-disc`, which holds the accent.
 */
export function useTrio(): Trio {
  useGoogleFonts('Newsreader:ital,opsz,wght@1,6..72,200..800', 'Geist Mono:wght@100..900')
  const calm = useCalm()
  const canHover = useCanHover()
  const [arrived, setArrived] = useState(false)
  const [hot, setHot] = useState<number | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => setArrived(true), LAND_AT)
    return () => window.clearTimeout(timer)
  }, [])

  return faces({
    // With reduced motion it is simply there, finished.
    landed: calm || arrived,
    hot,
    calm,
    hover: (index) => ({
      onPointerEnter: (event: ReactPointerEvent) => {
        if (canHover && event.pointerType === 'mouse') setHot(index)
      },
      onPointerLeave: () => setHot(null),
    }),
  })
}
