import { useEffect, useRef, useState } from 'react'

import { Lead, aboutCopy, useGoogleFonts } from '../kit'
import { useCalm, useLive } from '../work/live'
import { ALLO_EX, LAND_AT, axes, useCanHover } from './shared'

import './type-a.css'

// Three personalities, one family: Recursive's axes turn each discipline into what it means, a
// brushy casual, a strict mono and a semi-casual, each in a colour of its own. At rest each one
// sways slowly along its own axis. Recursive's letters keep their width whatever the weight, slant
// or casualness, so none of it moves the line; only its MONO axis changes widths, so the mono word
// is monospaced from the start and stays so when it goes plain.

type Personality = 'casual' | 'mono' | 'semi'
type Axes = { wght: number; slnt: number; CASL: number; CRSV: number; MONO: number }
const linear: Axes = { wght: 420, slnt: 0, CASL: 0, CRSV: 0.5, MONO: 0 }
const personalities = {
  casual: {
    plain: linear,
    rest: { wght: 520, slnt: -8, CASL: 1, CRSV: 1, MONO: 0 },
    sway: { wght: 520, slnt: -14, CASL: 1, CRSV: 1, MONO: 0 },
    extreme: { wght: 640, slnt: -15, CASL: 1, CRSV: 1, MONO: 0 },
    tracking: '0em',
    tint: 'var(--trio-casual)',
  },
  mono: {
    plain: { ...linear, CRSV: 0, MONO: 1 },
    rest: { wght: 480, slnt: 0, CASL: 0, CRSV: 0, MONO: 1 },
    sway: { wght: 640, slnt: 0, CASL: 0, CRSV: 0, MONO: 1 },
    extreme: { wght: 800, slnt: 0, CASL: 0, CRSV: 0, MONO: 1 },
    tracking: '-0.01em',
    tint: 'var(--trio-mono)',
  },
  semi: {
    plain: linear,
    rest: { wght: 640, slnt: 0, CASL: 0.55, CRSV: 0.5, MONO: 0 },
    sway: { wght: 640, slnt: 0, CASL: 1, CRSV: 0.5, MONO: 0 },
    extreme: { wght: 800, slnt: 0, CASL: 1, CRSV: 0.5, MONO: 0 },
    tracking: '0em',
    tint: 'var(--trio-semi)',
  },
} satisfies Record<
  Personality,
  { plain: Axes; rest: Axes; sway: Axes; extreme: Axes; tracking: string; tint: string }
>
const order: Personality[] = ['casual', 'mono', 'semi']
const words = ['design', 'engineering', 'product'] as const
/** How long one sway takes, there or back, and how long a hover takes. */
const SWAY_MS = 3200
const QUICK_MS = 600
const [before, after] = (() => {
  const phrase = 'design, engineering, and product'
  const at = aboutCopy.intro.indexOf(phrase)
  return [aboutCopy.intro.slice(0, at), aboutCopy.intro.slice(at + phrase.length)]
})()

export function RecursiveTrio() {
  useGoogleFonts('Recursive:slnt,wght,CASL,CRSV,MONO@-15..0,300..1000,0..1,0..1,0..1')
  const reduced = useCalm()
  const canHover = useCanHover()
  const host = useRef<HTMLSpanElement>(null)
  const live = useLive(host)
  const [morphed, setMorphed] = useState(0)
  const [hovered, setHovered] = useState<number | null>(null)
  const [swayed, setSwayed] = useState(false)
  // A hover moves quickly; the sway takes its time. Quick holds a moment past the
  // change, so the way back from a hover is quick too.
  const [quick, setQuick] = useState(true)
  const slow = useRef<ReturnType<typeof setTimeout>>(undefined)
  const hurry = () => {
    clearTimeout(slow.current)
    setQuick(true)
    slow.current = setTimeout(() => setQuick(false), QUICK_MS + 100)
  }

  useEffect(() => {
    if (reduced) return
    const timers = words.map((_, index) =>
      window.setTimeout(() => setMorphed(index + 1), LAND_AT + index * 120),
    )
    timers.push(window.setTimeout(() => setQuick(false), LAND_AT + 1100))
    return () => {
      for (const timer of timers) window.clearTimeout(timer)
      clearTimeout(slow.current)
    }
  }, [reduced])
  // The sway: each word leans to the far end of its axis and back, only while on screen.
  const swaying = live && morphed === words.length
  useEffect(() => {
    if (!swaying) return
    const timer = window.setInterval(() => setSwayed((value) => !value), SWAY_MS)
    return () => window.clearInterval(timer)
  }, [swaying])

  const wordStyle = (index: number) => {
    const personality = personalities[order[index] ?? 'casual']
    const on = reduced || index < morphed
    // A hover pushes its own word to the far end of its axes; the others keep on as they were.
    const state =
      hovered === index
        ? personality.extreme
        : on
          ? swayed
            ? personality.sway
            : personality.rest
          : personality.plain
    const tinted = on || hovered === index
    return {
      fontVariationSettings: axes(state),
      color: tinted ? personality.tint : 'var(--trio-base)',
      transitionProperty: 'font-variation-settings, color',
      transitionDuration: reduced ? '0s' : quick ? `${QUICK_MS}ms` : `${SWAY_MS}ms, ${QUICK_MS}ms`,
      transitionTimingFunction: quick ? 'cubic-bezier(0.16, 1, 0.3, 1)' : 'ease-in-out',
    }
  }

  // Recursive's widths hold to within half a pixel across its axes, which still nudges the words
  // after it. So a hidden copy at rest holds the word's place, with a line height that leaves the
  // line's own alone, and the live copy lies over it.
  const word = (index: number) => {
    const personality = personalities[order[index] ?? 'casual']
    return (
      <span
        className="relative inline-block leading-none whitespace-nowrap"
        style={{
          fontFamily: "'Recursive', sans-serif",
          fontSizeAdjust: `ex-height ${ALLO_EX}`,
          letterSpacing: personality.tracking,
        }}
        onPointerEnter={(event) => {
          if (!canHover || event.pointerType !== 'mouse') return
          hurry()
          setHovered(index)
        }}
        onPointerLeave={() => {
          if (hovered === null) return
          hurry()
          setHovered(null)
        }}
      >
        <span
          aria-hidden="true"
          className="invisible"
          style={{ fontVariationSettings: axes(personality.rest) }}
        >
          {words[index]}
        </span>
        <span className="absolute top-0 left-0" style={wordStyle(index)}>
          {words[index]}
        </span>
      </span>
    )
  }
  return (
    <Lead className="type-trio">
      <span ref={host}>
        {before}
        {word(0)}, {word(1)}, and {word(2)}
        {after}
      </span>
    </Lead>
  )
}
