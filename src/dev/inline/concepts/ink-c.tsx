import { play } from 'cuelume'
import { useReducedMotion } from 'motion/react'
import { useLayoutEffect, useRef, useState } from 'react'
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react'

import { cssSpring, springOf } from '#/lib/flight-springs'
import { playOpenRun, wakeSound } from '#/lib/sound'
import { spring, swiftui } from '#/lib/transition'
import { cn } from '#/lib/utils'

import {
  Glyph,
  atRest,
  createField,
  cssVars,
  kick,
  paintPose,
  poseOf,
  poseStyle,
  setPose,
  setSpeed,
  stepLetter,
  useFrames,
} from '../ink/field'
import type { Pose } from '../ink/field'
import { GlimmBox } from '../ink/glimm-box'
import type { WaveHandle } from '../ink/glimm-box'
import { around, handFont, jitter, mulberry32, useCanHover, useHand } from '../ink/pen'
import { Lead, Para, aboutCopy } from '../kit'
import type { InlineConcept } from '../kit'

// ---------------------------------------------------------------------------------------------
// A mess: where each letter rests, askew, and how it slowly drifts about that

type Sway = { amp: number; period: number; phase: number }
/** `base` and the y sway are in em; turns in degrees. */
export type Drift = { base: Pose; turn: Sway; y: Sway; weight: Sway }
export type MessOptions = {
  /** The least and most a letter leans, in degrees. */
  lean: [number, number]
  /** How far it sits above or below the line, and to either side, in em. */
  drop: number
  slide: number
  /** Its resting weights, and how much they swell. */
  weights: [number, number]
  swell: number
  /** How much it rocks (degrees) and bobs (em) as it drifts. */
  rock: number
  bob: number
}

/** A seeded mess of `count` letters. Neighbours lean opposite ways, so it never reads as italic. */
export function messOf(seed: number, count: number, options: MessOptions): Drift[] {
  const random = mulberry32(seed)
  const sway = (amp: number, slowest: number, fastest: number): Sway => ({
    amp,
    period: fastest + random() * (slowest - fastest),
    phase: random() * Math.PI * 2,
  })
  const first = random() > 0.5 ? 1 : -1
  return Array.from({ length: count }, (_, index) => ({
    base: {
      x: jitter(random) * options.slide,
      y: jitter(random) * options.drop,
      turn:
        (index % 2 === 0 ? first : -first) *
        (options.lean[0] + random() * (options.lean[1] - options.lean[0])),
      weight: options.weights[0] + random() * (options.weights[1] - options.weights[0]),
    },
    turn: sway(options.rock, 8, 5),
    y: sway(options.bob, 7, 4.5),
    weight: sway(options.swell, 9, 6),
  }))
}

const swayAt = (sway: Sway, seconds: number) =>
  sway.amp * Math.sin((seconds / sway.period) * Math.PI * 2 + sway.phase)

/** Where a drifting letter is `seconds` in, for a font size of `em` px; `amount` scales the mess. */
export const driftPose = (drift: Drift, seconds: number, em: number, amount = 1): Pose => ({
  x: drift.base.x * em * amount,
  y: (drift.base.y + swayAt(drift.y, seconds)) * em * amount,
  turn: (drift.base.turn + swayAt(drift.turn, seconds)) * amount,
  weight: drift.base.weight + swayAt(drift.weight, seconds),
})

export const fontSizeOf = (element: Element | null) =>
  element ? Number.parseFloat(getComputedStyle(element).fontSize) || 16 : 16

/** Plays a tap, but never two closer than `gap` ms: mashing a word is one patter, not a roar. */
export function useTap(gap = 150) {
  const last = useRef(0)
  return (emphasis?: 'subtle') => {
    const now = performance.now()
    if (now - last.current < gap) return
    last.current = now
    play('tap', emphasis ? { emphasis } : undefined)
  }
}

// =============================================================================================
// Messy, then tidy

export const MESSY = 'messy'
const [messyHead, messyTail] = around(aboutCopy.intro, MESSY)
const messyInks = [
  'var(--ink-red)',
  'var(--ink-blue)',
  'var(--ink-orange)',
  'var(--ink-green)',
  'var(--ink-violet)',
]
const messyMess: MessOptions = {
  lean: [4, 11],
  drop: 0.09,
  slide: 0.02,
  weights: [330, 760],
  swell: 90,
  rock: 4,
  bob: 0.05,
}
const messyTidy = atRest(520)
const tidySpring = springOf(swiftui.snappy)
// Drifting back to the mess is slow and has no bounce; a press shakes it on a loose spring.
const relaxSpring = springOf(spring(0.9))
const wildSpring = springOf(spring(0.6, 0.5))
const WILD_FOR = 1.1
/** The farthest a shaken letter gets from its place, in em. */
const WILD_REACH = 1.25
const wildCap: Pose = { x: 380, y: 420, turn: 1300, weight: 2600 }

function MessyTidies() {
  const word = useRef<HTMLButtonElement>(null)
  const glyphs = useRef<(HTMLSpanElement | null)[]>([])
  const reduce = useReducedMotion()
  const canHover = useCanHover()
  const tap = useTap()
  const [first] = useState(() => messOf(1, MESSY.length, messyMess))
  const [field] = useState(() => createField(first.map((drift) => driftPose(drift, 0, 16))))
  const mess = useRef(first)
  const seed = useRef(2)
  const tidy = useRef(false)
  const wild = useRef(0)
  const em = useRef(16)

  useLayoutEffect(() => {
    em.current = fontSizeOf(word.current)
  }, [])

  // One loop moves every letter: toward the drifting mess, or straight while it is pointed at.
  useFrames(
    word,
    (dt, seconds) => {
      wild.current = Math.max(0, wild.current - dt)
      const shaken = wild.current > 0
      for (const [index, drift] of mess.current.entries()) {
        const target = tidy.current && !shaken ? messyTidy : driftPose(drift, seconds, em.current)
        stepLetter(
          field,
          index,
          target,
          shaken ? wildSpring : tidy.current ? tidySpring : relaxSpring,
          dt,
        )
        // However hard it is shaken, no letter leaves the word's neighbourhood.
        const pose = poseOf(field, index)
        const reach = em.current * WILD_REACH
        if (Math.abs(pose.x) > reach || Math.abs(pose.y) > reach)
          setPose(field, index, {
            x: Math.max(-reach, Math.min(reach, pose.x)),
            y: Math.max(-reach, Math.min(reach, pose.y)),
          })
        const glyph = glyphs.current[index]
        if (glyph) paintPose(glyph, poseOf(field, index))
      }
    },
    !reduce,
  )

  // With reduced motion nothing moves by itself: the letters are set where they belong.
  const setStill = () => {
    for (const [index, drift] of mess.current.entries()) {
      const glyph = glyphs.current[index]
      if (glyph) paintPose(glyph, tidy.current ? messyTidy : driftPose(drift, 0, em.current))
    }
  }
  const setTidy = (on: boolean) => {
    tidy.current = on
    if (reduce) setStill()
  }

  const shake = () => {
    // A new mess to settle into, and a shove to every letter. The shove only adds speed, up to
    // a cap, so mashing the word can't send anything far or start anything new.
    mess.current = messOf(seed.current++, MESSY.length, messyMess)
    tap()
    if (reduce) {
      setStill()
      return
    }
    wild.current = WILD_FOR
    const random = mulberry32(seed.current * 31)
    for (let index = 0; index < MESSY.length; index++)
      kick(
        field,
        index,
        {
          x: jitter(random) * 300,
          y: jitter(random) * 340,
          turn: jitter(random) * 1100,
          weight: jitter(random) * 2200,
        },
        wildCap,
      )
  }

  return (
    <Lead>
      {messyHead}
      <button
        ref={word}
        type="button"
        aria-label={MESSY}
        onClick={shake}
        onPointerEnter={(event) => {
          if (canHover && event.pointerType === 'mouse') setTidy(true)
        }}
        onPointerLeave={() => setTidy(false)}
        onFocus={(event) => {
          if (event.currentTarget.matches(':focus-visible')) setTidy(true)
        }}
        onBlur={() => setTidy(false)}
        className="inline-block cursor-pointer rounded-sm align-baseline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus-ring"
      >
        {MESSY.split('').map((char, index) => (
          <Glyph
            key={index}
            char={char}
            spacerWeight={messyTidy.weight}
            glyphRef={(element) => {
              glyphs.current[index] = element
            }}
            style={{ color: messyInks[index], ...poseStyle(driftPose(first[index], 0, 16)) }}
          />
        ))}
      </button>
      {messyTail}
    </Lead>
  )
}

// =============================================================================================
// "wow", popped

const [popHead, popTail] = around(aboutCopy.taste, 'wow')
const POP_AT = 900
const FOILS = 3
const popSpring = cssSpring(swiftui.bouncy)
/** The foil slides one whole loop in this long, and a glint crosses it this often. */
const FOIL_LOOP = 9
const GLINT_EVERY = 4.2
const GLINT_FOR = 1.2
/** The glint's background position (%) for where it sits across the word (0 left, 1 right). */
const glintAt = (across: number) => (1.5 - across) * 50
const GLINT_AWAY = glintAt(-0.4)

function WowPop() {
  const wave = useRef<WaveHandle>(null)
  const [foil, setFoil] = useState(0)
  // When the demo mounted: the box remounts the word as it nears the screen, and only a word
  // mounted before the pop is due pops in.
  const [born] = useState(() => performance.now())

  return (
    <GlimmBox ref={wave}>
      <Para>
        {popHead}
        <HoloWord
          foil={foil}
          born={born}
          onPress={(element) => {
            wakeSound()
            // The wave carries the change: behind the band the foil is a new one.
            if (wave.current?.play(element, () => setFoil((n) => (n + 1) % FOILS))) play('success')
          }}
        />
        {popTail}
      </Para>
    </GlimmBox>
  )
}

/** "wow" in a holographic foil that never stops sliding, with a glint that crosses it. */
export function HoloWord({
  foil,
  born,
  onPress,
}: {
  foil: number
  born: number
  onPress: (element: HTMLElement) => void
}) {
  const ref = useRef<HTMLButtonElement>(null)
  const reduce = useReducedMotion()
  const canHover = useCanHover()
  // Where the pointer is across the word (0 to 1) while it hovers.
  const pointer = useRef<number | null>(null)
  const state = useRef({ foil: 0, tilt: 0, glint: -0.4 })

  useFrames(
    ref,
    (dt, seconds) => {
      const word = ref.current
      if (!word) return
      const now = state.current
      now.foil = (now.foil + (dt * 100) / FOIL_LOOP) % 100
      // Hovering tilts the foil: its hues slide with the pointer and the glint sits under it.
      const ease = 1 - Math.exp(-dt * 9)
      const across = pointer.current
      now.tilt += ((across === null ? 0 : (across - 0.5) * 70) - now.tilt) * ease
      if (across === null) {
        const cycle = seconds % GLINT_EVERY
        const t = Math.min(1, cycle / GLINT_FOR)
        now.glint = -0.4 + 1.8 * (t * t * (3 - 2 * t))
      } else now.glint += (across - now.glint) * ease
      word.style.setProperty('--ink-foil', (now.foil + now.tilt).toFixed(2))
      word.style.setProperty('--ink-glint-at', glintAt(now.glint).toFixed(2))
    },
    !reduce,
  )

  // The pop: once, as the paragraph comes in.
  useLayoutEffect(() => {
    const word = ref.current
    const wait = born + POP_AT - performance.now()
    if (!word || wait < 0 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const pop = word.animate(
      [
        { scale: 0.5, opacity: 0 },
        { scale: 1, opacity: 1 },
      ],
      {
        delay: wait,
        duration: popSpring.duration * 1000,
        easing: popSpring.easing,
        fill: 'backwards',
      },
    )
    return () => pop.cancel()
  }, [born])

  const follow = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!canHover || event.pointerType !== 'mouse') return
    const rect = event.currentTarget.getBoundingClientRect()
    pointer.current = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width))
  }

  return (
    <button
      ref={ref}
      type="button"
      data-foil={foil}
      onClick={(event) => onPress(event.currentTarget)}
      onPointerMove={follow}
      onPointerLeave={() => {
        pointer.current = null
      }}
      style={cssVars({ '--ink-glint-at': GLINT_AWAY })}
      className="ink-holo inline-block origin-[50%_85%] cursor-pointer rounded-sm align-baseline font-bold transition-[scale] duration-300 ease-out hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring motion-reduce:transition-none"
    >
      wow
    </button>
  )
}

// =============================================================================================
// Letters to play with

const PHRASE = 'playing around'
const [playHead, playTail] = around(aboutCopy.taste, PHRASE)
// Sticker colours sit on their own white rim, so they are the same in both themes.
const stickerInks = [
  'oklch(0.58 0.21 260)',
  'oklch(0.63 0.24 27)',
  'oklch(0.74 0.17 68)',
  'oklch(0.62 0.19 152)',
  'oklch(0.58 0.24 302)',
  'oklch(0.65 0.24 352)',
]
const STICKER_WEIGHT = 800
const playSpring = springOf(spring(0.5, 0.4))
const SHOVE_REACH = 34
const shoveCap: Pose = { x: 300, y: 300, turn: 700, weight: 0 }
/** A slow wave runs along the phrase: each letter rocks and bobs a beat after the one before. */
const WAVE_PERIOD = 5
const WAVE_LENGTH = 9

function LettersShove() {
  const phrase = useRef<HTMLButtonElement>(null)
  const glyphs = useRef<(HTMLSpanElement | null)[]>([])
  const reduce = useReducedMotion()
  const tap = useTap(90)
  const [rest] = useState(() => {
    const random = mulberry32(7)
    return PHRASE.split('').map((_, index) => ({
      turn: (index % 2 === 0 ? 1 : -1) * (2.5 + random() * 5.5),
      y: jitter(random) * 0.05,
    }))
  })
  // How a letter sits with nothing moving: what the server renders and reduced motion keeps.
  const stillPose = (index: number, em: number): Pose => ({
    x: 0,
    y: rest[index].y * em,
    turn: rest[index].turn,
    weight: STICKER_WEIGHT,
  })
  const restPose = (index: number, seconds: number, em: number): Pose => {
    const phase = (seconds / WAVE_PERIOD - index / WAVE_LENGTH) * Math.PI * 2
    const still = stillPose(index, em)
    return {
      ...still,
      y: still.y + 0.045 * Math.sin(phase) * em,
      turn: still.turn + 3 * Math.cos(phase),
    }
  }
  const [field] = useState(() =>
    createField(PHRASE.split('').map((_, index) => stillPose(index, 16))),
  )
  const last = useRef<{ x: number; y: number; t: number } | null>(null)
  const flicked = useRef(new Set<number>())
  // Hops still to come, by letter: when each is due on the loop's clock. Never more than one a
  // letter, so a wave asked for twice is still one wave.
  const hops = useRef(new Map<number, number>())
  const clock = useRef(0)
  const em = useRef(16)
  const letters = PHRASE.split('').flatMap((char, index) => (char === ' ' ? [] : [index]))

  useLayoutEffect(() => {
    em.current = fontSizeOf(phrase.current)
  }, [])

  useFrames(
    phrase,
    (dt, seconds) => {
      clock.current = seconds
      for (const [index, due] of hops.current) {
        if (seconds < due) continue
        hops.current.delete(index)
        kick(field, index, { y: -230, turn: index % 2 === 0 ? 160 : -160 }, shoveCap)
      }
      for (const index of letters) {
        stepLetter(field, index, restPose(index, seconds, em.current), playSpring, dt)
        const glyph = glyphs.current[index]
        if (glyph) paintPose(glyph, poseOf(field, index))
      }
    },
    !reduce,
  )

  const hopAll = () => {
    for (const [order, index] of letters.entries())
      if (!hops.current.has(index)) hops.current.set(index, clock.current + order * 0.045)
  }

  const onMove = (event: ReactPointerEvent) => {
    if (reduce || event.pointerType !== 'mouse') return
    const now = performance.now()
    const previous = last.current
    last.current = { x: event.clientX, y: event.clientY, t: now }
    if (!previous || now - previous.t > 120) return
    const dt = Math.max(8, now - previous.t) / 1000
    const vx = (event.clientX - previous.x) / dt
    const vy = (event.clientY - previous.y) / dt
    for (const index of letters) {
      const rect = glyphs.current[index]?.parentElement?.getBoundingClientRect()
      if (!rect) continue
      const distance = Math.hypot(
        rect.left + rect.width / 2 - event.clientX,
        rect.top + rect.height / 2 - event.clientY,
      )
      if (distance > SHOVE_REACH) continue
      // The pointer hands a share of its speed to the letters it brushes, nearest most.
      const share = 0.3 * (1 - distance / SHOVE_REACH)
      kick(field, index, { x: vx * share, y: vy * share, turn: vx * share * 0.7 }, shoveCap)
    }
  }

  const flick = (index: number) => {
    tap()
    if (reduce) return
    // A full turn: the letter is set a turn back, which looks the same, and springs round.
    const way = index % 2 === 0 ? 1 : -1
    const turn = poseOf(field, index).turn
    if (Math.abs(turn) < 200) setPose(field, index, { turn: turn - 360 * way })
    kick(field, index, { y: -260 }, shoveCap)
    flicked.current.add(index)
    if (flicked.current.size < letters.length) return
    // Every letter flicked: the whole phrase hops, one letter after another.
    flicked.current.clear()
    play('success')
    hopAll()
  }

  const onClick = (event: ReactMouseEvent) => {
    wakeSound()
    const box = event.target instanceof Element ? event.target.closest('[data-letter]') : null
    const index = box instanceof HTMLElement ? Number(box.dataset.letter) : Number.NaN
    // A click on a letter flicks it; Enter or Space, which has no letter, hops them all.
    if (Number.isInteger(index) && event.detail > 0) flick(index)
    else {
      tap()
      if (!reduce) hopAll()
    }
  }

  return (
    <Para>
      {playHead}
      <button
        ref={phrase}
        type="button"
        aria-label={PHRASE}
        onClick={onClick}
        onPointerMove={onMove}
        onPointerLeave={() => {
          last.current = null
        }}
        className="inline cursor-pointer touch-pan-y rounded-sm select-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus-ring"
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
                  <span key={index} data-letter={index}>
                    <Glyph
                      char={char}
                      spacerWeight={STICKER_WEIGHT}
                      boxClassName="mx-[0.07em]"
                      className="ink-diecut"
                      glyphRef={(element) => {
                        glyphs.current[index] = element
                      }}
                      style={{
                        color: stickerInks[index % stickerInks.length],
                        ...poseStyle(stillPose(index, 16)),
                      }}
                    />
                  </span>
                )
              })}
            </span>
          )
        })}
      </button>
      {playTail}
    </Para>
  )
}

// =============================================================================================
// Tidy the messy world

const [tidyHead, tidyTail] = around(aboutCopy.intro, MESSY)
// Toy blocks carry white letters, so their colours are the same in both themes.
export const blockInks = [
  'oklch(0.62 0.22 27)',
  'oklch(0.7 0.17 62)',
  'oklch(0.6 0.17 152)',
  'oklch(0.57 0.2 260)',
  'oklch(0.58 0.22 302)',
]
export const blockMess: MessOptions = {
  lean: [5, 14],
  drop: 0.1,
  slide: 0.07,
  weights: [0, 0],
  swell: 0,
  rock: 2.5,
  bob: 0.025,
}
export const homeSpring = springOf(swiftui.smooth)
export const restSpring = springOf(swiftui.snappy)
export const slotSpring = springOf(spring(0.7, 0.2))
export const hopCap: Pose = { x: 0, y: 260, turn: 0, weight: 0 }
/** A tidied row stays tidy this long, then slumps back into a mess over this long (seconds). */
export const TIDY_HOLDS = 6
export const MESS_RETURNS = 14

export type Block = {
  where: 'slot' | 'falling' | 'floor' | 'held' | 'flying'
  vx: number
  vy: number
  vr: number
  /** Where it came to rest on the floor. */
  floorX: number
  floorTurn: number
  /** When it sets off home, on the loop's clock. */
  flyAt: number
}
export type Room = { floor: number; left: number; right: number }[]

/** The nearest turn that shows the same face as `turn` does, within half a turn of upright. */
export const unwind = (turn: number) => turn - Math.round(turn / 360) * 360

export const newBlock = (): Block => ({
  where: 'slot',
  vx: 0,
  vy: 0,
  vr: 0,
  floorX: 0,
  floorTurn: 0,
  flyAt: 0,
})

function TidyGame() {
  useHand()
  const root = useRef<HTMLDivElement>(null)
  const paragraph = useRef<HTMLDivElement>(null)
  const slots = useRef<(HTMLSpanElement | null)[]>([])
  const tiles = useRef<(HTMLSpanElement | null)[]>([])
  const reduce = useReducedMotion()
  const tap = useTap(70)
  const [mess] = useState(() => messOf(11, MESSY.length, blockMess))
  const [field] = useState(() => createField(mess.map((drift) => driftPose(drift, 0, 16))))
  const blocks = useRef<Block[]>(MESSY.split('').map(newBlock))
  // Each spill scatters its own way.
  const spills = useRef(0)
  // How many blocks are out of the word: it shows the empty frame and what a press does.
  const [out, setOut] = useState(0)
  const room = useRef<Room>([])
  const clock = useRef(0)
  const em = useRef(16)
  // When the word was last tidied, on the loop's clock; null while it has never been.
  const tidiedAt = useRef<number | null>(null)
  const drag = useRef<{
    id: number
    index: number
    dx: number
    dy: number
    moved: number
    vx: number
    vy: number
    t: number
  } | null>(null)

  useLayoutEffect(() => {
    em.current = fontSizeOf(root.current)
  }, [])

  const countOut = () => setOut(blocks.current.filter((block) => block.where !== 'slot').length)

  /** How messy the word in its slot is now: a mess, tidy after tidying, then slowly a mess again. */
  const messNow = (seconds: number) => {
    if (tidiedAt.current === null) return 1
    const t = Math.max(0, Math.min(1, (seconds - tidiedAt.current - TIDY_HOLDS) / MESS_RETURNS))
    return t * t * (3 - 2 * t)
  }

  const measure = () => {
    const text = paragraph.current?.getBoundingClientRect()
    if (!text) return
    room.current = slots.current.map((slot) => {
      const rect = slot?.getBoundingClientRect() ?? text
      // Offsets from the block's own slot: the floor under the paragraph, and its sides.
      return {
        floor: text.bottom + 34 - rect.bottom,
        left: text.left - rect.left,
        right: text.right - rect.right,
      }
    })
  }

  const land = (index: number) => {
    blocks.current[index].where = 'slot'
    tap('subtle')
    countOut()
    if (blocks.current.some((block) => block.where !== 'slot')) return
    // The last one home: the row is tidy, and hops to say so.
    tidiedAt.current = clock.current
    playOpenRun()
    if (!reduce)
      for (const [at] of blocks.current.entries()) kick(field, at, { y: -150 - at * 14 }, hopCap)
  }

  useFrames(
    root,
    (dt, seconds) => {
      clock.current = seconds
      const amount = messNow(seconds)
      for (const [index, block] of blocks.current.entries()) {
        const space = room.current[index]
        if (block.where === 'slot')
          stepLetter(
            field,
            index,
            driftPose(mess[index], seconds, em.current, amount),
            slotSpring,
            dt,
          )
        else if (block.where === 'falling' && space) {
          // Gravity, the floor under the paragraph and its sides, a little bounce, and a tumble.
          const pose = poseOf(field, index)
          block.vy += 1800 * dt
          pose.x += block.vx * dt
          pose.y += block.vy * dt
          pose.turn += block.vr * dt
          if (pose.x < space.left || pose.x > space.right) {
            pose.x = Math.max(space.left, Math.min(space.right, pose.x))
            block.vx *= -0.4
          }
          if (pose.y >= space.floor) {
            pose.y = space.floor
            block.vy *= -0.32
            block.vx *= 0.6
            block.vr *= 0.5
            if (Math.abs(block.vy) < 70) {
              // It comes to rest flat on whichever face is nearest.
              block.where = 'floor'
              block.floorX = Math.max(space.left, Math.min(space.right, pose.x + block.vx * 0.06))
              block.floorTurn = Math.round(pose.turn / 90) * 90
              setSpeed(field, index, { x: block.vx, y: 0, turn: block.vr })
            }
          }
          setPose(field, index, pose)
        } else if (block.where === 'floor' && space)
          stepLetter(
            field,
            index,
            { x: block.floorX, y: space.floor, turn: block.floorTurn, weight: 0 },
            restSpring,
            dt,
          )
        else if (block.where === 'flying' && seconds >= block.flyAt) {
          stepLetter(field, index, atRest(0), homeSpring, dt)
          const pose = poseOf(field, index)
          if (Math.hypot(pose.x, pose.y) < 0.6 && Math.abs(pose.turn) < 2) land(index)
        }
        const tile = tiles.current[index]
        if (tile) paintPose(tile, poseOf(field, index), false)
      }
    },
    !reduce,
  )

  const paintAll = () => {
    for (const [index, tile] of tiles.current.entries())
      if (tile) paintPose(tile, poseOf(field, index), false)
  }

  const spill = () => {
    measure()
    spills.current += 1
    const random = mulberry32(spills.current * 7919)
    // Each block heads for its own stretch of the floor, so they scatter across the paragraph.
    const lanes = [0, 1, 2, 3, 4].sort(() => random() - 0.5)
    for (const [index, block] of blocks.current.entries()) {
      const space = room.current[index]
      if (!space || block.where !== 'slot') continue
      const target =
        space.left + (space.right - space.left) * ((lanes[index] + 0.2 + random() * 0.6) / 5)
      if (reduce) {
        // No tumble: the blocks are simply on the floor.
        block.where = 'floor'
        setPose(field, index, { x: target, y: space.floor, turn: 0 })
        setSpeed(field, index, { x: 0, y: 0, turn: 0 })
        continue
      }
      block.where = 'falling'
      block.vx = (target - poseOf(field, index).x) / 0.75
      block.vy = -180 - random() * 140
      block.vr = jitter(random) * 520
    }
    tap()
    if (reduce) paintAll()
    countOut()
  }

  const sendHome = (index: number, delay = 0) => {
    const block = blocks.current[index]
    if (block.where === 'slot') return
    if (reduce) {
      setPose(field, index, atRest(0))
      setSpeed(field, index, atRest(0))
      paintAll()
      land(index)
      return
    }
    // It turns home the short way round, whichever face it landed on.
    setPose(field, index, { turn: unwind(poseOf(field, index).turn) })
    block.where = 'flying'
    block.flyAt = clock.current + delay
  }

  const onWord = (event: ReactMouseEvent) => {
    wakeSound()
    const tile = event.target instanceof Element ? event.target.closest('[data-block]') : null
    const index = tile instanceof HTMLElement ? Number(tile.dataset.block) : -1
    // A block out of the word answers for itself, on its own pointer events.
    if (index >= 0 && blocks.current[index].where !== 'slot' && event.detail > 0) return
    if (blocks.current.every((block) => block.where === 'slot')) spill()
    // Pressed again, the blocks still out go home in turn.
    else {
      let order = 0
      for (const [at, block] of blocks.current.entries())
        if (block.where === 'falling' || block.where === 'floor') sendHome(at, order++ * 0.09)
    }
  }

  return (
    <div ref={root} className="relative pb-12">
      <div ref={paragraph}>
        <Lead>
          {tidyHead}
          <button
            type="button"
            aria-label={out > 0 ? 'messy, spilled: tidy it up' : MESSY}
            onClick={onWord}
            className="relative inline-block cursor-pointer rounded-md align-baseline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus-ring"
          >
            {/* The empty slot: a dashed frame the word's size, with a note in it until a block is back. */}
            <span
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute -inset-x-1 top-[0.1em] bottom-[0.02em] grid place-items-center rounded-md border border-dashed border-neutral-400 transition-opacity duration-300 dark:border-neutral-500',
                out > 0 ? 'opacity-100' : 'opacity-0',
              )}
            >
              <span
                className={cn(
                  '-rotate-3 text-[1.05em] leading-none whitespace-nowrap text-neutral-500 transition-opacity duration-300 dark:text-neutral-400',
                  handFont,
                  out === MESSY.length ? 'opacity-100' : 'opacity-0',
                )}
              >
                tidy up?
              </span>
            </span>
            {MESSY.split('').map((char, index) => (
              <span
                key={index}
                ref={(element) => {
                  slots.current[index] = element
                }}
                aria-hidden="true"
                className="relative mx-[0.04em] inline-block size-[1.28em] align-[-0.3em]"
              >
                <span
                  ref={(element) => {
                    tiles.current[index] = element
                  }}
                  data-block={index}
                  className="ink-block absolute inset-0 grid touch-none place-items-center rounded-[0.3em] text-[0.82em] leading-none font-bold text-white select-none"
                  style={{
                    ...cssVars({ '--ink-block': blockInks[index] }),
                    ...poseStyle(driftPose(mess[index], 0, 16), false),
                  }}
                  onPointerDown={(event) => {
                    if (blocks.current[index].where === 'slot' || event.button !== 0) return
                    wakeSound()
                    measure()
                    event.currentTarget.setPointerCapture(event.pointerId)
                    const pose = poseOf(field, index)
                    blocks.current[index].where = 'held'
                    setSpeed(field, index, atRest(0))
                    drag.current = {
                      id: event.pointerId,
                      index,
                      dx: event.clientX - pose.x,
                      dy: event.clientY - pose.y,
                      moved: 0,
                      vx: 0,
                      vy: 0,
                      t: performance.now(),
                    }
                  }}
                  onPointerMove={(event) => {
                    const held = drag.current
                    if (!held || held.id !== event.pointerId || held.index !== index) return
                    const pose = poseOf(field, index)
                    const x = event.clientX - held.dx
                    const y = event.clientY - held.dy
                    const now = performance.now()
                    const dt = Math.max(8, now - held.t) / 1000
                    held.vx = (x - pose.x) / dt
                    held.vy = (y - pose.y) / dt
                    held.t = now
                    held.moved += Math.hypot(x - pose.x, y - pose.y)
                    setPose(field, index, { x, y })
                    if (reduce) paintAll()
                  }}
                  onPointerUp={(event) => {
                    const held = drag.current
                    if (!held || held.id !== event.pointerId || held.index !== index) return
                    drag.current = null
                    const pose = poseOf(field, index)
                    const near = Math.hypot(pose.x, pose.y) < em.current * 2.4
                    // A click, or a block let go by the word, goes home. Let go anywhere else,
                    // it drops to the floor again.
                    if (held.moved < 4 || near || reduce) {
                      blocks.current[index].where = 'floor'
                      sendHome(index)
                      return
                    }
                    blocks.current[index].where = 'falling'
                    blocks.current[index].vx = Math.max(-600, Math.min(600, held.vx))
                    blocks.current[index].vy = Math.max(-600, Math.min(600, held.vy))
                    blocks.current[index].vr = blocks.current[index].vx * 0.8
                  }}
                  onPointerCancel={() => {
                    if (drag.current?.index !== index) return
                    drag.current = null
                    blocks.current[index].where = 'falling'
                    blocks.current[index].vx = 0
                    blocks.current[index].vy = 0
                    blocks.current[index].vr = 0
                  }}
                >
                  {char}
                </span>
              </span>
            ))}
          </button>
          {tidyTail}
        </Lead>
      </div>
    </div>
  )
}

// =============================================================================================

export const concepts: InlineConcept[] = [
  {
    id: 'ink-messy-tidies',
    name: 'Messy, then tidy',
    lens: 'Motion',
    note: '“messy” is a mess: five letters in five colours and five weights, askew, drifting slowly where they sit. Point at it (or tab to it) and it tidies itself; look away and it slumps back. Press it to shake it into a new mess.',
    changed:
      'It is never still now: the letters float in a slow, coloured mess at rest, and hovering is what tidies it. A press is the only wild part, and it only adds speed to the same five letters on one loop, so mashing it can’t pile anything up.',
    Demo: MessyTidies,
  },
  {
    id: 'ink-wow-pop',
    name: '“wow”, popped',
    lens: 'Motion',
    note: 'The last beat: “wow” in a holographic foil whose hues never stop sliding, with a glint crossing it. Hover to tilt the foil under the pointer. Press it and a glimm wave runs out of the word across the paragraph, bending the text as it passes where the browser draws HTML into a canvas (Chrome 157 and later); elsewhere the band of colour sweeps over still text. The foil changes behind the wave.',
    changed:
      'The sheen is always on, and hovering tilts it. A press no longer waves the letters: it sends one glimm wave from the word through the text round it, one at a time however fast you press.',
    credits: 'glimm by Noman (MIT).',
    Demo: WowPop,
  },
  {
    id: 'ink-letters-shove',
    name: 'Letters to play with',
    lens: 'Motion',
    note: '“playing around” is set in die-cut sticker letters, each its own colour and tilt, rocking in a slow wave along the phrase. Brush the pointer through them to shove them about; click a letter to flick it into a spin (flick all thirteen and the phrase hops); Enter hops them from the keyboard.',
    changed:
      'At rest it is no longer plain text: the letters are coloured stickers with a white rim and a shadow, always gently rocking. The shove and the flick are still there on top, now on one loop that can’t pile up.',
    Demo: LettersShove,
  },
  {
    id: 'ink-tidy-game',
    name: 'Tidy the messy world',
    lens: 'Wildcards',
    note: '“messy” is five toy blocks left in a heap in the line, rocking a little. Press the word and they tumble to the floor, leaving a dotted frame; click a block, drag it back to the frame, or press the word again (Enter too) to send them home. Tidied, the row hops, holds a while, then slowly slumps back into a mess.',
    changed:
      'No Reset button: you can always spill it again, and a tidy row un-tidies itself in time. At rest it is a heap of coloured blocks, not a word with one crooked letter. A dragged block now has to be let go by the frame to go home; anywhere else it drops again.',
    credits: 'Caveat (OFL).',
    Demo: TidyGame,
  },
]
