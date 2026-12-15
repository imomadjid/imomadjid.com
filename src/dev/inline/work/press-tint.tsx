import { play } from 'cuelume'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

import { Button } from '#/components/ui/button'
import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Para } from '../kit'
import { LAND_AT, useAfter, useCalm } from './shared'

// The paragraph's last word is a real tinted glass button. It warms up as the paragraph lands;
// every press turns it to the next colour, and every eighth throws a little burst of confetti.

// Tailwind's 300s (and orange-400), light enough to keep a dark label. Written out, as the
// theme only emits the colour variables a utility uses, so `var(--color-…)` here was unset.
const tints = [
  { value: 'oklch(87.9% 0.169 91.605)', className: '[--work-wow-tint:oklch(87.9%_0.169_91.605)]' },
  { value: 'oklch(81% 0.117 11.638)', className: '[--work-wow-tint:oklch(81%_0.117_11.638)]' },
  {
    value: 'oklch(81.1% 0.111 293.571)',
    className: '[--work-wow-tint:oklch(81.1%_0.111_293.571)]',
  },
  {
    value: 'oklch(82.8% 0.111 230.318)',
    className: '[--work-wow-tint:oklch(82.8%_0.111_230.318)]',
  },
  {
    value: 'oklch(84.5% 0.143 164.978)',
    className: '[--work-wow-tint:oklch(84.5%_0.143_164.978)]',
  },
  {
    value: 'oklch(89.7% 0.196 126.665)',
    className: '[--work-wow-tint:oklch(89.7%_0.196_126.665)]',
  },
  { value: 'oklch(75% 0.183 55.934)', className: '[--work-wow-tint:oklch(75%_0.183_55.934)]' },
  { value: 'oklch(82.3% 0.12 346.018)', className: '[--work-wow-tint:oklch(82.3%_0.12_346.018)]' },
]

type Dot = { id: number; color: string; vx: number; vy: number }

/** Six dots thrown out of the button that fall away under gravity, fading. */
function Burst({ dots, onDone }: { dots: Dot[]; onDone: () => void }) {
  const refs = useRef<(HTMLSpanElement | null)[]>([])
  useEffect(() => {
    const state = dots.map((dot) => ({ x: 0, y: 0, vx: dot.vx, vy: dot.vy }))
    const start = performance.now()
    let last = start
    let raf = 0
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000)
      last = now
      const age = (now - start) / 1000
      for (const [index, dot] of state.entries()) {
        dot.vy += 1500 * dt
        dot.vx *= 1 - 1.2 * dt
        dot.x += dot.vx * dt
        dot.y += dot.vy * dt
        const el = refs.current[index]
        if (!el) continue
        el.style.transform = `translate(${dot.x}px, ${dot.y}px) scale(${1 - age * 0.4})`
        el.style.opacity = String(Math.max(0, 1 - Math.max(0, age - 0.35) / 0.45))
      }
      if (age < 0.85) raf = requestAnimationFrame(tick)
      else onDone()
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [dots, onDone])
  return (
    <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-1/2 z-10">
      {dots.map((dot, index) => (
        <span
          key={dot.id}
          ref={(el) => {
            refs.current[index] = el
          }}
          className="absolute -top-1 -left-1 size-2 rounded-full shadow-[0_0_0_0.5px_rgb(0_0_0/0.08)]"
          style={{ background: dot.color }}
        />
      ))}
    </span>
  )
}

export function PressTintWow() {
  const calm = useCalm()
  const landed = useAfter(LAND_AT)
  const [presses, setPresses] = useState(0)
  const [burst, setBurst] = useState<Dot[] | null>(null)
  const tint = tints[presses % tints.length]

  const press = () => {
    play('toggle')
    const next = presses + 1
    setPresses(next)
    if (next % 8 === 0 && !calm) {
      setBurst(
        Array.from({ length: 6 }, (_, index) => {
          const angle = -Math.PI / 2 + ((index - 2.5) / 2.5) * 1.05 + (Math.random() - 0.5) * 0.3
          const speed = 190 + Math.random() * 90
          return {
            id: next * 10 + index,
            color: tints[(next + index) % tints.length].value,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
          }
        }),
      )
    }
  }

  return (
    <Para>
      I want you to guess my taste in design and engineering from just playing around with this
      site. I’m the type of guy who cares less about what I’m building and more <em>how</em> to make
      it leave a lasting impression, something that inspires people and genuinely makes them say{' '}
      <span
        className={cn(
          'work-wow relative -my-[5px] inline-block leading-none',
          landed
            ? tint.className
            : '[--work-wow-tint:oklch(96%_0_0)] dark:[--work-wow-tint:oklch(37%_0_0)]',
        )}
      >
        <Button
          glass="static"
          size="compact"
          className="h-[26px] px-2.5 text-base leading-none font-semibold tint-[var(--work-wow-tint)]"
          onClick={press}
          aria-label="wow"
        >
          <span aria-hidden="true" className="relative inline-grid overflow-hidden">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.span
                key={presses}
                className="col-start-1 row-start-1 inline-block"
                initial={calm ? { opacity: 0 } : { y: '100%', opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={calm ? { opacity: 0 } : { y: '-100%', opacity: 0 }}
                transition={calm ? { duration: 0.2 } : toMotion(swiftui.snappy)}
              >
                wow
              </motion.span>
            </AnimatePresence>
          </span>
        </Button>
        {burst && <Burst dots={burst} onDone={() => setBurst(null)} />}
      </span>
      .
    </Para>
  )
}
