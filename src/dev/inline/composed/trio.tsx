import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'

import { useGoogleFonts } from '../kit'
import { HEARTS_AFTER, Mark, markTones, trioStyles, words } from '../type/disciplines'
import { HeartsPhrase } from '../type/hearts'
import { LAND_AT, useCanHover } from '../type/shared'
import { useCalm } from '../work/live'

import '../type/type-a.css'

type Trio = {
  /** Discipline `index` of the list, led by its mark: design, engineering, product. */
  word: (index: number) => ReactNode
  /** “design engineer.”, the conclusion, with hearts for its dots. */
  joined: ReactNode
  /** Classes for the paragraph they sit in, which hold the marks' rose. */
  tones: string
}

/**
 * Design, engineering and product, each in a face of its trade and led by its mark, and
 * “design engineer.” with hearts in its dots (type-recursive-trio), as the words alone. The
 * concept's own component holds its whole sentence, so this is its `word` with the sentence taken
 * off it; the marks, the faces and the hearts are the concept's own.
 */
export function useTrio(): Trio {
  useGoogleFonts('Newsreader:ital,opsz,wght@1,6..72,200..800', 'Geist Mono:wght@100..900')
  const calm = useCalm()
  const canHover = useCanHover()
  const [arrived, setArrived] = useState(false)
  const [hot, setHot] = useState<number | null>(null)
  // With reduced motion it is simply there, finished.
  const landed = calm || arrived

  useEffect(() => {
    const timer = window.setTimeout(() => setArrived(true), LAND_AT)
    return () => window.clearTimeout(timer)
  }, [])

  return {
    word: (index) => (
      // The mark and its word never part at a line's end.
      <span
        className="whitespace-nowrap"
        onPointerEnter={(event) => {
          if (canHover && event.pointerType === 'mouse') setHot(index)
        }}
        onPointerLeave={() => setHot(null)}
      >
        <Mark of={index} landed={landed} hot={hot === index} calm={calm} />
        <span style={trioStyles[index]}>{words[index]}</span>
      </span>
    ),
    joined: <HeartsPhrase delay={HEARTS_AFTER} />,
    tones: markTones,
  }
}
