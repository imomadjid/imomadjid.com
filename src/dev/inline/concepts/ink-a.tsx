import { useReducedMotion } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

import { cssSpring, cssTransition } from '#/lib/flight-springs'
import { swiftui } from '#/lib/transition'

import {
  BaselineProbe,
  LAND_AT,
  PenPath,
  around,
  drawStroke,
  jitter,
  mulberry32,
  reducedMotion,
  squiggle,
  useBox,
  useCanHover,
  useOnScreen,
  writeEase,
} from '../ink/pen'
import type { Box } from '../ink/pen'
import { Lead, aboutCopy } from '../kit'
import type { InlineConcept } from '../kit'

// =============================================================================================
// Boiling squiggle under "messy"

const [messyBefore, messyAfter] = around(aboutCopy.intro, 'fast-paced, messy')
/** The line is redrawn this often at rest (ms), as a slow line boil, and this often when hovered. */
const SIMMER = 420
const BOIL = 110
/** How many drawings the boil cycles through. */
const DRAWINGS = 4
const leanSpring = cssSpring(swiftui.snappy)

function SquiggleMessy() {
  const messy = useRef<HTMLSpanElement>(null)
  const box = useBox(messy)
  const [frame, setFrame] = useState(0)
  const [entered, setEntered] = useState(false)
  const [hot, setHot] = useState(false)
  const [quick, setQuick] = useState(false)
  const canHover = useCanHover()
  const reduce = useReducedMotion()
  const onScreen = useOnScreen(messy)

  // The pen draws the first line; after that it boils.
  useEffect(() => {
    const timer = setTimeout(() => setEntered(true), LAND_AT + 320)
    return () => clearTimeout(timer)
  }, [])

  // A hand-drawn line boil: the same squiggle drawn again and again, never quite the same.
  // Slowly at rest, quickly while it is pointed at, and not at all off screen.
  useEffect(() => {
    if (reduce || !entered || !onScreen) return
    const timer = setInterval(() => setFrame((n) => (n + 1) % DRAWINGS), hot ? BOIL : SIMMER)
    return () => clearInterval(timer)
  }, [reduce, entered, onScreen, hot])

  const over = (set: (on: boolean) => void) => ({
    onPointerEnter: (event: ReactPointerEvent) => {
      if (canHover && event.pointerType === 'mouse') set(true)
    },
    onPointerLeave: () => set(false),
  })

  return (
    <Lead>
      {messyBefore}
      {/* Pointed at, "fast-paced" leans into its run and its speed lines streak faster. */}
      <span
        className="relative inline-block origin-bottom-left"
        style={{
          transform: quick && !reduce ? 'skewX(-12deg)' : 'skewX(0deg)',
          transition: cssTransition('transform', leanSpring),
        }}
        {...over(setQuick)}
      >
        fast-paced
        <SpeedLines running={onScreen} quick={quick} />
      </span>
      ,{' '}
      <span ref={messy} className="relative inline-block" {...over(setHot)}>
        messy
        <BaselineProbe />
        {box && (
          <svg
            aria-hidden="true"
            width={box.width}
            height={box.height}
            className="pointer-events-none absolute top-0 left-0 overflow-visible text-[color:var(--ink-violet)]"
          >
            <SquiggleMark box={box} frame={frame} entered={entered} hot={hot && !reduce} />
          </svg>
        )}
      </span>
      {messyAfter}
    </Lead>
  )
}

function SquiggleMark({
  box,
  frame,
  entered,
  hot,
}: {
  box: Box
  frame: number
  entered: boolean
  hot: boolean
}) {
  const d = squiggle(box.width, {
    seed: 101 + frame * 7,
    waves: 5,
    amplitude: hot ? 2.6 : 1.9,
    jitterY: hot ? 1.8 : 1,
    y: box.baseline + box.fontSize * 0.2,
  })
  return entered ? (
    <path
      d={d}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ) : (
    <PenPath d={d} delay={LAND_AT} duration={300} easing={writeEase} strokeWidth={1.7} />
  )
}

/** Three dashes in the gap before the "f", streaking through one after another. */
function SpeedLines({ running, quick }: { running: boolean; quick: boolean }) {
  const ref = useRef<SVGSVGElement>(null)
  const [streaking, setStreaking] = useState(false)
  // They are drawn once, right to left, then streak for good.
  useLayoutEffect(() => {
    const svg = ref.current
    if (!svg || reducedMotion()) return
    const animations = [...svg.querySelectorAll('path')].map((path, index) =>
      drawStroke(path, { delay: LAND_AT + 120 + index * 80, duration: 90, easing: 'ease-out' }),
    )
    const timer = setTimeout(() => setStreaking(true), LAND_AT + 1200)
    return () => {
      clearTimeout(timer)
      for (const animation of animations) animation.cancel()
    }
  }, [])
  const random = mulberry32(9)
  const dashes = [5, 8, 4]
  return (
    <svg
      ref={ref}
      aria-hidden="true"
      width={12}
      height={12}
      viewBox="-12 -6 12 12"
      className="pointer-events-none absolute top-[0.42em] right-[calc(100%+0.05em)] overflow-visible text-[color:var(--ink-blue)]"
    >
      {dashes.map((length, index) => {
        const y = (index - 1) * 3.4 + jitter(random) * 0.3
        const right = -1 - index * 0.6
        return (
          <path
            key={length}
            d={`M${right} ${y} L${right - length} ${y + 0.2}`}
            pathLength={1}
            strokeDasharray="1 1"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinecap="round"
            className={streaking ? 'ink-streak' : undefined}
            style={{
              animationDelay: `${index * 0.22}s`,
              animationDuration: quick ? '0.7s' : undefined,
              animationPlayState: running ? 'running' : 'paused',
            }}
          />
        )
      })}
    </svg>
  )
}

// =============================================================================================

export const concepts: InlineConcept[] = [
  {
    id: 'ink-squiggle-messy',
    name: 'Boiling squiggle under “messy”',
    lens: 'Hand-drawn',
    note: 'A violet pen squiggle under “messy” that never sits still: it is redrawn a couple of times a second, like the line boil in hand-drawn animation. Three blue speed lines streak off “fast-paced”. Hover “messy” and it boils over, faster and wilder; hover “fast-paced” and it leans into its run.',
    changed:
      'The marks are in colour and move at rest now (a slow boil and slow streaks, paused off screen), where they were grey and still. Hover no longer redraws them: it turns the boil up, and leans “fast-paced” forward.',
    Demo: SquiggleMessy,
  },
]
