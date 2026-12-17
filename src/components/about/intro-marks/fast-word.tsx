import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react'

import { useInFocus } from '#/components/about/shared/in-focus'
import { useCalm } from '#/components/about/shared/media'
import { useOnScreen } from '#/components/about/shared/on-screen'

import { FAST_WEIGHT, createHurry, fastWeight } from './fast-hurry'

// “fast-paced”, never still: the word leans into a run, a stride passing through its letters
// (`intro-marks-stride` in intro-marks.css) and streaks of the wall's colour racing back through
// them; the pointer's speed leans it further, and a press is a burst of speed. Under reduced
// motion it holds its lean with the streaks resting where they cut it.

const FAST = 'fast-paced'
const letters = FAST.split('')
// Each streak: how high it runs (em above the line's foot), how often it passes (s), when it
// first does, and where along the word it rests when nothing moves (%).
const streaks = [
  { bottom: 0.66, every: 1.9, wait: -0.4, still: 2 },
  { bottom: 0.83, every: 2.7, wait: -1.6, still: 70 },
  { bottom: 0.99, every: 2.3, wait: -0.9, still: 34 },
]

/** A letter's place between orange and red along the word. */
const letterColor = (index: number) =>
  `color-mix(in oklch, var(--fast-a), var(--fast-b) ${Math.round((index / (letters.length - 1)) * 100)}%)`

/** “fast-paced,” for the anchor `'fast-paced,'`: the comma stays on the word's line. */
export function FastWord() {
  const calm = useCalm()
  const word = useRef<HTMLButtonElement>(null)
  const live = useOnScreen(word) && !calm
  const inFocus = useInFocus(word)
  const [hurry] = useState(() => createHurry(letters.length))
  const pointer = useRef<{ x: number; at: number; idle: number } | null>(null)

  // A burst of speed as the word comes into focus.
  useEffect(() => {
    if (inFocus && !calm) hurry.dash()
  }, [calm, hurry, inFocus])
  useEffect(
    () => () => {
      window.clearTimeout(pointer.current?.idle)
      hurry.stop()
    },
    [hurry],
  )

  const onMove = (event: ReactPointerEvent) => {
    if (calm || event.pointerType !== 'mouse') return
    const now = performance.now()
    const previous = pointer.current
    if (previous) {
      const dt = Math.max(8, now - previous.at) / 1000
      hurry.lean(((event.clientX - previous.x) / dt) * 0.04)
      window.clearTimeout(previous.idle)
    }
    // The pointer stopping is braking: the letters fall back to their resting lean.
    const idle = window.setTimeout(() => hurry.release(), 90)
    pointer.current = { x: event.clientX, at: now, idle }
  }

  const style = {
    '--intro-marks-play': live ? 'running' : 'paused',
    fontVariationSettings: fastWeight(FAST_WEIGHT),
  }
  return (
    <span className="whitespace-nowrap">
      <button
        ref={word}
        type="button"
        className="relative isolate inline-grid cursor-default touch-pan-y rounded-sm text-left whitespace-nowrap outline-offset-4 [--fast-a:#ff6a00] [--fast-b:#f0124a] focus-visible:outline-2 focus-visible:outline-focus-ring dark:[--fast-a:#ff8a1f] dark:[--fast-b:#ff3d6e] [&>*]:[grid-area:1/1]"
        // SAFETY: a custom property, which an inline style takes as a string value.
        style={style as CSSProperties}
        onPointerEnter={(event) => {
          if (event.pointerType === 'mouse')
            pointer.current = { x: event.clientX, at: performance.now(), idle: 0 }
        }}
        onPointerMove={onMove}
        onPointerLeave={() => {
          window.clearTimeout(pointer.current?.idle)
          pointer.current = null
          if (!calm) hurry.release()
        }}
        onClick={() => {
          if (!calm) hurry.dash()
        }}
      >
        {/* The word's box at rest, which the line is laid out with: the same letters, each a box
            of its own, as the ones laid over it, whatever those do. */}
        <span aria-hidden="true" className="invisible">
          {letters.map((char, index) => (
            <span key={index} className="inline-block">
              {char}
            </span>
          ))}
        </span>
        <span aria-hidden="true" className="absolute top-0 left-0">
          {letters.map((char, index) => (
            <span
              key={index}
              className="intro-marks-stride inline-block"
              style={{
                animationDelay: `${(index * 0.11 - 2).toFixed(2)}s`,
                color: letterColor(index),
              }}
            >
              <span
                ref={(el) => {
                  hurry.letters[index] = el
                }}
                className="intro-marks-smear inline-block"
              >
                {char}
              </span>
            </span>
          ))}
        </span>
        <span aria-hidden="true" className="pointer-events-none absolute inset-0">
          {streaks.map((streak) => (
            <span
              key={streak.bottom}
              className="intro-marks-streak"
              // SAFETY: custom properties, which an inline style takes as string values.
              style={
                {
                  bottom: `${streak.bottom}em`,
                  '--intro-marks-every': `${streak.every}s`,
                  '--intro-marks-wait': `${streak.wait}s`,
                  '--intro-marks-still': `${streak.still}%`,
                } as CSSProperties
              }
            />
          ))}
        </span>
        <span className="sr-only">{FAST}</span>
      </button>
      ,
    </span>
  )
}
