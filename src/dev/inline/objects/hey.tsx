import { play } from 'cuelume'
import { useAnimate, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

import { useSleepFocus } from '#/lib/sleep-focus-client'
import { swiftui, toMotion } from '#/lib/transition'

import { Lead } from '../kit'
import { useBeat, useLive } from './ambient'
import { Chip, Chips, useCanHover } from './shared'

// The word "Hey," itself waves: set heavy in a warm gradient and tipped back like a hand mid-wave,
// two motion marks off its far corner, it pivots at its bottom left as a hand does at the wrist,
// once as the paragraph lands and again every so often. While Imo's asleep it yawns instead, and
// a "z" floats off it.

/** How the word rests: tipped back a little, as if caught mid-wave. */
const rest = -5
const waveKeys = (amplitude: number) => [
  null,
  rest - amplitude,
  rest + amplitude * 0.8,
  rest - amplitude * 0.6,
  rest + amplitude * 0.25,
  rest,
]

function HeyWord({ asleep }: { asleep: boolean }) {
  const reduce = useReducedMotion()
  const canHover = useCanHover()
  const button = useRef<HTMLButtonElement>(null)
  const live = useLive(button)
  const [scope, animate] = useAnimate<HTMLSpanElement>()
  const marks = useRef<SVGSVGElement>(null)
  const taps = useRef<number[]>([])
  const leaning = useRef(false)
  const [zs, setZs] = useState<number[]>([])

  const wave = (amplitude: number) => {
    if (reduce || !scope.current) return
    const duration = 0.6 + amplitude / 40
    void animate(
      scope.current,
      { rotate: waveKeys(amplitude), scaleY: 1, y: 0 },
      { duration, ease: [0.33, 0, 0.25, 1] },
    )
    // The marks flick with it.
    if (marks.current)
      void animate(
        marks.current,
        { opacity: [null, 1, 0.5, 1, 0.75], scale: [null, 1.3, 1, 1.2, 1] },
        { duration },
      )
  }
  const yawn = () => {
    if (reduce || !scope.current) return
    void animate(
      scope.current,
      { scaleY: [null, 1.12, 1.12, 1], y: [null, '-0.03em', '-0.03em', '0em'], rotate: rest },
      { duration: 1.8, times: [0, 0.4, 0.6, 1], ease: 'easeInOut' },
    )
    // At most three z's in the air.
    setZs((current) => [...current.slice(-2), Date.now()])
  }
  const lean = (on: boolean) => {
    leaning.current = on
    if (reduce || !scope.current) return
    void animate(
      scope.current,
      { rotate: on ? rest - 6 : rest, scale: on ? 1.06 : 1 },
      toMotion(on ? swiftui.snappy : swiftui.bouncy),
    )
  }

  useEffect(() => {
    const timer = setTimeout(() => (asleep ? yawn() : wave(10)), 400)
    return () => clearTimeout(timer)
    // The entrance plays once, and again when the sleep state changes.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [asleep])

  // By itself every seven seconds, so the hello is noticed without a pointer near it.
  useBeat(live, 7000, () => {
    if (leaning.current) return
    if (asleep) yawn()
    else wave(9)
  })

  return (
    <button
      ref={button}
      type="button"
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse' && canHover) lean(true)
      }}
      onPointerLeave={() => {
        if (leaning.current) lean(false)
      }}
      onClick={() => {
        play('tap')
        if (asleep) return yawn()
        // A run of quick taps waves wider each time, up to 18°.
        const now = performance.now()
        taps.current = [...taps.current.filter((at) => now - at < 700), now].slice(-4)
        wave(Math.min(18, 10 + (taps.current.length - 1) * 4))
      }}
      className="relative -my-1 mr-[0.3em] inline-block cursor-pointer touch-manipulation rounded-[4px] p-0 font-[inherit] text-inherit outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
    >
      <span
        ref={scope}
        className="objects-hey inline-block origin-bottom-left font-bold"
        style={{ rotate: `${rest}deg` }}
      >
        Hey,
      </span>
      <svg
        ref={marks}
        viewBox="0 0 10 10"
        aria-hidden="true"
        className="objects-hey-marks pointer-events-none absolute -top-[0.3em] -right-[0.32em] size-[0.5em] origin-bottom-left overflow-visible opacity-75"
      >
        <path d="M2.2 1.2 Q6.4 2.6 7.4 6.6" />
        <path d="M5 0 Q9.3 2 10 6" />
      </svg>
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
        <HeyWord asleep={asleep} />
        I’m Imo. I’m a software engineer based in Jakarta, but in the fast-paced, messy world of
        tech we’re in, my love for design, engineering, and product is why I’d call myself a design
        engineer.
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
