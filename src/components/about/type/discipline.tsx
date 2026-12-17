import { useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'

import { useInFocus } from '#/components/about/shared/in-focus'
import { useCalm, useCanHover } from '#/components/about/shared/media'
import { cssSpring, cssTransition } from '#/lib/flight-springs'
import { swiftui } from '#/lib/transition'

import { alloEx } from './faces'

// Design, engineering and product, each set in a face of its trade (design in Newsreader's
// slanted cut, engineering in Geist Mono, product in Allo at its heaviest) and led by a small
// mark drawn in the hearts' rose, so the sentence spends one accent, from its first mark to the
// last heart of “design engineer.” (./design-engineer.tsx). Nothing moves by itself; what the
// entrance or a hover changes is a scale, never a width.

const disciplines = ['design', 'engineering', 'product'] as const
type Name = (typeof disciplines)[number]

// Each face's lowercase matched to Allo's, and a line height of 1: another face's ascent and
// descent would otherwise push its line taller than the lines around it. Geist Mono runs a touch
// tighter, since a mono is wide beside a proportional face.
const faces = {
  design: {
    fontFamily: "'About Newsreader', Georgia, serif",
    fontStyle: 'italic',
    fontWeight: 470,
    fontSizeAdjust: alloEx,
    lineHeight: 1,
  },
  engineering: {
    fontFamily: "'About Geist Mono', ui-monospace, monospace",
    fontWeight: 470,
    fontSizeAdjust: alloEx,
    letterSpacing: '-0.02em',
    lineHeight: 1,
  },
  product: { fontWeight: 640 },
} satisfies Record<Name, CSSProperties>

const marks = {
  // A curve from one anchor point to another, as a pen tool leaves it.
  design: (
    <>
      <path d="M3.5 12.5c0-5 4-9 9-9" />
      <rect x="1.75" y="10.75" width="3.5" height="3.5" rx=".6" fill="var(--surface-1)" />
      <rect x="10.75" y="1.75" width="3.5" height="3.5" rx=".6" fill="var(--surface-1)" />
    </>
  ),
  // Code brackets with a slash between them.
  engineering: (
    <>
      <path d="M5 4.5 1.75 8 5 11.5" />
      <path d="M11 4.5 14.25 8 11 11.5" />
      <path d="M9.25 3 6.75 13" />
    </>
  ),
  // A box, packed and ready to ship.
  product: (
    <>
      <path d="M8 1.75 13.5 4.9v6.2L8 14.25 2.5 11.1V4.9z" />
      <path d="M2.5 4.9 8 8l5.5-3.1" />
      <path d="M8 8v6.25" />
    </>
  ),
} satisfies Record<Name, ReactNode>

const pop = cssTransition('scale', cssSpring(swiftui.bouncy))
/** How far apart the three marks pop on, as their words come into focus together. */
const markStagger = 80

/**
 * One of the intro's three disciplines, led by its mark, which pops onto the line in its own
 * reserved place once the word has come into focus; a hover on the word lifts it. The mark and
 * its word never part at a line's end.
 */
export function Discipline({ name }: { name: Name }) {
  const at = disciplines.indexOf(name)
  const word = useRef<HTMLSpanElement>(null)
  const calm = useCalm()
  const canHover = useCanHover()
  const inFocus = useInFocus(word, at * markStagger)
  const [hot, setHot] = useState(false)
  // With reduced motion it is simply there, finished.
  const landed = calm || inFocus

  return (
    <span
      ref={word}
      className="whitespace-nowrap"
      onPointerEnter={(event) => {
        if (canHover && event.pointerType === 'mouse') setHot(true)
      }}
      onPointerLeave={() => setHot(false)}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="mr-[0.24em] inline-block size-[0.86em] overflow-visible align-[-0.1em] text-[oklch(0.62_0.22_14)] dark:text-[oklch(0.72_0.2_13)]"
        style={{
          scale: !landed ? 0 : hot ? 1.18 : 1,
          transition: calm ? undefined : pop,
        }}
      >
        {marks[name]}
      </svg>
      <span style={faces[name]}>{name}</span>
    </span>
  )
}
