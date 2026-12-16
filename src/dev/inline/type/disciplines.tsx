import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'

import { cssSpring } from '#/lib/flight-springs'
import { swiftui } from '#/lib/transition'
import type { TransitionConfig } from '#/lib/transition'
import { tw } from '#/lib/tw'

import { Lead, aboutCopy, useGoogleFonts } from '../kit'
import { useCalm } from '../work/live'
import { HeartsPhrase } from './hearts'
import { ALLO_EX, LAND_AT, useCanHover } from './shared'

import './type-a.css'

// Design, engineering and product set apart, and “design engineer” landing as what they add up
// to. Each discipline is set in a face of its trade (design in a serif italic, engineering in a
// mono, product in the site's own face, bold), led by a small drawn mark, and the conclusion is
// type-geist-hearts' own phrase, hearts in its dots. Nothing moves by itself; what an entrance or
// a hover changes is a scale, never a width.

export const words = ['design', 'engineering', 'product'] as const
const list = 'design, engineering, and product'
const conclusion = 'design engineer'
const listAt = aboutCopy.intro.indexOf(list)
const conclusionAt = aboutCopy.intro.lastIndexOf(conclusion)
const before = aboutCopy.intro.slice(0, listAt)
const between = aboutCopy.intro.slice(listAt + list.length, conclusionAt)

/** A spring from DESIGN.md as a CSS transition of `property`. */
const sprung = (config: TransitionConfig, property: string) => {
  const { duration, easing } = cssSpring(config)
  return `${property} ${duration}s ${easing}`
}
const pop = sprung(swiftui.bouncy, 'scale')
const fit = `ex-height ${ALLO_EX}`
// Newsreader's italic at a weight that holds its own beside Allo, and Geist Mono a touch tighter,
// since a mono is wide beside a proportional face. Both have their lowercase matched to Allo's,
// and a line height of 1: another face's ascent and descent would otherwise push its line taller
// than the lines around it.
const serifItalic: CSSProperties = {
  fontFamily: "'Newsreader', Georgia, serif",
  fontStyle: 'italic',
  fontWeight: 470,
  fontSizeAdjust: fit,
  lineHeight: 1,
}
const geistMono: CSSProperties = {
  fontFamily: "'Geist Mono', ui-monospace, monospace",
  fontWeight: 470,
  fontSizeAdjust: fit,
  letterSpacing: '-0.02em',
  lineHeight: 1,
}

// ---------------------------------------------------------------------------------------------
// The three, each in its face and led by a small mark of its trade: a curve between two anchor
// points, a pair of code brackets, a box ready to ship. The marks are drawn in the hearts' rose,
// so the sentence spends one accent, from its first mark to its last heart.

export const markTones = tw(
  '[--trio-mark:oklch(0.62_0.22_14)] dark:[--trio-mark:oklch(0.72_0.2_13)]',
)
const markPaths = [
  // A curve from one anchor point to another, as a pen tool leaves it.
  <>
    <path d="M3.5 12.5c0-5 4-9 9-9" />
    <rect x="1.75" y="10.75" width="3.5" height="3.5" rx=".6" fill="var(--surface-1)" />
    <rect x="10.75" y="1.75" width="3.5" height="3.5" rx=".6" fill="var(--surface-1)" />
  </>,
  // Code brackets with a slash between them.
  <>
    <path d="M5 4.5 1.75 8 5 11.5" />
    <path d="M11 4.5 14.25 8 11 11.5" />
    <path d="M9.25 3 6.75 13" />
  </>,
  // A box, packed and ready to ship.
  <>
    <path d="M8 1.75 13.5 4.9v6.2L8 14.25 2.5 11.1V4.9z" />
    <path d="M2.5 4.9 8 8l5.5-3.1" />
    <path d="M8 8v6.25" />
  </>,
]

/** Its mark pops onto the line in its own reserved place; a hover on its word lifts it. */
export function Mark({
  of,
  landed,
  hot,
  calm,
}: {
  of: number
  landed: boolean
  hot: boolean
  calm: boolean
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="mr-[0.24em] inline-block size-[0.86em] align-[-0.1em]"
      style={{
        color: 'var(--trio-mark)',
        overflow: 'visible',
        scale: !landed ? 0 : hot ? 1.18 : 1,
        transition: calm ? undefined : `${pop} ${landed && !hot ? of * 80 : 0}ms`,
      }}
    >
      {markPaths[of]}
    </svg>
  )
}

export const trioStyles: CSSProperties[] = [serifItalic, geistMono, { fontWeight: 640 }]
/** When the hearts pop, after the three marks have. */
export const HEARTS_AFTER = 3 * 80 + 120

export function Disciplines() {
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

  const word = (index: number) => (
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
  )

  return (
    <Lead className={markTones}>
      {before}
      {word(0)}, {word(1)}, and {word(2)}
      {between}
      <HeartsPhrase delay={HEARTS_AFTER} />
    </Lead>
  )
}
