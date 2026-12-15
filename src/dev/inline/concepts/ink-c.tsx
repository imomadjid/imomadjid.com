import { play } from 'cuelume'
import {
  animate,
  motion,
  motionValue,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react'
import type { MotionValue } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

import { playOpenRun, wakeSound } from '#/lib/sound'
import { spring, swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import {
  Chip,
  ChipRow,
  around,
  handFont,
  hintInk,
  jitter,
  mulberry32,
  reducedMotion,
  useCanHover,
  useHand,
  useSessionValue,
  writeIn,
} from '../ink/pen'
import { Lead, Para, aboutCopy } from '../kit'
import type { InlineConcept } from '../kit'

/** A letter's springs: position, turn, size and Allo weight. */
type LetterValues = {
  x: MotionValue<number>
  y: MotionValue<number>
  rotate: MotionValue<number>
  scale: MotionValue<number>
  weight: MotionValue<number>
}
const lettersOf = (word: string, weight = 400): LetterValues[] =>
  word.split('').map(() => ({
    x: motionValue(0),
    y: motionValue(0),
    rotate: motionValue(0),
    scale: motionValue(1),
    weight: motionValue(weight),
  }))

/**
 * One aria-hidden letter on its springs, an inline-block whose box never moves the line: it only
 * transforms, and its weight changes its width a hair at most.
 */
function SpringLetter({
  char,
  values,
  origin = '50% 60%',
  className,
  onClick,
  onAnimationEnd,
  style,
}: {
  char: string
  values: LetterValues
  origin?: string
  className?: string
  onClick?: () => void
  onAnimationEnd?: () => void
  style?: React.CSSProperties
}) {
  const settings = useTransform(values.weight, (weight) => `'wght' ${weight.toFixed(1)}`)
  return (
    <motion.span
      aria-hidden="true"
      onClick={onClick}
      onAnimationEnd={onAnimationEnd}
      className={cn('inline-block whitespace-pre', className)}
      style={{
        x: values.x,
        y: values.y,
        rotate: values.rotate,
        scale: values.scale,
        fontVariationSettings: settings,
        transformOrigin: origin,
        ...style,
      }}
    >
      {char}
    </motion.span>
  )
}

const bouncy = toMotion(swiftui.bouncy)
const snappy = toMotion(swiftui.snappy)

// =============================================================================================
// Messy, then tidy

const [messyHead, messyTail] = around(aboutCopy.intro, 'messy')
const MESS_REACH = 40

/** A seeded mess: each letter's turn, drop and weight. */
function messOf(seed: number, count: number) {
  const random = mulberry32(seed)
  return Array.from({ length: count }, () => ({
    rotate: jitter(random) * 9,
    y: jitter(random) * 0.18,
    weight: 320 + random() * 300,
  }))
}

function MessyTidies() {
  const [letters] = useState(() => lettersOf('messy'))
  const word = useRef<HTMLSpanElement>(null)
  const last = useRef<{ x: number; t: number } | null>(null)
  const seed = useRef(1)
  const canHover = useCanHover()

  const scatter = (count: number, size: number) => {
    const mess = messOf(seed.current++, count)
    for (const [index, values] of letters.entries()) {
      values.rotate.set(mess[index].rotate)
      values.y.set(mess[index].y * size)
      values.weight.set(mess[index].weight)
    }
  }
  const tidy = (stagger: number, transition = bouncy) => {
    for (const [index, values] of letters.entries()) {
      const delay = (index * stagger) / 1000
      for (const value of [values.rotate, values.y])
        void animate(value, 0, { ...transition, delay })
      void animate(values.weight, 400, { ...transition, delay })
    }
  }

  // The letters land scattered, then tidy themselves one by one.
  useLayoutEffect(() => {
    if (reducedMotion()) return
    const size = word.current ? Number.parseFloat(getComputedStyle(word.current).fontSize) : 16
    scatter(letters.length, size)
    const timer = setTimeout(() => tidy(45), 1000)
    return () => clearTimeout(timer)
    // The entrance runs once, as the demo mounts.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [])

  const onMove = (event: ReactPointerEvent) => {
    if (!canHover || reducedMotion() || !word.current) return
    const now = performance.now()
    const previous = last.current
    last.current = { x: event.clientX, t: now }
    if (!previous) return
    // Messier the faster the pointer goes, near the pointer most.
    const speed = Math.min(1, Math.abs(event.clientX - previous.x) / Math.max(8, now - previous.t))
    const size = Number.parseFloat(getComputedStyle(word.current).fontSize)
    const random = mulberry32(Math.floor(now))
    for (const [index, child] of [...word.current.querySelectorAll('[data-letter]')].entries()) {
      const rect = child.getBoundingClientRect()
      const distance = event.clientX - (rect.left + rect.width / 2)
      const falloff = Math.exp(-(distance * distance) / (2 * MESS_REACH * MESS_REACH))
      const values = letters[index]
      const amount = speed * falloff
      void animate(values.rotate, jitter(random) * 12 * amount, toMotion(swiftui.interactive))
      void animate(values.y, jitter(random) * 0.2 * size * amount, toMotion(swiftui.interactive))
      void animate(
        values.weight,
        400 + jitter(random) * 160 * amount,
        toMotion(swiftui.interactive),
      )
    }
  }
  const onLeave = () => {
    last.current = null
    tidy(0, snappy)
  }
  const scramble = () => {
    if (reducedMotion() || !word.current) return
    scatter(letters.length, Number.parseFloat(getComputedStyle(word.current).fontSize))
    tidy(45)
    setTimeout(() => play('tap'), 220)
  }

  return (
    <Lead>
      {messyHead}
      <button
        type="button"
        aria-label="messy"
        onClick={scramble}
        className="inline-block cursor-pointer rounded-sm align-baseline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
      >
        <span ref={word} onPointerMove={onMove} onPointerLeave={onLeave} className="inline-block">
          {'messy'.split('').map((char, index) => (
            <span key={index} data-letter className="inline-block">
              <SpringLetter char={char} values={letters[index]} />
            </span>
          ))}
        </span>
      </button>
      {messyTail}
    </Lead>
  )
}

// =============================================================================================
// "wow", popped

const [popHead, popTail] = around(aboutCopy.taste, 'wow')
const POP_AT = 900

type Spark = { id: number; seed: number }

function WowPop() {
  const [letters] = useState(() => lettersOf('wow', 500))
  const word = useRef<HTMLSpanElement>(null)
  const [shimmer, setShimmer] = useState(0)
  const [shimmering, setShimmering] = useState(false)
  const [sparks, setSparks] = useState<Spark[]>([])
  const [offsets, setOffsets] = useState<{ left: number; width: number }[]>([])
  const nextSpark = useRef(1)
  const reduce = useReducedMotion()
  const canHover = useCanHover()

  // Each letter's slice of the word, so the shimmer runs across the word as one gradient.
  useLayoutEffect(() => {
    const element = word.current
    if (!element) return
    const measure = () =>
      setOffsets(
        [...element.querySelectorAll<HTMLElement>('[data-letter]')].map((letter) => ({
          left: letter.offsetLeft,
          width: element.offsetWidth,
        })),
      )
    measure()
    void document.fonts.ready.then(measure)
  }, [])

  const pop = (delay: number) => {
    for (const [index, values] of letters.entries()) {
      const at = delay + index * 0.07
      values.scale.set(0.55)
      values.y.set(2.4)
      values.weight.set(400)
      void animate(values.scale, 1, { ...bouncy, delay: at })
      void animate(values.y, 0, { ...bouncy, delay: at })
      void animate(values.weight, 500, { ...bouncy, delay: at })
    }
  }

  useLayoutEffect(() => {
    if (reducedMotion()) return
    pop(POP_AT / 1000)
    const timer = setTimeout(() => {
      setShimmer((n) => n + 1)
      setShimmering(true)
    }, POP_AT + 420)
    return () => clearTimeout(timer)
    // The entrance runs once, as the demo mounts.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [])

  const replay = () => {
    play('success')
    if (reducedMotion()) return
    pop(0)
    setShimmer((n) => n + 1)
    setShimmering(true)
    setSparks((all) => [...all, { id: nextSpark.current, seed: nextSpark.current * 97 }])
    nextSpark.current += 1
  }
  const bob = () => {
    if (!canHover || reducedMotion()) return
    for (const [index, values] of letters.entries()) {
      void animate(values.y, -1, {
        ...toMotion(spring(0.18)),
        delay: index * 0.05,
        onComplete: () => void animate(values.y, 0, bouncy),
      })
    }
  }

  return (
    <Para>
      {popHead}
      <button
        type="button"
        aria-label="wow"
        onClick={replay}
        onPointerEnter={bob}
        className="relative inline-block cursor-pointer rounded-sm align-baseline text-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring dark:text-neutral-100"
      >
        <span ref={word} className="inline-block">
          {'wow'.split('').map((char, index) => (
            <span key={index} data-letter className="inline-block">
              <SpringLetter
                key={`${index}-${shimmer}`}
                char={char}
                values={letters[index]}
                origin="50% 90%"
                className={cn(shimmering && !reduce && 'ink-shimmer')}
                onAnimationEnd={() => setShimmering(false)}
                style={
                  offsets[index]
                    ? {
                        backgroundSize: `${offsets[index].width}px 100%`,
                        backgroundPosition: `${-offsets[index].left}px 0`,
                      }
                    : undefined
                }
              />
            </span>
          ))}
        </span>
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-visible">
          {sparks.map((each) => (
            <Sparks
              key={each.id}
              seed={each.seed}
              onDone={() => setSparks((all) => all.filter((spark) => spark.id !== each.id))}
            />
          ))}
        </span>
      </button>
      {popTail}
    </Para>
  )
}

/** A burst of tiny four-point stars from the word's middle, each on its own seeded flight. */
function Sparks({ seed, onDone }: { seed: number; onDone: () => void }) {
  const ref = useRef<HTMLSpanElement>(null)
  const done = useRef(onDone)
  useLayoutEffect(() => {
    done.current = onDone
  })
  const random = mulberry32(seed)
  const [stars] = useState(() => {
    const count = 6 + Math.floor(random() * 3)
    return Array.from({ length: count }, (_, index) => {
      const angle = -Math.PI / 2 + ((index + 0.5) / count - 0.5) * Math.PI * 1.5
      const speed = 70 + random() * 60
      return {
        size: 4 + random() * 3,
        vx: Math.cos(angle + jitter(random) * 0.25) * speed,
        vy: Math.sin(angle + jitter(random) * 0.25) * speed - 20,
        spin: jitter(random) * 90,
      }
    })
  })
  useEffect(() => {
    const layer = ref.current
    if (!layer) return
    const elements = [...layer.children]
    const began = performance.now()
    let frame = requestAnimationFrame(function step(now) {
      const t = (now - began) / 1000
      for (const [index, element] of elements.entries()) {
        const star = stars[index]
        if (!star || !(element instanceof SVGElement)) continue
        // Drag slows them, and a slight gravity bends their paths down.
        const drag = (1 - Math.exp(-3.2 * t)) / 3.2
        const x = star.vx * drag
        const y = star.vy * drag + 60 * t * t
        element.style.transform = `translate(${x}px, ${y}px) rotate(${star.spin * Math.min(1, t / 0.7)}deg)`
        element.style.opacity = String(Math.max(0, 1 - (t / 0.7) ** 2))
      }
      if (t < 0.7) frame = requestAnimationFrame(step)
      else done.current()
    })
    return () => cancelAnimationFrame(frame)
  }, [stars])
  return (
    <span ref={ref} className="absolute top-1/2 left-1/2 size-0">
      {stars.map((star, index) => (
        <svg
          key={index}
          viewBox="-1 -1 2 2"
          width={star.size}
          height={star.size}
          className="absolute -translate-1/2 fill-current opacity-60"
          style={{ left: 0, top: 0 }}
        >
          <path d="M0 -1 Q0.12 -0.12 1 0 Q0.12 0.12 0 1 Q-0.12 0.12 -1 0 Q-0.12 -0.12 0 -1Z" />
        </svg>
      ))}
    </span>
  )
}

// =============================================================================================
// Letters to play with

const [playHead, playTail] = around(aboutCopy.taste, 'playing around')
const PHRASE = 'playing around'
const SHOVE_REACH = 36
// The pointer's push, as a spring's starting speed, capped so a letter moves about 0.35em.
const MAX_SHOVE = 110

function LettersShove() {
  const [letters] = useState(() => lettersOf(PHRASE))
  const phrase = useRef<HTMLSpanElement>(null)
  const last = useRef<{ x: number; y: number; t: number } | null>(null)
  const flicked = useRef(new Set<number>())
  const reduce = useReducedMotion()
  const count = PHRASE.split('').filter((char) => char !== ' ').length

  useEffect(() => {
    if (reducedMotion()) return
    const timer = setTimeout(
      () => void animate(letters[0].y, 0, { ...bouncy, velocity: -55 }),
      1300,
    )
    return () => clearTimeout(timer)
  }, [letters])

  const onMove = (event: ReactPointerEvent) => {
    if (reduce || !phrase.current) return
    const now = performance.now()
    const previous = last.current
    last.current = { x: event.clientX, y: event.clientY, t: now }
    if (!previous || now - previous.t > 120) return
    const dt = Math.max(8, now - previous.t) / 1000
    const vx = (event.clientX - previous.x) / dt
    const vy = (event.clientY - previous.y) / dt
    for (const [index, child] of [...phrase.current.querySelectorAll('[data-letter]')].entries()) {
      const rect = child.getBoundingClientRect()
      const dx = rect.left + rect.width / 2 - event.clientX
      const dy = rect.top + rect.height / 2 - event.clientY
      if (Math.hypot(dx, dy) > SHOVE_REACH) continue
      const falloff = 1 - Math.hypot(dx, dy) / SHOVE_REACH
      const push = (value: number) =>
        Math.max(-MAX_SHOVE, Math.min(MAX_SHOVE, value * 0.35 * falloff))
      const values = letters[index]
      void animate(values.x, 0, { ...bouncy, velocity: values.x.getVelocity() + push(vx) })
      void animate(values.y, 0, { ...bouncy, velocity: values.y.getVelocity() + push(vy) })
      void animate(values.rotate, 0, {
        ...bouncy,
        velocity: values.rotate.getVelocity() + push(vx) * 0.6,
      })
    }
  }

  const flick = (index: number) => {
    const values = letters[index]
    if (reduce) {
      values.weight.set(560)
      void animate(values.weight, 400, snappy)
      return
    }
    play('tap')
    void animate(values.rotate, values.rotate.get() + 360, toMotion(spring(0.55, 0.3)))
    void animate(values.y, 0, { ...toMotion(spring(0.55, 0.3)), velocity: -170 })
    flicked.current.add(index)
    if (flicked.current.size === count) {
      flicked.current.clear()
      // Every letter flicked: the whole phrase hops together.
      setTimeout(() => {
        play('success')
        for (const each of letters)
          void animate(each.y, 0, { ...toMotion(spring(0.5, 0.35)), velocity: -150 })
      }, 450)
    }
  }

  return (
    <Para>
      {playHead}
      <span className="sr-only">{PHRASE}</span>
      <span
        ref={phrase}
        aria-hidden="true"
        onPointerMove={onMove}
        onPointerLeave={() => {
          last.current = null
        }}
        className="touch-pan-y text-neutral-800 dark:text-neutral-200"
      >
        {/* Each word holds together, so the line only breaks between words. */}
        {PHRASE.split(' ').map((part, word, words) => {
          const offset = words.slice(0, word).join(' ').length + (word > 0 ? 1 : 0)
          return (
            <span key={part} className="whitespace-nowrap">
              {word > 0 && ' '}
              {part.split('').map((char, at) => {
                const index = offset + at
                return (
                  <span key={index} data-letter className="inline-block cursor-pointer select-none">
                    <SpringLetter
                      char={char}
                      values={letters[index]}
                      onClick={() => flick(index)}
                    />
                  </span>
                )
              })}
            </span>
          )
        })}
      </span>
      {playTail}
    </Para>
  )
}

// =============================================================================================
// Letters hanging from the blind's rod

const [rodHead, rodTail] = around(aboutCopy.intro, 'messy')
const TICK_DEGREES = 15

function RodLetter({
  char,
  index,
  source,
}: {
  char: string
  index: number
  source: MotionValue<number>
}) {
  const rotate = useSpring(source, toMotion(spring(0.35 + 0.05 * index, 0.4)))
  return (
    <motion.span
      aria-hidden="true"
      className="inline-block"
      style={{ rotate, transformOrigin: '50% 18%' }}
    >
      {char}
    </motion.span>
  )
}

function LettersOnRod() {
  const angle = useMotionValue(0)
  const nudge = useMotionValue(0)
  const reduce = useReducedMotion()
  // Each letter turns against the rod, a little less than it, plus any nudge from a hover.
  const source = useTransform<number, number>([angle, nudge], ([a, n]) =>
    reduce ? 0 : (-a * 180 * 0.6) / Math.PI + n,
  )
  const canHover = useCanHover()

  return (
    <div className="relative">
      <Lead>
        {rodHead}
        <span
          className="relative inline-block"
          onPointerEnter={() => {
            if (!canHover || reduce) return
            void animate(nudge, [0, 4, -4, 0], { duration: 0.6, ease: 'easeInOut' })
          }}
        >
          <span className="sr-only">messy</span>
          {'messy'.split('').map((char, index) => (
            <RodLetter key={index} char={char} index={index} source={source} />
          ))}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-[0.28em] border-b border-dashed border-neutral-300 dark:border-neutral-700"
          />
        </span>
        {rodTail}
      </Lead>
      <StandInRod angle={angle} />
    </div>
  )
}

/** The lab's stand-in for the blind wand: a hook and a rod to grab and swing. */
function StandInRod({ angle }: { angle: MotionValue<number> }) {
  const pivot = useRef<HTMLDivElement>(null)
  const dragging = useRef<{ id: number; last: number; t: number; velocity: number } | null>(null)
  const travelled = useRef(0)
  const lastAngle = useRef(0)
  const rotate = useTransform(angle, (radians) => (radians * 180) / Math.PI)
  const [dropped, setDropped] = useState(false)
  const reduce = useReducedMotion()

  // Gear ticks: one every 15 degrees the rod travels, as the wand's are.
  useEffect(
    () =>
      angle.on('change', (radians) => {
        travelled.current += Math.abs(radians - lastAngle.current)
        lastAngle.current = radians
        if (travelled.current * (180 / Math.PI) >= TICK_DEGREES && dragging.current) {
          travelled.current = 0
          play('tap', { emphasis: 'subtle' })
        }
      }),
    [angle],
  )

  // It drops in once and swings itself still, and the letters catch the swing.
  useEffect(() => {
    if (reducedMotion()) return
    const timer = setTimeout(() => {
      setDropped(true)
      angle.set(0.42)
      void animate(angle, 0, { ...toMotion(spring(0.6, 0.3)), velocity: -1.5 })
    }, 1000)
    return () => clearTimeout(timer)
  }, [angle])

  const angleAt = (event: ReactPointerEvent) => {
    const rect = pivot.current?.getBoundingClientRect()
    if (!rect) return 0
    const dx = event.clientX - (rect.left + rect.width / 2)
    const dy = Math.max(8, event.clientY - rect.top)
    return Math.max(-1.1, Math.min(1.1, -Math.atan2(dx, dy)))
  }

  return (
    <div
      ref={pivot}
      className={cn(
        'absolute top-0 left-[calc(100%+3rem)] h-16 w-10 transition-[opacity,translate] duration-500 ease-out motion-reduce:transition-none',
        dropped || reduce ? 'translate-y-0 opacity-100' : '-translate-y-3 opacity-0',
      )}
    >
      {/* The hook. */}
      <svg
        aria-hidden="true"
        viewBox="0 0 20 12"
        className="absolute -top-2 left-1/2 w-5 -translate-x-1/2 overflow-visible text-neutral-400 dark:text-neutral-500"
      >
        <path
          d="M4 2 H16 M10 2 V7 a2.5 2.5 0 1 1 -2.5 2.5"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.4}
          strokeLinecap="round"
        />
      </svg>
      <motion.button
        type="button"
        aria-label="Swing the rod"
        style={{ rotate, transformOrigin: '50% 0%' }}
        className="absolute top-1 left-1/2 -ml-3 h-14 w-6 cursor-grab touch-none rounded-full focus-visible:outline-2 focus-visible:outline-focus-ring active:cursor-grabbing"
        onKeyDown={(event) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
          event.preventDefault()
          play('tap', { emphasis: 'subtle' })
          void animate(angle, 0, {
            ...toMotion(spring(0.6, 0.3)),
            velocity: event.key === 'ArrowLeft' ? 3 : -3,
          })
        }}
        onPointerDown={(event) => {
          wakeSound()
          event.currentTarget.setPointerCapture(event.pointerId)
          angle.stop()
          dragging.current = {
            id: event.pointerId,
            last: angle.get(),
            t: performance.now(),
            velocity: 0,
          }
        }}
        onPointerMove={(event) => {
          const drag = dragging.current
          if (!drag || drag.id !== event.pointerId) return
          const next = angleAt(event)
          const now = performance.now()
          drag.velocity = (next - drag.last) / Math.max(0.008, (now - drag.t) / 1000)
          drag.last = next
          drag.t = now
          angle.set(next)
        }}
        onPointerUp={(event) => {
          const drag = dragging.current
          if (!drag || drag.id !== event.pointerId) return
          dragging.current = null
          // Let go, it swings back to hang plumb on a pendulum's spring.
          void animate(angle, 0, {
            ...toMotion(spring(0.6, 0.3)),
            velocity: Math.max(-8, Math.min(8, drag.velocity)),
          })
        }}
      >
        <span className="absolute top-0 left-1/2 h-12 w-[3px] -translate-x-1/2 rounded-full bg-neutral-400 dark:bg-neutral-500" />
        <span className="absolute top-[2.85rem] left-1/2 size-[7px] -translate-x-1/2 rounded-full bg-neutral-400 dark:bg-neutral-500" />
      </motion.button>
    </div>
  )
}

// =============================================================================================
// Tidy the messy world

const TIDY_KEY = 'tidied'
type Tile = {
  x: MotionValue<number>
  y: MotionValue<number>
  rotate: MotionValue<number>
  opacity: MotionValue<number>
}
type Home = { x: number; y: number }

function TidyGame() {
  useHand()
  const root = useRef<HTMLDivElement>(null)
  const paragraph = useRef<HTMLDivElement>(null)
  const slots = useRef<(HTMLSpanElement | null)[]>([])
  const [tidied, setTidied] = useSessionValue(TIDY_KEY, '')
  const [out, setOutState] = useState<boolean[]>([false, false, false, false, false])
  // Letters land from animation callbacks, so the latest set is kept here too.
  const outNow = useRef(out)
  const setOut = (next: boolean[]) => {
    outNow.current = next
    setOutState(next)
  }
  const [tiles] = useState<Tile[]>(() =>
    'messy'.split('').map(() => ({
      x: motionValue(0),
      y: motionValue(0),
      rotate: motionValue(0),
      opacity: motionValue(1),
    })),
  )
  const weight = useMotionValue(400)
  const settings = useTransform(weight, (value) => `'wght' ${value.toFixed(1)}`)
  const homes = useRef<Home[]>([])
  const physics = useRef<number>(0)
  const spilled = out.some(Boolean)
  const reduce = useReducedMotion()

  useEffect(() => () => cancelAnimationFrame(physics.current), [])

  const measureHomes = () => {
    const origin = root.current?.getBoundingClientRect()
    if (!origin) return []
    homes.current = slots.current.map((slot) => {
      const rect = slot?.getBoundingClientRect()
      return { x: (rect?.left ?? 0) - origin.left, y: (rect?.top ?? 0) - origin.top }
    })
    return homes.current
  }

  const spill = () => {
    const container = root.current
    const text = paragraph.current
    if (!container || !text) return
    const places = measureHomes()
    const width = text.offsetWidth
    const floor = text.offsetHeight + 14
    const random = mulberry32(Math.floor(performance.now()))
    // Each letter heads for its own stretch of the floor, so they scatter across the paragraph.
    const lanes = [0, 1, 2, 3, 4].sort(() => random() - 0.5)
    const bodies = places.map((home, index) => ({
      x: home.x,
      y: home.y,
      r: 0,
      vx: ((width - 24) * ((lanes[index] + 0.2 + random() * 0.6) / 5) - home.x) / 0.75,
      vy: -180 - random() * 120,
      vr: jitter(random) * 540,
      rest: jitter(random) * 40,
      settled: false,
    }))
    setOut([true, true, true, true, true])
    if (reduce) {
      for (const [index, tile] of tiles.entries()) {
        tile.x.set(Math.min(width - 16, Math.max(0, places[index].x + jitter(random) * 120)))
        tile.y.set(floor)
        tile.rotate.set(bodies[index].rest)
        tile.opacity.set(0)
        void animate(tile.opacity, 1, { duration: 0.3 })
      }
      return
    }
    // Gravity, a floor under the paragraph and its sides, a little bounce, and a tumble.
    let previous = performance.now()
    const step = (now: number) => {
      const dt = Math.min(0.033, (now - previous) / 1000)
      previous = now
      let moving = false
      for (const [index, body] of bodies.entries()) {
        if (body.settled) continue
        moving = true
        body.vy += 1800 * dt
        body.x += body.vx * dt
        body.y += body.vy * dt
        body.r += body.vr * dt
        if (body.x < 0 || body.x > width - 14) {
          body.x = Math.max(0, Math.min(width - 14, body.x))
          body.vx *= -0.4
        }
        if (body.y >= floor) {
          body.y = floor
          body.vy *= -0.3
          body.vx *= 0.6
          body.vr *= 0.5
          if (Math.abs(body.vy) < 60) {
            body.settled = true
            void animate(tiles[index].rotate, body.rest, toMotion(swiftui.snappy))
            void animate(tiles[index].x, body.x + body.vx * 0.05, toMotion(swiftui.snappy))
          }
        }
        if (!body.settled) {
          tiles[index].x.set(body.x)
          tiles[index].y.set(body.y)
          tiles[index].rotate.set(body.r)
        }
      }
      if (moving) physics.current = requestAnimationFrame(step)
    }
    for (const [index, tile] of tiles.entries()) {
      tile.x.set(places[index].x)
      tile.y.set(places[index].y)
      tile.rotate.set(0)
      tile.opacity.set(1)
    }
    cancelAnimationFrame(physics.current)
    physics.current = requestAnimationFrame(step)
  }

  const finish = (next: boolean[]) => {
    if (next.some(Boolean)) return
    setTidied('1')
    playOpenRun()
    if (reducedMotion()) return
    void animate(weight, 600, {
      ...bouncy,
      onComplete: () => void animate(weight, 400, bouncy),
    })
  }

  const flyHome = (index: number, delay = 0) => {
    cancelAnimationFrame(physics.current)
    const home = measureHomes()[index]
    const tile = tiles[index]
    const land = () => {
      play('tap', { emphasis: 'subtle' })
      const next = outNow.current.map((each, at) => (at === index ? false : each))
      setOut(next)
      finish(next)
    }
    if (reducedMotion()) {
      setTimeout(land, delay * 1000)
      return
    }
    const smooth = { ...toMotion(swiftui.smooth), delay }
    void animate(tile.x, home.x, smooth)
    void animate(tile.rotate, 0, smooth)
    void animate(tile.y, home.y, { ...smooth, onComplete: land })
  }

  const onWord = () => {
    if (!spilled) spill()
    // Enter again tidies it for you, the letters flying home in turn.
    else
      out.forEach((isOut, index) => {
        if (isOut) flyHome(index, index * 0.09)
      })
  }

  // Dragging a letter carries it; letting go flies it home.
  const drag = useRef<{ id: number; index: number; dx: number; dy: number; moved: number } | null>(
    null,
  )

  return (
    <div ref={root} className="relative pb-12">
      <div ref={paragraph}>
        <Lead>
          {around(aboutCopy.intro, 'messy')[0]}
          <button
            type="button"
            aria-label={spilled ? 'messy, spilled: tidy it up' : 'messy'}
            onClick={onWord}
            className="relative inline-block cursor-pointer rounded-sm align-baseline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
          >
            <motion.span
              aria-hidden="true"
              className="relative inline-block"
              style={{ fontVariationSettings: settings }}
            >
              {'messy'.split('').map((char, index) => (
                <span
                  key={index}
                  ref={(element) => {
                    slots.current[index] = element
                  }}
                  className={cn('inline-block', out[index] && 'invisible')}
                  style={
                    index === 3 && !tidied ? { rotate: '1.5deg', translate: '0 0.03em' } : undefined
                  }
                >
                  {char}
                </span>
              ))}
              {/* The empty slot: a dashed outline the word's width, and a note above it. */}
              <span
                className={cn(
                  'pointer-events-none absolute inset-x-[-3px] top-[0.42em] bottom-[0.3em] rounded-[4px] border border-dashed border-neutral-300 transition-opacity duration-300 dark:border-neutral-700',
                  spilled ? 'opacity-100' : 'opacity-0',
                )}
              />
            </motion.span>
            {spilled && <TidyHint />}
          </button>
          {around(aboutCopy.intro, 'messy')[1]}
        </Lead>
      </div>
      {tiles.map((tile, index) =>
        out[index] ? (
          <motion.span
            key={index}
            aria-hidden="true"
            className="absolute top-0 left-0 cursor-grab touch-none text-neutral-900 select-none active:cursor-grabbing dark:text-neutral-100"
            style={{ x: tile.x, y: tile.y, rotate: tile.rotate, opacity: tile.opacity }}
            onPointerDown={(event) => {
              cancelAnimationFrame(physics.current)
              event.currentTarget.setPointerCapture(event.pointerId)
              drag.current = {
                id: event.pointerId,
                index,
                dx: event.clientX - tile.x.get(),
                dy: event.clientY - tile.y.get(),
                moved: 0,
              }
            }}
            onPointerMove={(event) => {
              const current = drag.current
              if (!current || current.id !== event.pointerId) return
              const x = event.clientX - current.dx
              const y = event.clientY - current.dy
              current.moved += Math.hypot(x - tile.x.get(), y - tile.y.get())
              tile.x.set(x)
              tile.y.set(y)
            }}
            onPointerUp={(event) => {
              const current = drag.current
              if (!current || current.id !== event.pointerId) return
              drag.current = null
              flyHome(index)
            }}
          >
            <span className="inline-block leading-[1.8]">{'messy'[index]}</span>
          </motion.span>
        ) : null,
      )}
      <ChipRow>
        {tidied && (
          <Chip
            onClick={() => {
              setTidied(null)
              setOut([false, false, false, false, false])
            }}
          >
            Reset
          </Chip>
        )}
      </ChipRow>
    </div>
  )
}

function TidyHint() {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const hint = ref.current
    if (!hint || reducedMotion()) return
    const animation = writeIn(hint, { delay: 650, duration: 450 })
    return () => animation.cancel()
  }, [])
  return (
    <span
      ref={ref}
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute bottom-[calc(100%-0.5em)] left-1/2 -translate-x-1/2 text-[0.85em] leading-none whitespace-nowrap',
        handFont,
        hintInk,
      )}
      style={{ rotate: '-4deg' }}
    >
      tidy up?
    </span>
  )
}

// =============================================================================================

export const concepts: InlineConcept[] = [
  {
    id: 'ink-messy-tidies',
    name: 'Messy, then tidy',
    lens: 'Motion',
    note: '“messy” lands with its letters askew and tidies itself, one letter at a time. Sweep the pointer across it to mess it up (faster is messier); click it to scramble it again.',
    Demo: MessyTidies,
  },
  {
    id: 'ink-wow-pop',
    name: '“wow”, popped',
    lens: 'Motion',
    note: 'The last beat: “wow” pops in letter by letter, a touch heavier, and a soft colour shimmer turns through it once. Hover to bob it; click for the pop again and a little burst of stars.',
    Demo: WowPop,
  },
  {
    id: 'ink-letters-shove',
    name: 'Letters to play with',
    lens: 'Motion',
    note: 'Brush the pointer through “playing around” and the letters get shoved and spring back. Click a letter to flick it into a spin; flick all thirteen and the phrase hops together.',
    Demo: LettersShove,
  },
  {
    id: 'ink-letters-on-rod',
    name: 'Letters hanging from the blind’s rod',
    lens: 'Wildcards',
    note: 'The letters of “messy” hang from the same rod as the blind wand (here a stand-in, right). Grab and swing the rod, or use the arrow keys on it, and the word jostles a beat behind; it ticks like the wand’s gears.',
    Demo: LettersOnRod,
  },
  {
    id: 'ink-tidy-game',
    name: 'Tidy the messy world',
    lens: 'Wildcards',
    note: 'Its second “s” sits a touch crooked. Click “messy” and its letters spill onto the floor; drag or click each one home (Enter again tidies it for you). It stays tidied for the session.',
    credits: 'Caveat (OFL).',
    Demo: TidyGame,
  },
]
