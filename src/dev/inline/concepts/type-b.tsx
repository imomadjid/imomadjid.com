import { play } from 'cuelume'
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import type { Transition } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

import { springOf, stepSprings } from '#/lib/flight-springs'
import type { Spring } from '#/lib/flight-springs'
import { spring, swiftui, toMotion } from '#/lib/transition'
import { tw } from '#/lib/tw'
import { cn } from '#/lib/utils'

import { Lead, Para, aboutCopy, labAsset, useFontFace } from '../kit'
import type { InlineConcept } from '../kit'
import { playing, useLive } from '../type/b-ambient'
import { SteveGlasses } from '../type/b-glasses'
import { InflatedWord } from '../type/b-inflate'
import { Mushroom } from '../type/b-mushrooms'
import type { MushroomKind } from '../type/b-mushrooms'
import {
  ChoiceChips,
  LAND_AT,
  axes,
  cssVars,
  lettersOf,
  useCanHover,
  useSpringTransition,
} from '../type/shared'

import '../type/type-b.css'

const split = (text: string, phrase: string) => {
  const at = text.indexOf(phrase)
  return [text.slice(0, at), text.slice(at + phrase.length)] as const
}

// ---------------------------------------------------------------------------------------------
// "wow." inflates: Allo's own letters at its heaviest, blown up into a glossy balloon.

const balloons = ['Pink', 'Blue', 'Yellow'] as const
type Balloon = (typeof balloons)[number]
const balloonTone = {
  Blue: tw('[--balloon:#1f6bff] dark:[--balloon:#2f7bff]'),
  Pink: tw('[--balloon:#ff2d78] dark:[--balloon:#ff4a8d]'),
  Yellow: tw('[--balloon:#ffae00] dark:[--balloon:#ffc321]'),
} satisfies Record<Balloon, string>
/** How many pumps it takes on top of full; the next one lets it all out. */
const PUMPS = 3
// Air let into a balloon overshoots and settles; air let out has no spring in it.
const fill = toMotion(spring(0.9, 0.3))
const pumped = toMotion(spring(0.35, 0.35))
const seep = toMotion(spring(1.2))
const letOut: Transition = { duration: 0.45, ease: [0.3, 0, 0.6, 1] }

function InflatedWow() {
  const reduced = useReducedMotion()
  const canHover = useCanHover()
  const button = useRef<HTMLButtonElement>(null)
  const live = useLive(button)
  const [balloon, setBalloon] = useState<Balloon>('Pink')
  const air = useMotionValue(0)
  const squeeze = useMotionValue(0)
  const scaleX = useTransform(squeeze, (value) => 1 + 0.09 * value)
  const scaleY = useTransform(squeeze, (value) => 1 - 0.1 * value)
  const state = useRef({ level: 0, out: false, timer: 0 })

  const blow = (to: number, transition: Transition) => {
    if (reduced) air.set(to)
    else void animate(air, to, transition)
  }

  // It fills as the paragraph lands, out of the paragraph's own "wow"; with reduced motion it is
  // simply full. (Set here, not in the first render, which the server's has to match.)
  useEffect(() => {
    if (reduced) {
      air.set(1)
      return
    }
    const held = state.current
    const timer = window.setTimeout(() => void animate(air, 1, fill), LAND_AT)
    return () => {
      window.clearTimeout(timer)
      window.clearTimeout(held.timer)
      air.stop()
    }
  }, [air, reduced])

  // Every press is one move of one value, so pressing fast only moves its target.
  const pump = () => {
    const held = state.current
    if (held.out) return
    window.clearTimeout(held.timer)
    if (held.level < PUMPS) {
      held.level += 1
      blow(1 + 0.13 * held.level, pumped)
      play('tap', { emphasis: 'subtle' })
      // Left alone, the extra air seeps out.
      held.timer = window.setTimeout(() => {
        held.level = 0
        blow(1, seep)
      }, 1800)
      return
    }
    // One pump too many lets it all out, down to the paragraph's own word; it fills itself again.
    held.out = true
    held.level = 0
    blow(0, letOut)
    play('close', { emphasis: 'subtle' })
    held.timer = window.setTimeout(() => {
      blow(1, fill)
      held.timer = window.setTimeout(() => {
        held.out = false
      }, 500)
    }, 1300)
  }

  const [before, after] = split(aboutCopy.taste, 'wow')
  return (
    <div>
      <Para>
        {before}
        <button
          ref={button}
          type="button"
          className={cn(
            'relative z-10 inline-block cursor-pointer rounded-md align-baseline outline-offset-4 focus-visible:outline-2 focus-visible:outline-focus-ring',
            balloonTone[balloon],
          )}
          style={playing(live)}
          onPointerEnter={(event) => {
            if (!reduced && canHover && event.pointerType === 'mouse')
              void animate(squeeze, 1, toMotion(swiftui.bouncy))
          }}
          onPointerLeave={() => {
            if (!reduced) void animate(squeeze, 0, toMotion(swiftui.bouncy))
          }}
          onClick={pump}
        >
          <span className="sr-only">wow</span>
          {/* Hover squeezes it, as a hand would; by itself it bobs. */}
          <motion.span className="inline-block origin-[50%_75%]" style={{ scaleX, scaleY }}>
            <span className="type-b-bob inline-block">
              <InflatedWord text="wow" air={air} />
            </span>
          </motion.span>
        </button>
        {after}
      </Para>
      <ChoiceChips label="Balloon" options={balloons} value={balloon} onChange={setBalloon} />
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// Mycelium on "messy": Fungal's grow axis sprouts filaments off the stems, and mushrooms come up.

const fungal = { display: 'swap' } satisfies FontFaceDescriptors

type Sprout = {
  kind: MushroomKind
  /** Its foot, in em from the word's left edge. */
  x: number
  /** Its height in em. */
  size: number
  /** The way it leans, in degrees. */
  lean: number
  /** Comes up only once the mould has taken over. */
  wild?: boolean
  /** Its sway's period in seconds. */
  sway: number
}
// Fungal's "messy" is 3.22em wide: m to 0.97, e to 1.59, s to 2.11, s to 2.63, y to 3.22.
const sprouts: Sprout[] = [
  { kind: 'agaric', x: 0.3, size: 0.82, lean: -9, sway: 5.2 },
  { kind: 'bell', x: 1.86, size: 0.6, lean: 6, sway: 4.4 },
  { kind: 'bolete', x: 3.02, size: 0.7, lean: 13, sway: 6.1 },
  { kind: 'bell', x: 0.72, size: 0.46, lean: 10, sway: 4.8, wild: true },
  { kind: 'agaric', x: 1.29, size: 0.54, lean: -5, sway: 5.6, wild: true },
  { kind: 'bolete', x: 2.39, size: 0.48, lean: -11, sway: 5, wild: true },
]
/** Where the mushrooms' feet are, in em above the baseline: just inside the letters' tops. */
const FOOT = 0.47
const CREPT = 330
const OVERGROWN = 900
// Growth has no momentum: it eases out, slower coming than going.
const creep: Transition = { duration: 1.6, ease: [0.2, 0.7, 0.3, 1] }
const overgrow: Transition = { duration: 1.2, ease: [0.2, 0.7, 0.3, 1] }

function FungalMessy() {
  useFontFace('Fungal', labAsset('fonts/fungal-vf.woff2'), fungal)
  const reduced = useReducedMotion()
  const canHover = useCanHover()
  const button = useRef<HTMLButtonElement>(null)
  const live = useLive(button)
  const [landed, setLanded] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [kept, setKept] = useState(false)
  const stage = !landed ? 'bare' : hovered || kept ? 'over' : 'crept'
  const grow = useMotionValue(0)
  const settings = useTransform(grow, (value) => axes({ grow: value, THCK: 300 }))

  // With reduced motion it is there at once, mushrooms and all.
  useEffect(() => {
    const timer = window.setTimeout(() => setLanded(true), reduced ? 0 : LAND_AT)
    return () => window.clearTimeout(timer)
  }, [reduced])

  // The mould: it creeps in, then breathes a little by itself, and takes the word over on hover.
  useEffect(() => {
    if (stage === 'bare') return
    const to = stage === 'over' ? OVERGROWN : CREPT
    if (reduced) {
      grow.set(to)
      return
    }
    let breathing: { stop: () => void } | undefined
    let stopped = false
    const first = animate(grow, to, stage === 'over' ? overgrow : creep)
    if (stage === 'crept' && live)
      void first.then(() => {
        if (stopped) return
        breathing = animate(grow, [CREPT, CREPT + 130], {
          duration: 4.2,
          ease: 'easeInOut',
          repeat: Infinity,
          repeatType: 'mirror',
        })
      })
    return () => {
      stopped = true
      first.stop()
      breathing?.stop()
    }
  }, [grow, live, reduced, stage])

  const [before, after] = split(aboutCopy.intro, 'messy')
  return (
    <Lead>
      {before}
      <button
        ref={button}
        type="button"
        aria-pressed={kept}
        className="relative isolate inline cursor-default rounded-sm text-[oklch(0.5_0.14_150)] outline-offset-4 select-none [-webkit-touch-callout:none] focus-visible:outline-2 focus-visible:outline-focus-ring dark:text-[oklch(0.84_0.17_150)]"
        style={playing(live)}
        onPointerEnter={(event) => {
          if (canHover && event.pointerType === 'mouse') setHovered(true)
        }}
        onPointerLeave={() => setHovered(false)}
        // A click, a tap or Enter keeps it overgrown, and the next lets it recede.
        onClick={() => setKept(!kept)}
      >
        {/* Sits on the baseline at the word's left edge; the mushrooms are placed from it, behind
            the letters, so each comes up out of the top of one. */}
        <span aria-hidden="true" className="relative -z-10 inline-block h-0 w-0 align-baseline">
          {sprouts.map((sprout, index) => {
            const up = sprout.wild ? stage === 'over' : stage !== 'bare'
            return (
              <motion.span
                key={sprout.x}
                className="absolute block h-0 w-0 origin-bottom"
                style={{ left: `${sprout.x}em`, bottom: `${FOOT}em` }}
                initial={false}
                animate={{ scale: !up ? 0 : stage === 'over' && !sprout.wild ? 1.22 : 1 }}
                transition={
                  reduced
                    ? { duration: 0 }
                    : { ...toMotion(swiftui.bouncy), delay: up ? 0.25 + index * 0.11 : 0 }
                }
              >
                <span
                  className="type-b-sway absolute bottom-0 left-0 block h-0 w-0"
                  style={cssVars({ '--lean': `${sprout.lean}deg`, '--sway': `${sprout.sway}s` })}
                >
                  <Mushroom kind={sprout.kind} height={sprout.size} />
                </span>
              </motion.span>
            )
          })}
        </span>
        <motion.span
          style={{
            fontFamily: "'Fungal', sans-serif",
            // Fungal is drawn on Bitstream Vera, whose x-height (0.547) is Allo's already.
            fontVariationSettings: settings,
          }}
        >
          messy
        </motion.span>
      </button>
      {after}
    </Lead>
  )
}

// ---------------------------------------------------------------------------------------------
// Fast-paced, never still: the word leans into a run, a stride passing through its letters and
// streaks racing back through them; the pointer's speed leans it further.

export const FAST = 'fast-paced'
const LEAN_LIMIT = 14
const dash = springOf(spring(0.24))
const chase = springOf(swiftui.interactive)
const brake = springOf(swiftui.snappy)
const DASH_STAGGER = 0.025

/** The lean the pointer adds to each letter, over the lean the word rests at. */
export function createHurry(count: number) {
  const letters: (HTMLSpanElement | null)[] = []
  const state = {
    values: Array.from({ length: count }, () => 0),
    velocities: Array.from({ length: count }, () => 0),
  }
  // The lean asked for over time, in order, so each letter can follow it a beat behind the one
  // before, and a dash runs through the word.
  let history: { at: number; lean: number; spring: Spring }[] = []
  let frame = 0
  let last = 0
  let settledSince = 0

  const ask = (lean: number, spring: Spring, at = performance.now()) => {
    const now = performance.now()
    // Asks every letter has passed are done with, but for the newest of them, which still holds.
    const reach = now - count * DASH_STAGGER * 1000
    const held = history.filter((each) => each.at <= reach).at(-1)
    history = history.filter((each) => each.at > reach)
    if (held) history.unshift(held)
    const index = history.findIndex((each) => each.at > at)
    history.splice(index === -1 ? history.length : index, 0, { at, lean, spring })
    wake()
  }
  const askedAt = (at: number) => {
    let asked = history[0]
    for (const each of history) if (each.at <= at) asked = each
    return asked ?? { at: 0, lean: 0, spring: brake }
  }

  const paint = () => {
    for (const [index, el] of letters.entries()) {
      if (!el) continue
      const lean = state.values[index] ?? 0
      const amount = Math.min(1, Math.abs(lean) / 10)
      if (amount < 0.01) {
        el.style.transform = ''
        el.style.fontVariationSettings = ''
        el.style.letterSpacing = ''
        el.style.textShadow = ''
        continue
      }
      // Leaning right is skewing the tops forward; the smear trails behind the way it goes.
      const behind = lean > 0 ? -1 : 1
      el.style.transform = `skewX(${-lean}deg)`
      el.style.fontVariationSettings = axes({ wght: 650 + 150 * amount })
      el.style.letterSpacing = `${-0.04 * amount}em`
      el.style.textShadow = `${(0.07 + 0.08 * amount) * behind}em 0 0 color-mix(in srgb, currentColor ${26 + 10 * amount}%, transparent), ${(0.15 + 0.18 * amount) * behind}em 0 0 color-mix(in srgb, currentColor ${11 + 10 * amount}%, transparent)`
    }
  }

  function tick(now: number) {
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60)
    last = now
    const asks = state.values.map((_, index) => askedAt(now - index * DASH_STAGGER * 1000))
    const settled = stepSprings(
      state,
      asks.map((each) => each.lean),
      asks.map((each) => each.spring),
      asks.map(() => 0.02),
      dt,
    )
    paint()
    const newest = history.at(-1)
    if (settled && (!newest || now - newest.at > count * DASH_STAGGER * 1000 + 50)) {
      if (!settledSince) settledSince = now
      if (now - settledSince > 100) {
        frame = 0
        last = 0
        settledSince = 0
        return
      }
    } else settledSince = 0
    frame = requestAnimationFrame(tick)
  }
  const wake = () => {
    if (!frame) frame = requestAnimationFrame(tick)
  }

  return {
    letters,
    /** A burst: lean in, hold a beat, then back to the resting lean. */
    dash() {
      const now = performance.now()
      // A burst already running is the burst: pressing fast doesn't queue more.
      if (history.some((each) => each.at > now)) return
      ask(10, dash, now)
      ask(0, dash, now + 160)
    },
    lean(lean: number) {
      ask(Math.max(-LEAN_LIMIT, Math.min(LEAN_LIMIT, lean)), chase)
    },
    release() {
      ask(0, brake)
    },
    stop() {
      cancelAnimationFrame(frame)
      frame = 0
    },
  }
}

export const fastTones = tw(
  '[--fast-a:#ff6a00] [--fast-b:#f0124a] dark:[--fast-a:#ff8a1f] dark:[--fast-b:#ff3d6e]',
)
// Each streak: how high it runs (em above the line's foot), how often it passes (s), when it
// first does, and where along the word it rests when nothing moves (%).
export const streaks = [
  { bottom: 0.66, every: 1.9, wait: -0.4, still: 2 },
  { bottom: 0.83, every: 2.7, wait: -1.6, still: 70 },
  { bottom: 0.99, every: 2.3, wait: -0.9, still: 34 },
]

function FastPaced() {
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

  const [before, after] = split(aboutCopy.intro, FAST)
  return (
    <Lead>
      {before}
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
      {after}
    </Lead>
  )
}

// ---------------------------------------------------------------------------------------------
// Steve Jobs, in Apple's old serif: his glasses, as a line icon, lead his name, the six colours
// run under it, and his phrase is set as the name is.

const serifRegular = {
  style: 'normal',
  weight: '400',
  display: 'swap',
} satisfies FontFaceDescriptors
const serifItalic = {
  style: 'italic',
  weight: '400',
  display: 'swap',
} satisfies FontFaceDescriptors
// The visual scout's setting of Instrument Serif beside Allo, so the x-heights agree.
const serif = {
  fontFamily: "'Type B Serif', 'Instrument Serif', serif",
  fontSize: '1.24em',
  lineHeight: 1,
} as const
const TIGHT = '-0.022em'
const LOOSE = '0.012em'
/** Apple's six colours, in the order the old logo stacks them. */
const sixColours = ['#61bb46', '#fdb827', '#f5821f', '#e03a3e', '#963d97', '#009ddc']
// The sentence around his name and around his phrase, which keeps its quotation marks and the
// full stop inside them.
const steveParts = aboutCopy.academy.split(/(Steve Jobs|“insanely great.”)/)

export function SteveName({ landed }: { landed: boolean }) {
  const reduced = useReducedMotion()
  const canHover = useCanHover()
  const [hot, setHot] = useState(false)
  const tighten = useSpringTransition(swiftui.smooth, 'letter-spacing')
  const draw = useSpringTransition(swiftui.smooth, 'transform')
  const thicken = useSpringTransition(swiftui.bouncy, 'scale')

  return (
    <span
      className="relative inline-block whitespace-nowrap text-neutral-900 dark:text-neutral-100"
      onPointerEnter={(event) => {
        if (!reduced && canHover && event.pointerType === 'mouse') setHot(true)
      }}
      onPointerLeave={() => setHot(false)}
    >
      {/* The glasses are let go onto the line; hover pushes them up the nose. */}
      <motion.span
        aria-hidden="true"
        className="mr-[0.26em] inline-block origin-[80%_60%]"
        initial={false}
        animate={
          landed
            ? { opacity: 1, y: hot ? '-0.1em' : '0em', rotate: hot ? -7 : 0 }
            : { opacity: 0, y: '-0.45em', rotate: -10 }
        }
        transition={reduced ? { duration: 0 } : toMotion(swiftui.bouncy)}
      >
        <SteveGlasses className="inline-block align-[-0.108em]" />
      </motion.span>
      <span className="relative isolate inline-block" style={serif}>
        {/* The name's box set tight, as it ends up. */}
        <span aria-hidden="true" className="invisible" style={{ letterSpacing: TIGHT }}>
          Steve Jobs
        </span>
        {/* Laid over that box and centred on it: set loose, it reaches a little past both ends
            and pulls in, and nothing beside it moves. */}
        <span
          className="absolute inset-0 flex justify-center motion-reduce:transition-none!"
          style={{ letterSpacing: landed ? TIGHT : LOOSE, transition: tighten }}
        >
          Steve Jobs
        </span>
        {/* Behind the name, so the J's tail crosses the colours as it would an underline. Each
            band reaches a little under the next, so no seam shows between them. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-[-0.03em] -z-10 flex h-[0.1em]"
        >
          {sixColours.map((colour, index) => (
            <span
              key={colour}
              className="flex-1 origin-top-left first:rounded-l-full last:rounded-r-full motion-reduce:transition-none!"
              style={{
                backgroundColor: colour,
                // Drawn in along the name as it lands; thickened by hover, band after band.
                transform: `scaleX(${!landed ? 0 : index < sixColours.length - 1 ? 1.1 : 1})`,
                scale: `1 ${hot ? 2 : 1}`,
                transition: `${draw} ${(0.1 + 0.05 * index).toFixed(2)}s, ${thicken} ${(0.03 * index).toFixed(2)}s`,
              }}
            />
          ))}
        </span>
      </span>
    </span>
  )
}

function SteveSerif() {
  useFontFace('Type B Serif', labAsset('fonts/instrument-serif-regular.woff2'), serifRegular)
  useFontFace('Type B Serif', labAsset('fonts/instrument-serif-italic.woff2'), serifItalic)
  const reduced = useReducedMotion()
  const [landed, setLanded] = useState(false)

  // With reduced motion the glasses, the tight setting and the colours are there at once.
  useEffect(() => {
    const timer = window.setTimeout(() => setLanded(true), reduced ? 0 : LAND_AT)
    return () => window.clearTimeout(timer)
  }, [reduced])

  return (
    <Para>
      {steveParts.map((part) =>
        part === 'Steve Jobs' ? (
          <SteveName key={part} landed={landed} />
        ) : part.startsWith('“insanely') ? (
          // His words, in the face his name is in.
          <span
            key={part}
            className="text-neutral-900 italic dark:text-neutral-100"
            style={{ ...serif, letterSpacing: '-0.012em' }}
          >
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </Para>
  )
}

export const concepts: InlineConcept[] = [
  {
    id: 'type-honk-wow',
    name: '“wow.” inflates',
    lens: 'Type play',
    note: '“wow” is a glossy balloon made of Allo’s own letters at their heaviest, bobbing a little on the line. As the paragraph lands it fills out of the plain word. Hover squeezes it. Click (or Enter) pumps it up, three pumps at most, and the extra air seeps back out; a fourth pump lets it all out, down to the paragraph’s own “wow”, and it fills itself again. Chips change the balloon’s colour.',
    credits:
      'The inflating filter follows the visual scout’s InflateFilters (blur, threshold, lighting), with every stage tied to one value.',
    Demo: InflatedWow,
  },
  {
    id: 'type-fungal-messy',
    name: 'Mycelium on “messy”',
    lens: 'Type play',
    note: '“messy” has gone off: it is set in Fungal, moss green, its mould breathing in and out, and three small mushrooms have come up out of its letters and sway. Hover and the mould takes the word over: the filaments run, the mushrooms grow and three more sprout; leave and it recedes. A click, a tap or Enter keeps it overgrown, and the next lets it go.',
    credits:
      'Fungal by Hjalmar Nordwall (Bitstream Vera licence), self-hosted. The mushrooms are original drawings.',
    Demo: FungalMessy,
  },
  {
    id: 'type-fast-paced',
    name: 'Fast-paced, never still',
    lens: 'Type play',
    note: '“fast-paced” is always running: it leans forward in orange running to hot pink, each letter trailing a smear, a stride passes through the letters one after another, and thin streaks race back through the word, cutting it as they pass. Sweep the pointer across it and the letters lean further with your speed (backwards if you go against them) and fall back when you stop; a click, a tap or Enter is a burst.',
    Demo: FastPaced,
  },
  {
    id: 'type-steve-1984',
    name: 'Steve Jobs, in Apple’s old serif',
    lens: 'Type play',
    note: 'Steve’s round glasses lead his name as a small line icon, its lenses as tall as the lowercase and standing on the baseline. The name and his phrase are set in Instrument Serif, the open face nearest Apple Garamond, the name over Apple’s six colours. As the paragraph lands the glasses drop onto the line, the name pulls tight as the old ads set it, and the colours draw in. Hover pushes the glasses up the nose and thickens the colours.',
    changed:
      'The glasses are redrawn as a line icon in Tabler’s manner (24 unit grid, 2 unit stroke, round ends, no fill) in place of the tinted lenses with their reflections and passing glint. The sentence is the new Academy copy and the wording chips are gone.',
    credits:
      'Instrument Serif by Rodrigo Fuenzalida and Jordan Egstad (OFL), self-hosted. The glasses are an original drawing, not a Tabler icon. The six colours are the old Apple logo’s, as plain bands; no Apple artwork is used.',
    Demo: SteveSerif,
  },
]
