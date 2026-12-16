import { play } from 'cuelume'
import { useRef } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react'

import { useCalm, useCanHover } from '#/components/about/shared/media'
import { useFrames } from '#/components/about/shared/on-screen'
import { cssSpring } from '#/lib/flight-springs'
import { wakeSound } from '#/lib/sound'
import { swiftui } from '#/lib/transition'

import { useWave } from './glimm-wave'

// “wow” in holographic foil that never stops sliding, with a sheen that crosses it every so
// often; hovering tilts it, the hues sliding with the pointer and the sheen sitting under it. It
// pops in once its word has come into focus. Pressing it sends the fill rushing on and, inside a
// GlimmWave, a glimm wave through the paragraph.

/**
 * The fill's band is 2.2 times the word wide, and a background position of 100% slides it by
 * 1.2 words, so this many percent is one whole loop.
 */
const FOIL_PERIOD = (2.2 / 1.2) * 100
/** The fill slides one whole loop in this long (s), and a sheen crosses it this often. */
const FOIL_LOOP = 16
const GLINT_EVERY = 7
const GLINT_FOR = 1.4
/** A press sends the fill sliding this fast (percent a second), slowing at this rate (1/s). */
const RUSH = 420
const RUSH_FADES = 3.2
/** The sheen's background position (%) for where it sits across the word (0 left, 1 right). */
const glintAt = (across: number) => (1.5 - across) * 50

// The pop, on SwiftUI's bouncy spring, timed in play.css after the word's own entrance.
const pop = cssSpring(swiftui.bouncy)
// SAFETY: custom property names and animation longhands, which an inline style takes as they are.
const restStyle = {
  '--play-glint-at': glintAt(-0.4),
  '--play-pop-for': `${pop.duration.toFixed(3)}s`,
  animationTimingFunction: pop.easing,
} as CSSProperties

const clamp = (value: number) => Math.max(0, Math.min(1, value))

/** “wow.”, quotes and full stop with it, for the anchor `'“wow.”'`. */
export function WowWord() {
  const ref = useRef<HTMLButtonElement>(null)
  const calm = useCalm()
  const canHover = useCanHover()
  const wave = useWave()
  // Where the pointer is across the word (0 to 1) while it hovers.
  const pointer = useRef<number | null>(null)
  const state = useRef({ foil: 0, tilt: 0, glint: -0.4, rush: 0 })

  useFrames(
    ref,
    (dt, seconds) => {
      const word = ref.current
      if (!word) return
      const now = state.current
      now.rush *= Math.exp(-dt * RUSH_FADES)
      now.foil = (now.foil + dt * (FOIL_PERIOD / FOIL_LOOP + now.rush)) % FOIL_PERIOD
      // Hovering tilts the fill: its hues slide with the pointer and the sheen sits under it.
      const ease = 1 - Math.exp(-dt * 9)
      const across = pointer.current
      now.tilt += ((across === null ? 0 : (across - 0.5) * 0.6 * FOIL_PERIOD) - now.tilt) * ease
      if (across === null) {
        const t = Math.min(1, (seconds % GLINT_EVERY) / GLINT_FOR)
        now.glint = -0.4 + 1.8 * (t * t * (3 - 2 * t))
      } else now.glint += (across - now.glint) * ease
      word.style.setProperty('--play-foil', (now.foil + now.tilt).toFixed(2))
      word.style.setProperty('--play-glint-at', glintAt(now.glint).toFixed(2))
    },
    !calm,
  )

  const follow = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!canHover || event.pointerType !== 'mouse') return
    const rect = event.currentTarget.getBoundingClientRect()
    pointer.current = clamp((event.clientX - rect.left) / rect.width)
  }

  return (
    <span className="whitespace-nowrap">
      “
      <button
        ref={ref}
        type="button"
        onClick={(event) => {
          wakeSound()
          // The light catches it: the fill rushes on, at most this fast however often it is pressed.
          state.current.rush = RUSH
          // One wave at a time: a press while one is out is only the rush.
          if (wave?.play(event.currentTarget) ?? true) play('success')
        }}
        onPointerEnter={wave?.warm}
        onFocus={wave?.warm}
        onPointerMove={follow}
        onPointerLeave={() => {
          pointer.current = null
        }}
        style={restStyle}
        className="play-foil inline-block origin-[50%_85%] animate-play-pop cursor-pointer rounded-sm align-baseline font-bold transition-[scale] duration-300 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring motion-reduce:transition-none [@media(hover:hover)]:hover:scale-110"
      >
        wow
      </button>
      .”
    </span>
  )
}
