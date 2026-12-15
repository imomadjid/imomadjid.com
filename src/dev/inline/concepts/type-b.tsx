import { play } from 'cuelume'
import {
  animate,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'motion/react'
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

const FAST = 'fast-paced'
const LEAN_LIMIT = 14
const dash = springOf(spring(0.24))
const chase = springOf(swiftui.interactive)
const brake = springOf(swiftui.snappy)
const DASH_STAGGER = 0.025

/** The lean the pointer adds to each letter, over the lean the word rests at. */
function createHurry(count: number) {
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

const fastTones = tw(
  '[--fast-a:#ff6a00] [--fast-b:#f0124a] dark:[--fast-a:#ff8a1f] dark:[--fast-b:#ff3d6e]',
)
// Each streak: how high it runs (em above the line's foot), how often it passes (s), when it
// first does, and where along the word it rests when nothing moves (%).
const streaks = [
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
// "Imo", entering as Dia's text does: a band of colour crosses the name and leaves it written, in
// colours that keep flowing through it.

/** Half the band's width, as a share of the name's: wider than Dia's 17, for a three-letter word. */
const BAND = 30
const bandColours = [
  'var(--dia-1)',
  'var(--dia-2)',
  'var(--dia-3)',
  'var(--dia-glare)',
  'var(--dia-4)',
]
const clear = 'linear-gradient(transparent, transparent)'
/** The band at `position` along the name: Dia's five colours, and nothing either side. */
const bandAt = (position: number) => {
  const [from, to] = [position - BAND, position + BAND]
  if (from >= 100) return clear
  const stops = bandColours.map(
    (colour, index) =>
      `${colour} ${(from + (index / (bandColours.length - 1)) * (to - from)).toFixed(2)}%`,
  )
  return `linear-gradient(90deg, transparent ${from.toFixed(2)}%, ${stops.join(', ')}, transparent ${to.toFixed(2)}%)`
}
/** What the band has written so far: everything up to its leading edge. */
const writtenAt = (position: number) => {
  const to = position + BAND
  return to >= 100
    ? 'none'
    : `linear-gradient(90deg, #000 ${to.toFixed(2)}%, transparent ${to.toFixed(2)}%)`
}
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)

const diaTones = tw(
  '[--dia-1:#b547b1] [--dia-2:#f2330f] [--dia-3:#f59700] [--dia-4:#0358f7] [--dia-glare:#c9c9ff] [--dia-tile:8em] dark:[--dia-1:#dc8bd9] dark:[--dia-2:#ff5a36] dark:[--dia-3:#ffb81f] dark:[--dia-4:#4a8cff] dark:[--dia-glare:#e1e1fe]',
)
// The colours it rests in: out from blue through orchid and red to amber and back the same way,
// so no two that would mix to grey (amber and blue) ever meet, and the tile repeats unseen.
const diaRest =
  'linear-gradient(90deg, var(--dia-4), var(--dia-1), var(--dia-2), var(--dia-3), var(--dia-2), var(--dia-1), var(--dia-4))'

function DiaName() {
  const reduced = useReducedMotion()
  const canHover = useCanHover()
  const name = useRef<HTMLSpanElement>(null)
  const ink = useRef<HTMLSpanElement>(null)
  const live = useLive(name)
  const [hot, setHot] = useState(false)
  const sweep = useMotionValue(-BAND)
  const band = useTransform(sweep, bandAt)
  const written = useTransform(sweep, writtenAt)
  const backgroundImage = useMotionTemplate`${band}, ${diaRest}`
  const heavier = useSpringTransition(swiftui.snappy, 'font-variation-settings')

  // With reduced motion the name is simply written, in its colours.
  useEffect(() => {
    if (reduced) {
      sweep.set(100 + BAND)
      return
    }
    const controls = animate(sweep, 100 + BAND, { duration: 1.2, delay: 0.3, ease: easeInOutCubic })
    return () => controls.stop()
  }, [reduced, sweep])

  // Hover hurries the colours along and puts weight on the name; it doesn't run the band again.
  const hurry = (on: boolean) => {
    if (reduced) return
    setHot(on)
    for (const each of ink.current?.getAnimations() ?? []) each.updatePlaybackRate(on ? 5 : 1)
  }

  return (
    <Lead>
      Hey, I’m{' '}
      <span
        ref={name}
        className={cn('relative inline-block whitespace-nowrap', diaTones)}
        style={playing(live)}
        onPointerEnter={(event) => {
          if (canHover && event.pointerType === 'mouse') hurry(true)
        }}
        onPointerLeave={() => hurry(false)}
      >
        {/* The name's box at its resting weight. */}
        <span
          aria-hidden="true"
          className="invisible"
          style={{ fontVariationSettings: axes({ wght: 640 }) }}
        >
          Imo
        </span>
        {/* Laid over that box and centred on it, so the weight hover adds widens nothing. */}
        <motion.span
          ref={ink}
          className="type-b-dia absolute top-0 left-1/2 -translate-x-1/2 bg-clip-text text-transparent motion-reduce:transition-none!"
          style={{
            backgroundImage,
            maskImage: written,
            WebkitMaskImage: written,
            fontVariationSettings: axes({ wght: hot ? 800 : 640 }),
            transition: heavier,
          }}
        >
          Imo
        </motion.span>
      </span>
      {aboutCopy.intro.slice('Hey, I’m Imo'.length)}
    </Lead>
  )
}

// ---------------------------------------------------------------------------------------------
// Steve Jobs, in Apple's old serif: his glasses lead his name, the six colours run under it, and
// his phrase is set as the name is.

export const serifRegular = {
  style: 'normal',
  weight: '400',
  display: 'swap',
} satisfies FontFaceDescriptors
export const serifItalic = {
  style: 'italic',
  weight: '400',
  display: 'swap',
} satisfies FontFaceDescriptors
// The visual scout's setting of Instrument Serif beside Allo, so the x-heights agree.
export const serif = {
  fontFamily: "'Type B Serif', 'Instrument Serif', serif",
  fontSize: '1.24em',
  lineHeight: 1,
} as const
const TIGHT = '-0.022em'
const LOOSE = '0.012em'
/** Apple's six colours, in the order the old logo stacks them. */
const sixColours = ['#61bb46', '#fdb827', '#f5821f', '#e03a3e', '#963d97', '#009ddc']
const lensTones = tw(
  '[--lens-rim:rgb(52_96_160/0.6)] [--lens-top:rgb(140_190_255/0.16)] [--lens:rgb(80_150_245/0.4)] dark:[--lens-rim:rgb(200_222_255/0.75)] dark:[--lens-top:rgb(215_232_255/0.22)] dark:[--lens:rgb(150_198_255/0.5)]',
)

const [academyLead] = split(aboutCopy.academy, 'It was what')
const wordings = {
  'Would call': aboutCopy.academy.slice(academyLead.length),
  'Had a phrase':
    'Steve Jobs had a phrase for it, “insanely great”: nothing else I’ve known in Indonesia comes close, and it felt a little like being at Apple Park.',
  'As he’d say':
    'It was great in the way you’d expect of Apple, “insanely great,” as Steve Jobs would say: unlike anything else I’ve known in Indonesia, and a little like being at Apple Park.',
} as const
type Wording = keyof typeof wordings
// SAFETY: the keys of a literal object, in the order it lists them.
const wordingNames = Object.keys(wordings) as Wording[]

export function SteveName({ landed }: { landed: boolean }) {
  const reduced = useReducedMotion()
  const canHover = useCanHover()
  const root = useRef<HTMLSpanElement>(null)
  const live = useLive(root)
  const [hot, setHot] = useState(false)
  const tighten = useSpringTransition(swiftui.smooth, 'letter-spacing')
  const draw = useSpringTransition(swiftui.smooth, 'transform')
  const thicken = useSpringTransition(swiftui.bouncy, 'scale')

  return (
    <span
      ref={root}
      className={cn(
        'relative inline-block whitespace-nowrap text-neutral-900 dark:text-neutral-100',
        lensTones,
      )}
      style={playing(live)}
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
        <SteveGlasses className="inline-block align-[-0.07em]" />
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
  const [wording, setWording] = useState<Wording>('Would call')
  const [landed, setLanded] = useState(false)

  // With reduced motion the glasses, the tight setting and the colours are there at once.
  useEffect(() => {
    const timer = window.setTimeout(() => setLanded(true), reduced ? 0 : LAND_AT)
    return () => window.clearTimeout(timer)
  }, [reduced])

  return (
    <div>
      <Para>
        {academyLead}
        {wordings[wording].split(/(Steve Jobs|“insanely great,?”)/).map((part) =>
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
      <ChoiceChips label="Wording" options={wordingNames} value={wording} onChange={setWording} />
    </div>
  )
}

export const concepts: InlineConcept[] = [
  {
    id: 'type-honk-wow',
    name: '“wow.” inflates',
    lens: 'Type play',
    note: '“wow” is a glossy balloon made of Allo’s own letters at their heaviest, bobbing a little on the line. As the paragraph lands it fills out of the plain word. Hover squeezes it. Click (or Enter) pumps it up, three pumps at most, and the extra air seeps back out; a fourth pump lets it all out, down to the paragraph’s own “wow”, and it fills itself again. Chips change the balloon’s colour.',
    changed:
      'No second typeface: Honk is gone, and the balloon is Allo at 900 with an inflating filter, so the plain word swells into it without changing shape. It is inflated at rest now, in colour, and the line keeps the balloon’s box from the start.',
    credits:
      'The inflating filter follows the visual scout’s InflateFilters (blur, threshold, lighting), with every stage tied to one value.',
    Demo: InflatedWow,
  },
  {
    id: 'type-fungal-messy',
    name: 'Mycelium on “messy”',
    lens: 'Type play',
    note: '“messy” has gone off: it is set in Fungal, moss green, its mould breathing in and out, and three small mushrooms have come up out of its letters and sway. Hover and the mould takes the word over: the filaments run, the mushrooms grow and three more sprout; leave and it recedes. A click, a tap or Enter keeps it overgrown, and the next lets it go.',
    changed:
      'Mushrooms grow out of the letters (a fly agaric, a bolete and a bell cap, drawn for this), and the word is mouldy and green at rest instead of faintly fuzzy. The Climate Crisis variant is dropped.',
    credits:
      'Fungal by Hjalmar Nordwall (Bitstream Vera licence), self-hosted. The mushrooms are original drawings.',
    Demo: FungalMessy,
  },
  {
    id: 'type-fast-paced',
    name: 'Fast-paced, never still',
    lens: 'Type play',
    note: '“fast-paced” is always running: it leans forward in orange running to hot pink, each letter trailing a smear, a stride passes through the letters one after another, and thin streaks race back through the word, cutting it as they pass. Sweep the pointer across it and the letters lean further with your speed (backwards if you go against them) and fall back when you stop; a click, a tap or Enter is a burst.',
    changed:
      'It moves by itself the whole time now (lean, stride, streaks) and has colour at rest; before, it stood upright in plain ink until you swept across it. With reduced motion it holds the lean, the colour and three still streaks.',
    Demo: FastPaced,
  },
  {
    id: 'type-name-sweep',
    name: '“Imo”, entering as Dia’s text does',
    lens: 'Motion',
    note: '“Imo” is written in by a band of colour that crosses it once, as on sanyam.sh (orchid, red, amber, a glare, blue), and what the band leaves is the name at weight 640 in those colours, which keep flowing through it slowly. Hover puts weight on the name and hurries the colours; it doesn’t run the band again.',
    changed:
      'Rebuilt as the Dia-style entrance: the light sweep, the face chips and the asleep preview are gone. The name stays in the band’s colours afterwards, so it isn’t plain text once the entrance is over.',
    credits:
      'The sweep is ported from Dia text (iconiqui.com/texts/dia-text), as sanyam.sh uses it: same colours, easing and 1.2 s crossing, with a wider band for a three-letter word.',
    Demo: DiaName,
  },
  {
    id: 'type-steve-1984',
    name: 'Steve Jobs, in Apple’s old serif',
    lens: 'Type play',
    note: 'Steve’s round rimless glasses lead his name, light crossing their lenses now and then; the name and his phrase are set in Instrument Serif, the open face nearest Apple Garamond, the name over Apple’s six colours. As the paragraph lands the glasses drop onto the line, the name pulls tight as the old ads set it, and the colours draw in. Hover pushes the glasses up and thickens the colours. Chips try three wordings of the sentence.',
    changed:
      'Glasses before the name, the upright serif in place of the italic, the six colours under it, and “insanely great” set the same way. The caption bubble is gone. The sentence is the new copy, with two more wordings on chips.',
    needs:
      'Which wording to use. All three say the same confirmed things (insanely great, unlike anything else in Indonesia, a little like Apple Park); “nothing else comes close” in the second is a stronger way of putting it.',
    credits:
      'Instrument Serif by Rodrigo Fuenzalida and Jordan Egstad (OFL), self-hosted. The glasses follow the visual scout’s RoundGlasses. The six colours are the old Apple logo’s, as plain bands; no Apple artwork is used.',
    Demo: SteveSerif,
  },
]
