import { useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

import { cn } from '#/lib/utils'

import { FAST, createHurry, fastTones, streaks } from '../concepts/type-b'
import { playing, useLive } from '../type/b-ambient'
import { LAND_AT, axes, cssVars, lettersOf } from '../type/shared'

import '../type/type-b.css'

/**
 * “fast-paced”, always running (type-fast-paced), as the word alone: the concept's own component
 * holds its whole paragraph, so this is its button, unchanged, for a paragraph that holds more.
 */
export function FastWord() {
  const reduced = useReducedMotion()
  const word = useRef<HTMLButtonElement>(null)
  const live = useLive(word)
  const chars = lettersOf(FAST)
  const [hurry] = useState(() => createHurry(chars.length))
  const pointer = useRef<{ x: number; at: number; idle: number } | null>(null)

  useEffect(() => {
    if (reduced) return
    const timer = window.setTimeout(() => hurry.dash(), LAND_AT)
    return () => {
      window.clearTimeout(timer)
      hurry.stop()
    }
  }, [hurry, reduced])

  const onMove = (event: ReactPointerEvent) => {
    if (reduced || event.pointerType !== 'mouse') return
    const now = performance.now()
    const previous = pointer.current
    if (previous) {
      const dt = Math.max(8, now - previous.at) / 1000
      const vx = (event.clientX - previous.x) / dt
      hurry.lean(vx * 0.04)
      window.clearTimeout(previous.idle)
    }
    // The pointer stopping is braking: the letters fall back to their resting lean.
    const idle = window.setTimeout(() => hurry.release(), 90)
    pointer.current = { x: event.clientX, at: now, idle }
  }

  return (
    <button
      ref={word}
      type="button"
      className={cn(
        'relative isolate inline-grid cursor-default touch-pan-y rounded-sm text-left whitespace-nowrap outline-offset-4 focus-visible:outline-2 focus-visible:outline-focus-ring [&>*]:[grid-area:1/1]',
        fastTones,
      )}
      style={{ ...playing(live), fontVariationSettings: axes({ wght: 650 }) }}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse')
          pointer.current = { x: event.clientX, at: performance.now(), idle: 0 }
      }}
      onPointerMove={onMove}
      onPointerLeave={() => {
        if (pointer.current) window.clearTimeout(pointer.current.idle)
        pointer.current = null
        if (!reduced) hurry.release()
      }}
      // A click, a tap or Enter is a burst of speed.
      onClick={() => {
        if (!reduced) hurry.dash()
      }}
    >
      {/* The word's box at rest, which the line is laid out with: the same letters, each a box
          of its own, as the ones laid over it, whatever those do. */}
      <span aria-hidden="true" className="invisible">
        {chars.map((char, index) => (
          <span key={index} className="inline-block">
            {char}
          </span>
        ))}
      </span>
      <span aria-hidden="true" className="absolute top-0 left-0">
        {chars.map((char, index) => (
          <span
            key={index}
            className="type-b-stride inline-block"
            style={{
              animationDelay: `${(index * 0.11 - 2).toFixed(2)}s`,
              color: `color-mix(in oklch, var(--fast-a), var(--fast-b) ${Math.round((index / (chars.length - 1)) * 100)}%)`,
            }}
          >
            <span
              ref={(el) => {
                hurry.letters[index] = el
              }}
              className="type-b-smear inline-block"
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
            className="type-b-streak"
            style={{
              bottom: `${streak.bottom}em`,
              ...cssVars({
                '--every': `${streak.every}s`,
                '--wait': `${streak.wait}s`,
                '--still': `${streak.still}%`,
              }),
            }}
          />
        ))}
      </span>
      <span className="sr-only">{FAST}</span>
    </button>
  )
}
