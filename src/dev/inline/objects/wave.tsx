import { play } from 'cuelume'
import { useAnimate, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

import { Lead, labAsset } from '../kit'
import { Chip, Chips } from './shared'

// A Fluent waving hand between "Hey" and the comma, turned at the wrist, that waves once as the
// paragraph lands and again on hover or a click.

const rest = -8
const fullWave = [rest, 14, -8, 14, -4, 10, rest]
const shortWave = [rest, 14, -6, 10, rest]

function WavingHand({ noto }: { noto: boolean }) {
  const reduce = useReducedMotion()
  const [scope, animate] = useAnimate<HTMLSpanElement>()
  const last = useRef(0)
  const [animated, setAnimated] = useState(false)
  const swap = useRef<ReturnType<typeof setTimeout>>(undefined)

  const wave = (keys: number[], duration: number) => {
    if (reduce || !scope.current) return
    last.current = performance.now()
    void animate(scope.current, { rotate: keys }, { duration, ease: [0.37, 0, 0.3, 1] })
  }

  useEffect(() => {
    const timer = setTimeout(() => wave(fullWave, 0.9), 500)
    return () => {
      clearTimeout(timer)
      clearTimeout(swap.current)
    }
    // The entrance waves once, on mount.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [])

  return (
    <button
      type="button"
      aria-label="Wave"
      onPointerEnter={(event) => {
        if (event.pointerType !== 'mouse') return
        if (noto) {
          setAnimated(true)
          clearTimeout(swap.current)
          swap.current = setTimeout(() => setAnimated(false), 1500)
          return
        }
        if (performance.now() - last.current > 1200) wave(shortWave, 0.6)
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
          src={labAsset(
            animated ? 'emoji/noto-anim-waving-hand-512.webp' : '3d/fluent/waving-hand.png',
          )}
          alt=""
          draggable={false}
          className="size-full object-contain"
        />
      </span>
    </button>
  )
}

function WaveDemo() {
  const [noto, setNoto] = useState(false)
  return (
    <div>
      <Lead>
        Hey
        <WavingHand noto={noto} />, I’m Imo. I’m a software engineer based in Jakarta, but in the
        fast-paced, messy world of tech we’re in, I like to think my love for design, engineering,
        and product makes me worthy of being called a design engineer.
      </Lead>
      <Chips>
        <Chip on={noto} onToggle={() => setNoto((on) => !on)}>
          Noto animated
        </Chip>
      </Chips>
    </div>
  )
}

export const waveDemo = WaveDemo
