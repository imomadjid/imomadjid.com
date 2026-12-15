import { play } from 'cuelume'
import { useAnimate, useReducedMotion } from 'motion/react'
import { useEffect, useRef } from 'react'

import { swiftui, toMotion } from '#/lib/transition'

import { Lead, labAsset } from '../kit'
import { useBeat, useLive } from './ambient'
import { useCanHover } from './shared'

// A Fluent waving hand between "Hey" and the comma, turned at the wrist. It waves once as the
// paragraph lands and again every so often by itself; a hovering pointer gets a lean in, as for
// a high five, and a click a wave.

const rest = -8
// From wherever the hand is (`null`), so a wave on top of a wave or a lean never jumps.
const fullWave = [null, 14, -8, 14, -4, 10, rest]
const shortWave = [null, 12, -6, 9, rest]
const waveEase = [0.37, 0, 0.3, 1] as const

export function WavingHand() {
  const reduce = useReducedMotion()
  const canHover = useCanHover()
  const button = useRef<HTMLButtonElement>(null)
  const [scope, animate] = useAnimate<HTMLSpanElement>()
  const live = useLive(button)
  const leaning = useRef(false)
  const waving = useRef(0)

  const wave = (keys: (number | null)[], duration: number) => {
    if (reduce || !scope.current) return
    waving.current = performance.now() + duration * 1000
    void animate(
      scope.current,
      { rotate: keys, scale: leaning.current ? 1.14 : 1 },
      { rotate: { duration, ease: waveEase }, scale: toMotion(swiftui.snappy) },
    )
  }
  const lean = (on: boolean) => {
    leaning.current = on
    if (reduce || !scope.current) return
    // A wave in flight keeps its turn; the lean only lifts it.
    const busy = performance.now() < waving.current
    void animate(
      scope.current,
      busy ? { scale: on ? 1.14 : 1 } : { rotate: on ? 16 : rest, scale: on ? 1.14 : 1 },
      toMotion(on ? swiftui.snappy : swiftui.bouncy),
    )
  }

  useEffect(() => {
    const timer = setTimeout(() => wave(fullWave, 0.9), 500)
    return () => clearTimeout(timer)
    // The entrance waves once, on mount.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [])

  // A short wave by itself every nine seconds, unless a pointer holds it.
  useBeat(live, 9000, () => {
    if (!leaning.current) wave(shortWave, 0.7)
  })

  return (
    <button
      ref={button}
      type="button"
      aria-label="Wave"
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse' && canHover) lean(true)
      }}
      onPointerLeave={() => {
        if (leaning.current) lean(false)
      }}
      onClick={() => {
        play('tap')
        wave(fullWave, 0.9)
      }}
      className="relative -my-2 ml-[0.22em] inline-block size-[1.2em] cursor-pointer touch-manipulation rounded-md p-0 align-[-0.2em] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
    >
      <span
        ref={scope}
        aria-hidden="true"
        className="absolute inset-0 block origin-[70%_90%]"
        style={{ rotate: `${rest}deg` }}
      >
        <img
          src={labAsset('3d/fluent/waving-hand.png')}
          alt=""
          draggable={false}
          className="size-full object-contain drop-shadow-[0_1px_1px_rgb(0_0_0/0.18)]"
        />
      </span>
    </button>
  )
}

function WaveDemo() {
  return (
    <Lead>
      Hey
      <WavingHand />, I’m Imo. I’m a software engineer based in Jakarta, but in the fast-paced,
      messy world of tech we’re in, my love for design, engineering, and product is why I’d call
      myself a design engineer.
    </Lead>
  )
}

export const waveDemo = WaveDemo
