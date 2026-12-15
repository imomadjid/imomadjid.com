import { play } from 'cuelume'
import { useAnimate, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

import { useSleepFocus } from '#/lib/sleep-focus-client'

import { Lead } from '../kit'
import { Chip, Chips } from './shared'

// The word "Hey," itself waves, pivoting at its bottom left like a hand at the wrist. While Imo's
// asleep it yawns instead, and a "z" floats off it.

const waveKeys = (amplitude: number) => [
  0,
  -amplitude,
  amplitude * 0.8,
  -amplitude * 0.6,
  amplitude * 0.25,
  0,
]

function HeyWord({ asleep }: { asleep: boolean }) {
  const reduce = useReducedMotion()
  const [scope, animate] = useAnimate<HTMLSpanElement>()
  const taps = useRef<number[]>([])
  const [zs, setZs] = useState<number[]>([])

  const wave = (amplitude: number) => {
    if (reduce || !scope.current) return
    void animate(
      scope.current,
      { rotate: waveKeys(amplitude), scaleY: 1, y: 0 },
      { duration: 0.6 + amplitude / 40, ease: [0.33, 0, 0.25, 1] },
    )
  }
  const yawn = () => {
    if (reduce || !scope.current) return
    void animate(
      scope.current,
      { scaleY: [1, 1.12, 1.12, 1], y: ['0em', '-0.03em', '-0.03em', '0em'], rotate: 0 },
      { duration: 1.8, times: [0, 0.4, 0.6, 1], ease: 'easeInOut' },
    )
    setZs((current) => [...current.slice(-2), Date.now()])
  }

  useEffect(() => {
    const timer = setTimeout(() => (asleep ? yawn() : wave(10)), 400)
    return () => clearTimeout(timer)
    // The entrance plays once, and again when the sleep state changes.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [asleep])

  return (
    <button
      type="button"
      onClick={() => {
        play('tap')
        if (asleep) return yawn()
        // A run of quick taps waves wider each time, up to 18°.
        const now = performance.now()
        taps.current = [...taps.current.filter((at) => now - at < 700), now]
        wave(Math.min(18, 10 + (taps.current.length - 1) * 4))
      }}
      className="relative -my-1 inline-block cursor-pointer touch-manipulation rounded-[4px] p-0 font-[inherit] text-inherit outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
    >
      <span ref={scope} className="inline-block origin-bottom-left">
        Hey,
      </span>
      {zs.map((key) => (
        <span
          key={key}
          aria-hidden="true"
          onAnimationEnd={() => setZs((current) => current.filter((each) => each !== key))}
          className="objects-z-float pointer-events-none absolute -top-[0.1em] right-[-0.2em] text-[0.5em] leading-none font-semibold text-neutral-400"
        >
          z
        </span>
      ))}
    </button>
  )
}

function HeyDemo() {
  const realAsleep = useSleepFocus()
  const [preview, setPreview] = useState(false)
  const asleep = realAsleep || preview
  return (
    <div>
      <Lead>
        <HeyWord asleep={asleep} /> I’m Imo. I’m a software engineer based in Jakarta, but in the
        fast-paced, messy world of tech we’re in, I like to think my love for design, engineering,
        and product makes me worthy of being called a design engineer.
      </Lead>
      <Chips>
        <Chip on={preview} onToggle={() => setPreview((on) => !on)}>
          preview asleep
        </Chip>
      </Chips>
    </div>
  )
}

export const heyDemo = HeyDemo
