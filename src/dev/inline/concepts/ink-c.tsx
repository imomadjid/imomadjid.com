import { play } from 'cuelume'
import { useReducedMotion } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type {
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from 'react'

import { cssSpring, springOf } from '#/lib/flight-springs'
import { wakeSound } from '#/lib/sound'
import { spring, swiftui } from '#/lib/transition'

import { faceFamily, faces, loadFaces } from '../ink/faces'
import type { Face, Letter } from '../ink/faces'
import {
  createField,
  cssVars,
  kick,
  poseOf,
  setPose,
  setSpeed,
  stepLetter,
  useFrames,
} from '../ink/field'
import type { Pose } from '../ink/field'
import { GlimmBox } from '../ink/glimm-box'
import type { WaveHandle } from '../ink/glimm-box'
import {
  MAGNET_FAMILY,
  MAGNET_SIZE,
  MagnetFilter,
  loadMagnetFace,
  magnetAdvance,
  magnetTones,
} from '../ink/magnet'
import type { MagnetTone } from '../ink/magnet'
import { LAND_AT, around, jitter, mulberry32, useCanHover, useDark } from '../ink/pen'
import { Lead, Para, aboutCopy } from '../kit'
import type { InlineConcept } from '../kit'
import { ChoiceChips } from '../stickers/shared'

const fontSizeOf = (element: Element | null) =>
  element ? Number.parseFloat(getComputedStyle(element).fontSize) || 16 : 16

/** Plays a tap, but never two closer than `gap` ms: mashing a word is one patter, not a roar. */
function useTap(gap = 150) {
  const last = useRef(0)
  return (emphasis?: 'subtle') => {
    const now = performance.now()
    if (now - last.current < gap) return
    last.current = now
    play('tap', emphasis ? { emphasis } : undefined)
  }
}

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))

// =============================================================================================
// Messy, in five typefaces

const MESSY = 'messy'
const messyLetters: readonly Letter[] = ['m', 'e', 's', 's', 'y']
const [messyHead, messyTail] = around(aboutCopy.intro, MESSY)
/**
 * Each letter's box in the line, in em: about what the page's own face takes, and the same whatever
 * face lands in it, so the line never moves. The letters you see are set inside the word's width
 * by their own faces' ink, evenly spaced (`slotsOf`), so a narrow face leaves no hole beside it
 * and a mono's wide sidebearings don't either.
 */
const ROOM = { m: 0.83, e: 0.54, s: 0.52, y: 0.54 }
const WORD = messyLetters.reduce((sum, letter) => sum + ROOM[letter], 0)
/** A letter as the word sets it: how wide its ink is, and where that sits in its advance (em). */
type Fit = { ink: number; shift: number }
/** The page's own letters, which the word is set in until the faces arrive. */
const own = {
  m: { ink: 0.71, shift: 0.002 },
  e: { ink: 0.47, shift: -0.002 },
  s: { ink: 0.4, shift: 0.005 },
  y: { ink: 0.46, shift: 0.002 },
}
const setOf = (face: Face | null | undefined, letter: Letter): Fit =>
  face ? { ink: face.ink[letter], shift: face.shift[letter] } : own[letter]
/** The space between two letters' ink, however narrow or wide their faces: em, least and most. */
const TIGHTEST = 0.035
const LOOSEST = 0.115
const gapOf = (sets: readonly Fit[]) =>
  (WORD - sets.reduce((sum, set) => sum + set.ink, 0)) / sets.length
/** A set of faces is dealt only if it about fills the word's width. */
const fillsWord = (sets: readonly Fit[]) => gapOf(sets) >= TIGHTEST && gapOf(sets) <= 0.13

/** How far each letter sits from the middle of its box (em), for the faces it is set in. */
function slotsOf(sets: readonly Fit[]) {
  const gap = clamp(gapOf(sets), TIGHTEST, LOOSEST)
  const total = sets.reduce((sum, set) => sum + set.ink + gap, 0)
  let at = (WORD - total) / 2
  let box = 0
  return sets.map((set, index) => {
    const room = ROOM[messyLetters[index]]
    const off = at + (set.ink + gap) / 2 - set.shift - (box + room / 2)
    at += set.ink + gap
    box += room
    return off
  })
}
const ownSlots = slotsOf(messyLetters.map((letter) => own[letter]))

/** The word as it first lands: blackletter, script, slab, mono italic, didone italic. */
const opening = [
  ['UnifrakturCook', 700],
  ['Pacifico', 400],
  ['Alfa Slab One', 400],
  ['Space Mono', 400],
  ['Playfair Display', 900],
] as const

type Sway = { amp: number; period: number; phase: number }
/** Where a letter rests, askew, and how it slowly drifts about that: em and degrees. */
type Drift = { x: number; y: number; turn: number; rock: Sway; bob: Sway }

/** A seeded mess of `count` letters. Neighbours lean opposite ways, so it never reads as italic. */
function messOf(seed: number, count: number): Drift[] {
  const random = mulberry32(seed)
  const sway = (amp: number, slowest: number, fastest: number): Sway => ({
    amp,
    period: fastest + random() * (slowest - fastest),
    phase: random() * Math.PI * 2,
  })
  const first = random() > 0.5 ? 1 : -1
  return Array.from({ length: count }, (_, index) => ({
    x: jitter(random) * 0.02,
    y: jitter(random) * 0.08,
    turn: (index % 2 === 0 ? first : -first) * (4 + random() * 7),
    rock: sway(3, 8, 5),
    bob: sway(0.04, 7, 4.5),
  }))
}

const swayAt = (sway: Sway, seconds: number) =>
  sway.amp * Math.sin((seconds / sway.period) * Math.PI * 2 + sway.phase)

/** Where a drifting letter is `seconds` in, for a font size of `em` px. */
const driftPose = (drift: Drift, seconds: number, em: number): Pose => ({
  x: drift.x * em,
  y: (drift.y + swayAt(drift.bob, seconds)) * em,
  turn: drift.turn + swayAt(drift.rock, seconds),
  weight: 0,
})

const upright: Pose = { x: 0, y: 0, turn: 0, weight: 0 }
/** A pose moved `off` em along the line, to its letter's slot. */
const slotted = (pose: Pose, off: number, em: number): Pose => ({ ...pose, x: pose.x + off * em })
const moveOf = (pose: Pose) =>
  `translate(${pose.x.toFixed(2)}px, ${pose.y.toFixed(2)}px) rotate(${pose.turn.toFixed(2)}deg)`

const tidySpring = springOf(swiftui.snappy)
// Slumping back into the mess is slow and has no bounce; a face landing settles with a little.
const relaxSpring = springOf(spring(0.9))
const landSpring = springOf(swiftui.bouncy)
const reelSpring = springOf(spring(0.14))
/** A reel: how far above its place each new face comes in (em), and how its turns are timed (s). */
const REEL_DROP = 0.3
const REEL_TICK = 0.05
const REEL_SLOWS = 0.036
/** The turns a reel slows over, the turns the first reel makes, and how many more each next one. */
const REEL_TAIL = 4
const REEL_TURNS = 7
const REEL_MORE = 3
/**
 * An entrance the frame loop hasn't begun this long (ms) after it was due isn't coming, as the demo
 * is off screen: what would have entered is simply put in place.
 */
const ENTERS_BY = 600
/** A landed letter keeps its bouncy spring this long (s), then drifts on the slow one. */
const LANDS_FOR = 1.2

type Reel = { nextAt: number; left: number; final: Face }

function showFace(glyph: HTMLElement, face: Face) {
  glyph.style.fontFamily = `"${faceFamily(face)}", sans-serif`
  glyph.style.fontWeight = String(face.weight)
  glyph.style.fontStyle = face.italic ? 'italic' : 'normal'
  glyph.style.fontSize = `${face.scale}em`
}

function MessyFaces() {
  const word = useRef<HTMLButtonElement>(null)
  const glyphs = useRef<(HTMLSpanElement | null)[]>([])
  const reduce = useReducedMotion()
  const canHover = useCanHover()
  const tap = useTap()
  const [first] = useState(() => messOf(1, MESSY.length))
  const [field] = useState(() =>
    createField(first.map((drift, index) => slotted(driftPose(drift, 0, 16), ownSlots[index], 16))),
  )
  const mess = useRef(first)
  const seed = useRef(1)
  const random = useRef(mulberry32(99))
  const tidy = useRef(false)
  const em = useRef(16)
  const clock = useRef(0)
  // The faces that arrived; until they have, the word stays in the page's own.
  const [pool, setPool] = useState<readonly Face[]>([])
  const shown = useRef<(Face | null)[]>(messyLetters.map(() => null))
  const reels = useRef<(Reel | null)[]>(messyLetters.map(() => null))
  const landed = useRef<number[]>(messyLetters.map(() => -10))
  const entered = useRef(false)

  useLayoutEffect(() => {
    em.current = fontSizeOf(word.current)
  }, [])
  useEffect(() => {
    let live = true
    void loadFaces(MESSY).then((arrived) => {
      if (live) setPool(arrived)
    })
    return () => {
      live = false
    }
  }, [])

  const show = (index: number, face: Face) => {
    shown.current[index] = face
    const glyph = glyphs.current[index]
    if (glyph) showFace(glyph, face)
  }

  /** Each letter's slot for the faces the word shows, or is spinning to. */
  const slots = () =>
    slotsOf(
      messyLetters.map((letter, index) =>
        setOf(reels.current[index]?.final ?? shown.current[index], letter),
      ),
    )

  /** A new face for every letter: five kinds of type, none the kind its letter shows now. */
  const deal = (): (Face | null)[] => {
    const hand = () => {
      const kinds = new Set<string>()
      return messyLetters.map((_, index) => {
        const now = shown.current[index]
        const fresh = pool.filter((face) => !kinds.has(face.kind) && face.kind !== now?.kind)
        const from = fresh.length > 0 ? fresh : pool.filter((face) => face !== now)
        const face = from[Math.floor(random.current() * from.length)] ?? now
        if (face) kinds.add(face.kind)
        return face
      })
    }
    // Dealt again, a few times at most, until the five together fill the word's width.
    let dealt = hand()
    for (let tries = 0; tries < 12; tries++) {
      if (fillsWord(dealt.map((face, index) => setOf(face, messyLetters[index])))) break
      dealt = hand()
    }
    return dealt
  }

  const dealOpening = () =>
    opening.map(
      ([family, weight]) =>
        pool.find((face) => face.family === family && face.weight === weight) ?? pool[0] ?? null,
    )

  const setStill = () => {
    const offs = slots()
    for (const [index, drift] of mess.current.entries()) {
      const glyph = glyphs.current[index]
      const pose = tidy.current ? upright : driftPose(drift, 0, em.current)
      if (glyph) glyph.style.transform = moveOf(slotted(pose, offs[index], em.current))
    }
  }

  /**
   * Sets every letter spinning through faces, to stop on `finals` one after another. A letter has
   * one reel, so spinning a spinning word only gives it new faces to stop on.
   */
  const spin = (finals: (Face | null)[]) => {
    for (const [index, final] of finals.entries()) {
      if (!final) continue
      if (reduce) {
        show(index, final)
        continue
      }
      reels.current[index] = {
        nextAt: reels.current[index]?.nextAt ?? clock.current,
        left: REEL_TURNS + index * REEL_MORE,
        final,
      }
    }
    if (reduce) setStill()
  }

  // With reduced motion the word is simply set in its faces as they arrive.
  useEffect(() => {
    if (!reduce || pool.length === 0 || entered.current) return
    entered.current = true
    for (const [index, face] of dealOpening().entries()) if (face) show(index, face)
    setStill()
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- runs once, as the faces arrive
  }, [reduce, pool])

  // Off screen the loop doesn't run, so nothing spins in: the word is simply set in its faces, where
  // the loop finds it when it comes into view.
  useEffect(() => {
    if (reduce || pool.length === 0) return
    const timer = setTimeout(() => {
      if (entered.current) return
      entered.current = true
      for (const [index, face] of dealOpening().entries()) if (face) show(index, face)
      const offs = slots()
      for (const [index, drift] of mess.current.entries())
        setPose(field, index, slotted(driftPose(drift, 0, em.current), offs[index], em.current))
      setStill()
    }, LAND_AT + ENTERS_BY)
    return () => clearTimeout(timer)
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- runs once, as the faces arrive
  }, [reduce, pool])

  // One loop moves every letter: toward the drifting mess, straight while it is pointed at, and
  // upright in its place while its reel turns.
  useFrames(
    word,
    (dt, seconds) => {
      clock.current = seconds
      // The entrance: once the paragraph is in and the faces are here, the word spins into them.
      if (!entered.current && pool.length > 0 && seconds >= LAND_AT / 1000) {
        entered.current = true
        spin(dealOpening())
      }
      const offs = slots()
      for (const [index, drift] of mess.current.entries()) {
        const reel = reels.current[index]
        if (reel && seconds >= reel.nextAt) {
          reel.left -= 1
          const last = reel.left <= 0
          const others = pool.filter((face) => face !== shown.current[index])
          show(
            index,
            last
              ? reel.final
              : (others[Math.floor(random.current() * others.length)] ?? reel.final),
          )
          // Each face comes down into place from just above, as a reel's next symbol does.
          setPose(field, index, { y: -REEL_DROP * em.current })
          setSpeed(field, index, { y: 0 })
          if (last) {
            reels.current[index] = null
            landed.current[index] = seconds
          } else
            reel.nextAt = seconds + REEL_TICK + Math.max(0, REEL_TAIL - reel.left + 1) * REEL_SLOWS
        }
        const turning = reels.current[index] !== null
        const target = slotted(
          turning || tidy.current ? upright : driftPose(drift, seconds, em.current),
          offs[index],
          em.current,
        )
        stepLetter(
          field,
          index,
          target,
          turning
            ? reelSpring
            : tidy.current
              ? tidySpring
              : seconds - landed.current[index] < LANDS_FOR
                ? landSpring
                : relaxSpring,
          dt,
        )
        const glyph = glyphs.current[index]
        if (glyph) glyph.style.transform = moveOf(poseOf(field, index))
      }
    },
    !reduce,
  )

  const setTidy = (on: boolean) => {
    tidy.current = on
    if (reduce) setStill()
  }

  const press = () => {
    wakeSound()
    tap()
    if (pool.length === 0) return
    // A new mess to settle into, and new faces to stop on.
    seed.current += 1
    mess.current = messOf(seed.current, MESSY.length)
    spin(deal())
  }

  return (
    <Lead>
      {messyHead}
      <button
        ref={word}
        type="button"
        aria-label={MESSY}
        onClick={press}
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
        {messyLetters.map((letter, index) => (
          // The letter's room: a fixed width with no height of its own, so whatever face lands in
          // it sits on the line's baseline and the line stays as it is.
          <span
            key={index}
            aria-hidden="true"
            className="inline-block text-center [line-height:0]"
            style={{ width: `${ROOM[letter]}em` }}
          >
            <span
              ref={(element) => {
                glyphs.current[index] = element
              }}
              className="-mx-[1em] inline-block will-change-transform"
              style={{
                transform: moveOf(slotted(driftPose(first[index], 0, 16), ownSlots[index], 16)),
              }}
            >
              {letter}
            </span>
          </span>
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
const popSpring = cssSpring(swiftui.bouncy)
const fills = ['soap bubble', 'holo foil', 'pearl', 'oil slick', 'abalone', 'titanium'] as const
type Fill = (typeof fills)[number]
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
const GLINT_AWAY = glintAt(-0.4)

function WowPop() {
  const wave = useRef<WaveHandle>(null)
  const [fill, setFill] = useState<Fill>(fills[0])
  // When the demo mounted: the box remounts the word as it nears the screen, and only a word
  // mounted before the pop is due pops in.
  const [born] = useState(() => performance.now())

  return (
    <div>
      <GlimmBox ref={wave}>
        <Para>
          {popHead}
          <IridescentWord
            fill={fill}
            born={born}
            onPress={(element) => {
              wakeSound()
              // One wave at a time: the box turns a press away while one is out.
              if (wave.current?.play(element)) play('success')
            }}
          />
          {popTail}
        </Para>
      </GlimmBox>
      <ChoiceChips label="Fill" options={fills} value={fill} onChange={setFill} />
    </div>
  )
}

/** "wow" in an iridescent fill that never stops sliding, with a sheen that crosses it. */
export function IridescentWord({
  fill,
  born,
  onPress,
}: {
  fill: Fill
  born: number
  onPress: (element: HTMLElement) => void
}) {
  const ref = useRef<HTMLButtonElement>(null)
  const reduce = useReducedMotion()
  const canHover = useCanHover()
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
    pointer.current = clamp((event.clientX - rect.left) / rect.width, 0, 1)
  }

  return (
    <button
      ref={ref}
      type="button"
      data-fill={fill.replace(' ', '-')}
      onClick={(event) => {
        // The light catches it: the fill rushes on, at most this fast however often it is pressed.
        state.current.rush = RUSH
        onPress(event.currentTarget)
      }}
      onPointerMove={follow}
      onPointerLeave={() => {
        pointer.current = null
      }}
      style={cssVars({ '--ink-glint-at': GLINT_AWAY })}
      className="ink-irid inline-block origin-[50%_85%] cursor-pointer rounded-sm align-baseline font-bold transition-[scale] duration-300 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring motion-reduce:transition-none [@media(hover:hover)]:hover:scale-110"
    >
      wow
    </button>
  )
}

// =============================================================================================
// Letters to play with: fridge magnets

const PHRASE = 'playing around'
const [playHead, playTail] = around(aboutCopy.taste, PHRASE)
const phraseTones: readonly (MagnetTone | null)[] = [
  'red',
  'yellow',
  'blue',
  'green',
  'orange',
  'purple',
  'pink',
  null,
  'blue',
  'orange',
  'green',
  'pink',
  'yellow',
  'purple',
]
const MAGNET_FILTER = 'ink-magnet'
/**
 * A magnet's pose: px from its place, degrees turned, and in the field's fourth channel how far
 * it is off the door (0 flat on it, 1 held in the fingers).
 */
const magnetSpring = springOf(spring(0.5, 0.4))
const dropSpring = springOf(spring(0.32, 0.25))
const SHOVE_REACH = 34
const shoveCap: Pose = { x: 300, y: 300, turn: 700, weight: 9 }
/** A slow wave runs along the phrase: each magnet rocks and bobs a beat after the one before. */
const WAVE_PERIOD = 6
const WAVE_LENGTH = 9
/** Off the door a magnet is this much larger for each step of lift. */
const LIFT_GROWS = 0.13
/** Stuck on: each magnet starts this far off the door, this long after the one before (s)... */
const STICK_LIFT = 3
const STICK_EVERY = 0.075
/** ...and is pulled in over this long, faster and faster, before it clacks flat. */
const STICK_FOR = 0.24
/** A magnet left somewhere stays this long after the last touch (s), then goes back. */
const LINGERS = 4
const HOME_EVERY = 0.07
/** How long the magnets wait for their face (ms) before going on without it. */
const FACE_WAIT = 2500
/** A press that moves less than this (px) is a click. */
const DRAG_FROM = 4

type Magnet = {
  where: 'off' | 'sticking' | 'home' | 'held' | 'placed'
  /** When it is stuck on, on the loop's clock, and where it is pulled in from. */
  stickAt: number
  from: Pose
  /** Where it was left, and when it goes home. */
  left: Pose
  homeAt: number
}

type Hold = {
  id: number
  index: number
  /** The pointer's offset from the magnet's pose, and how far it has moved. */
  dx: number
  dy: number
  moved: number
  /** How far the magnet may go from its place: it stays about the paragraph. */
  room: { left: number; right: number; top: number; bottom: number }
}

function MagnetLetters() {
  const root = useRef<HTMLDivElement>(null)
  const phrase = useRef<HTMLButtonElement>(null)
  const movers = useRef<(HTMLSpanElement | null)[]>([])
  const airs = useRef<(HTMLSpanElement | null)[]>([])
  const reduce = useReducedMotion()
  const dark = useDark()
  const tap = useTap(90)
  const letters = PHRASE.split('').flatMap((char, index) => (char === ' ' ? [] : [index]))
  const [rest] = useState(() => {
    const random = mulberry32(7)
    return PHRASE.split('').map((_, index) => ({
      turn: (index % 2 === 0 ? 1 : -1) * (1.5 + random() * 3.5),
      y: jitter(random) * 0.04,
    }))
  })
  // How a magnet sits with nothing moving: what reduced motion keeps.
  const stillPose = (index: number, em: number): Pose => ({
    x: 0,
    y: rest[index].y * em,
    turn: rest[index].turn,
    weight: 0,
  })
  const restPose = (index: number, seconds: number, em: number): Pose => {
    const phase = (seconds / WAVE_PERIOD - index / WAVE_LENGTH) * Math.PI * 2
    const still = stillPose(index, em)
    return {
      ...still,
      y: still.y + 0.025 * Math.sin(phase) * em,
      turn: still.turn + 1.8 * Math.cos(phase),
    }
  }
  const [field] = useState(() =>
    createField(PHRASE.split('').map((_, index) => stillPose(index, 16))),
  )
  const [magnets] = useState<Magnet[]>(() => {
    const random = mulberry32(23)
    return PHRASE.split('').map((_, index) => ({
      where: 'off',
      stickAt: 0,
      from: {
        x: jitter(random) * 9,
        y: -12 - random() * 6,
        turn: (index % 2 === 0 ? -1 : 1) * (12 + random() * 12),
        weight: STICK_LIFT,
      },
      left: { x: 0, y: 0, turn: 0, weight: 0 },
      homeAt: 0,
    }))
  })
  // The magnets' face has arrived (or isn't coming): they can be stuck on.
  const [cut, setCut] = useState(false)
  // On a 1x screen the filter's lighting speckles on letters this small, so it is left out.
  const [lit, setLit] = useState(true)
  const started = useRef(false)
  const last = useRef<{ x: number; y: number; t: number } | null>(null)
  const hold = useRef<Hold | null>(null)
  const flicked = useRef(new Set<number>())
  // Hops still to come, by letter: when each is due on the loop's clock. Never more than one a
  // letter, so a wave asked for twice is still one wave.
  const hops = useRef(new Map<number, number>())
  const clock = useRef(0)
  const em = useRef(16)
  const homing = useRef<ReturnType<typeof setTimeout>>(undefined)

  useLayoutEffect(() => {
    em.current = fontSizeOf(phrase.current)
    setLit(window.devicePixelRatio >= 2)
  }, [])
  useEffect(() => {
    let live = true
    void loadMagnetFace(PHRASE).then(() => {
      if (live) setCut(true)
    })
    // A face that is slow to come doesn't keep the magnets off the door: they go on in the page's
    // own, and take theirs in the same room when it arrives.
    const late = setTimeout(() => setCut(true), FACE_WAIT)
    const homes = homing
    return () => {
      live = false
      clearTimeout(late)
      clearTimeout(homes.current)
    }
  }, [])

  const paint = (index: number) => {
    const pose = poseOf(field, index)
    const lift = Math.max(0, pose.weight)
    const move = `translate(${pose.x.toFixed(2)}px, ${pose.y.toFixed(2)}px) rotate(${pose.turn.toFixed(2)}deg) scale(${(1 + LIFT_GROWS * lift).toFixed(3)})`
    const mover = movers.current[index]
    if (mover) {
      mover.style.transform = move
      mover.style.opacity = magnets[index].where === 'off' ? '0' : '1'
      mover.style.zIndex = magnets[index].where === 'held' ? '2' : lift > 0.05 ? '1' : ''
    }
    // Its shadow falls further and fainter the further it is off the door.
    const air = airs.current[index]
    if (air) {
      air.style.opacity = (Math.min(1, lift) * 0.3).toFixed(3)
      air.style.transform = `translate(${(2 + lift * 2).toFixed(2)}px, ${(3 + lift * 4).toFixed(2)}px)`
    }
  }
  // With reduced motion the magnets are simply on the door once their face is here.
  useEffect(() => {
    if (!reduce || !cut) return
    for (const index of letters) {
      if (magnets[index].where === 'off') magnets[index].where = 'home'
      paint(index)
    }
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- runs once, as the face arrives
  }, [reduce, cut])

  // Off screen the loop doesn't run, so nothing is stuck on: the magnets are simply on the door,
  // where the loop finds them when they come into view.
  useEffect(() => {
    if (reduce || !cut) return
    const timer = setTimeout(() => {
      if (started.current) return
      started.current = true
      for (const index of letters) {
        magnets[index].where = 'home'
        setPose(field, index, stillPose(index, em.current))
        paint(index)
      }
    }, LAND_AT + ENTERS_BY)
    return () => clearTimeout(timer)
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- runs once, as the face arrives
  }, [reduce, cut])

  /** Every magnet left somewhere goes home `after` seconds from now, one after another. */
  const sendHome = (after: number) => {
    let order = 0
    for (const index of letters)
      if (magnets[index].where === 'placed')
        magnets[index].homeAt = clock.current + after + order++ * HOME_EVERY
    if (!reduce) return
    // Nothing moves by itself with reduced motion: one timer puts them back, without the hop.
    clearTimeout(homing.current)
    homing.current = setTimeout(() => {
      for (const index of letters) {
        if (magnets[index].where !== 'placed') continue
        magnets[index].where = 'home'
        setPose(field, index, stillPose(index, em.current))
        paint(index)
      }
    }, after * 1000)
  }

  useFrames(
    phrase,
    (dt, seconds) => {
      clock.current = seconds
      // The entrance: once the paragraph is in and the face is here, they are stuck on in turn.
      if (!started.current && cut && seconds >= LAND_AT / 1000) {
        started.current = true
        for (const [order, index] of letters.entries())
          if (magnets[index].where === 'off') magnets[index].stickAt = seconds + order * STICK_EVERY
      }
      for (const [index, due] of hops.current) {
        if (seconds < due) continue
        hops.current.delete(index)
        kick(field, index, { y: -200, turn: index % 2 === 0 ? 140 : -140, weight: 7 }, shoveCap)
      }
      for (const index of letters) {
        const magnet = magnets[index]
        const home = restPose(index, seconds, em.current)
        if (magnet.where === 'off') {
          if (!started.current || seconds < magnet.stickAt) continue
          magnet.where = 'sticking'
        }
        if (magnet.where === 'sticking') {
          // Held off the door, a touch large and askew, it is pulled in faster and faster.
          const t = Math.min(1, (seconds - magnet.stickAt) / STICK_FOR)
          const away = 1 - t * t * t
          setPose(field, index, {
            x: home.x + magnet.from.x * away,
            y: home.y + magnet.from.y * away,
            turn: home.turn + magnet.from.turn * away,
            weight: magnet.from.weight * away,
          })
          if (t >= 1) {
            // It clacks flat and rocks once.
            magnet.where = 'home'
            setSpeed(field, index, { x: 0, y: 0, turn: -magnet.from.turn * 9, weight: -5 })
          }
        } else if (magnet.where === 'held')
          // It follows the pointer by itself; only its turn and its lift are on springs.
          stepLetter(field, index, { ...poseOf(field, index), turn: 0, weight: 1 }, dropSpring, dt)
        else if (magnet.where === 'placed') {
          if (seconds >= magnet.homeAt) {
            // Back to its place with a little hop off the door.
            magnet.where = 'home'
            kick(field, index, { weight: 7 }, shoveCap)
          } else stepLetter(field, index, magnet.left, dropSpring, dt)
        } else stepLetter(field, index, home, magnetSpring, dt)
        // A magnet is never behind the door.
        const pose = poseOf(field, index)
        if (pose.weight < -0.35) setPose(field, index, { weight: -0.35 })
        paint(index)
      }
    },
    !reduce,
  )

  const hopAll = () => {
    for (const [order, index] of letters.entries())
      if (!hops.current.has(index) && magnets[index].where === 'home')
        hops.current.set(index, clock.current + order * 0.045)
  }

  const letterAt = (target: EventTarget | null) => {
    const box = target instanceof Element ? target.closest('[data-letter]') : null
    const index = box instanceof HTMLElement ? Number(box.dataset.letter) : Number.NaN
    return Number.isInteger(index) ? index : null
  }

  /** The pointer hands a share of its speed to the magnets it brushes, nearest most. */
  const shove = (event: ReactPointerEvent) => {
    if (reduce || event.pointerType !== 'mouse') return
    const now = performance.now()
    const previous = last.current
    last.current = { x: event.clientX, y: event.clientY, t: now }
    if (!previous || now - previous.t > 120) return
    const dt = Math.max(8, now - previous.t) / 1000
    const vx = (event.clientX - previous.x) / dt
    const vy = (event.clientY - previous.y) / dt
    for (const index of letters) {
      if (hold.current?.index === index || magnets[index].where === 'off') continue
      const rect = movers.current[index]?.getBoundingClientRect()
      if (!rect) continue
      const distance = Math.hypot(
        rect.left + rect.width / 2 - event.clientX,
        rect.top + rect.height / 2 - event.clientY,
      )
      if (distance > SHOVE_REACH) continue
      const share = 0.3 * (1 - distance / SHOVE_REACH)
      kick(field, index, { x: vx * share, y: vy * share, turn: vx * share * 0.7 }, shoveCap)
    }
  }

  const flick = (index: number) => {
    tap()
    if (magnets[index].where === 'placed') {
      // A click on a magnet left somewhere sends it home.
      magnets[index].homeAt = clock.current
      if (reduce) sendHome(0)
      return
    }
    if (reduce) return
    // A full turn: the magnet is set a turn back, which looks the same, and springs round.
    const way = index % 2 === 0 ? 1 : -1
    const turn = poseOf(field, index).turn
    if (Math.abs(turn) < 200) setPose(field, index, { turn: turn - 360 * way })
    kick(field, index, { y: -220, weight: 7 }, shoveCap)
    flicked.current.add(index)
    if (flicked.current.size < letters.length) return
    // Every magnet flicked: the whole phrase hops, one after another.
    flicked.current.clear()
    play('success')
    hopAll()
  }

  const onPointerDown = (event: ReactPointerEvent) => {
    const index = letterAt(event.target)
    const where = index === null ? 'off' : magnets[index].where
    if (index === null || event.button !== 0 || hold.current || where === 'off') return
    wakeSound()
    const box = movers.current[index]?.parentElement?.getBoundingClientRect()
    const page = root.current?.getBoundingClientRect()
    if (!box || !page) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const pose = poseOf(field, index)
    const edge = em.current
    hold.current = {
      id: event.pointerId,
      index,
      dx: event.clientX - pose.x,
      dy: event.clientY - pose.y,
      moved: 0,
      room: {
        left: page.left - edge - box.left,
        right: page.right + edge - box.right,
        top: page.top - edge - box.top,
        bottom: page.bottom + edge * 1.5 - box.bottom,
      },
    }
  }

  const onPointerMove = (event: ReactPointerEvent) => {
    const held = hold.current
    if (!held || held.id !== event.pointerId) {
      shove(event)
      return
    }
    const pose = poseOf(field, held.index)
    const x = clamp(event.clientX - held.dx, held.room.left, held.room.right)
    const y = clamp(event.clientY - held.dy, held.room.top, held.room.bottom)
    held.moved += Math.hypot(x - pose.x, y - pose.y)
    if (held.moved < DRAG_FROM) return
    // Picked up: it comes off the door and goes where the pointer does.
    magnets[held.index].where = 'held'
    setPose(field, held.index, { x, y })
    setSpeed(field, held.index, { x: 0, y: 0 })
    if (reduce) {
      setPose(field, held.index, { turn: 0, weight: 1 })
      paint(held.index)
    }
    shove(event)
  }

  const letGo = (event: ReactPointerEvent) => {
    const held = hold.current
    if (!held || held.id !== event.pointerId) return
    hold.current = null
    const magnet = magnets[held.index]
    if (magnet.where !== 'held') {
      // It never left the door: a click.
      if (event.type === 'pointerup') flick(held.index)
      return
    }
    tap()
    const pose = poseOf(field, held.index)
    const home = stillPose(held.index, em.current)
    if (Math.hypot(pose.x - home.x, pose.y - home.y) < em.current * 0.4) magnet.where = 'home'
    else {
      // Left where it was let go, a little askew, as a magnet put down is.
      magnet.where = 'placed'
      magnet.left = { x: pose.x, y: pose.y, turn: home.turn * 2.4, weight: 0 }
    }
    if (reduce) {
      setPose(field, held.index, magnet.where === 'home' ? home : magnet.left)
      paint(held.index)
    }
    sendHome(LINGERS)
  }

  const onClick = (event: ReactMouseEvent) => {
    // A pointer's click was a magnet's own, on its pointer events. Enter or Space, which has no
    // magnet, hops them all.
    if (event.detail > 0) return
    wakeSound()
    tap()
    if (!reduce) hopAll()
  }

  const onKeyDown = (event: ReactKeyboardEvent) => {
    if (event.key === 'Escape') {
      sendHome(0)
      return
    }
    // The arrow keys shove the lot, as a hand swept through them would.
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[
      event.key
    ]
    if (!way || reduce) return
    event.preventDefault()
    if (!event.repeat) tap('subtle')
    for (const index of letters)
      if (magnets[index].where === 'home' || magnets[index].where === 'placed')
        kick(
          field,
          index,
          { x: way[0] * 170, y: way[1] * 170, turn: (way[0] || way[1]) * (index % 2 ? 150 : -90) },
          shoveCap,
        )
    sendHome(LINGERS)
  }

  return (
    <div ref={root}>
      <MagnetFilter id={MAGNET_FILTER} dark={dark} lit={lit} />
      <Para>
        {playHead}
        <button
          ref={phrase}
          type="button"
          aria-label={PHRASE}
          onClick={onClick}
          onKeyDown={onKeyDown}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={letGo}
          onPointerCancel={letGo}
          onPointerLeave={() => {
            last.current = null
          }}
          className="inline cursor-grab rounded-sm select-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus-ring active:cursor-grabbing"
        >
          {/* Each word holds together, so the line only breaks between words. */}
          {PHRASE.split(' ').map((part, word, words) => {
            const offset = words.slice(0, word).join(' ').length + (word > 0 ? 1 : 0)
            return (
              <span key={part} className="whitespace-nowrap">
                {word > 0 && ' '}
                {part.split('').map((char, at) => {
                  const index = offset + at
                  const tone = phraseTones[index] ?? 'red'
                  return (
                    // The magnet's room: its advance in its own face, whether or not the face has
                    // arrived, and a line of its own height, so the text's line stays as it is.
                    // Only the magnet takes the pointer, wherever it has got to, not its room.
                    <span
                      key={index}
                      data-letter={index}
                      aria-hidden="true"
                      className="pointer-events-none mx-[0.035em] inline-block touch-none text-center leading-none font-bold"
                      style={{
                        width: `${magnetAdvance(char)}em`,
                        fontSize: `${MAGNET_SIZE}em`,
                        fontFamily: `"${MAGNET_FAMILY}", Allo, sans-serif`,
                      }}
                    >
                      <span
                        ref={(element) => {
                          movers.current[index] = element
                        }}
                        className="pointer-events-auto relative -mx-[1em] inline-block will-change-transform"
                        style={{ opacity: 0 }}
                      >
                        <span
                          ref={(element) => {
                            airs.current[index] = element
                          }}
                          className="ink-magnet-air absolute inset-0"
                          style={{ opacity: 0 }}
                        >
                          {char}
                        </span>
                        <span
                          className="relative inline-block"
                          style={{
                            color: magnetTones[tone][dark ? 1 : 0],
                            filter: `url(#${MAGNET_FILTER})`,
                          }}
                        >
                          {char}
                        </span>
                      </span>
                    </span>
                  )
                })}
              </span>
            )
          })}
        </button>
        {playTail}
      </Para>
    </div>
  )
}

// =============================================================================================

export const concepts: InlineConcept[] = [
  {
    id: 'ink-messy-tidies',
    name: 'Messy, in five typefaces',
    lens: 'Motion',
    note: '“messy” is set in five kinds of type at once (blackletter, script, slab, mono, didone to begin with), some bold, some light, some italic, each letter askew and drifting slowly where it sits. Press it and every letter spins through faces like a slot machine’s reels, stopping one after another on five new ones. Point at it (or tab to it) and the letters straighten up.',
    changed:
      'The coloured letters were too like the fridge magnets, so each letter is now a different kind of typeface, weight and slant, in the text’s own ink. A press no longer shakes the word: the letters reel through faces and settle on a new set.',
    credits: `Faces from Google Fonts (all OFL): ${[...new Set(faces.map((face) => face.family))].join(', ')}.`,
    Demo: MessyFaces,
  },
  {
    id: 'ink-wow-pop',
    name: '“wow”, popped',
    lens: 'Motion',
    note: 'The last beat: “wow” in an iridescent fill whose hues never stop sliding, with a sheen crossing it. Hover to tilt it under the pointer. Press it and a glimm wave rises out of the word and spreads through the paragraph, bending the text as it passes where the browser draws HTML into a canvas (Chrome 157 and later); elsewhere the band of colour passes over still text. Six fills to pick from under it. glimm has no setting for a wave that starts at a point: its band always enters at an edge of its box. So the box’s foot sits under “wow” and a deeply curved band comes up through the word first.',
    changed:
      'The wave now comes out of “wow” itself, as an arc that grows from the word and fades as it spreads, where it used to cross from the paragraph’s right edge. The fill is a traditional iridescent one, with six to pick from; a press no longer swaps it, the fill just rushes on.',
    credits: 'glimm by Noman (MIT).',
    Demo: WowPop,
  },
  {
    id: 'ink-letters-shove',
    name: 'Fridge magnets to play with',
    lens: 'Motion',
    note: '“playing around” is spelled in fridge magnets: moulded plastic letters with a rounded, glossy edge and a soft shadow on the wall, stuck on one after another as the paragraph comes in, then rocking very slightly. Brush the pointer through them to shove them about, drag one off and leave it somewhere (they go back by themselves after a few seconds, or on Escape), click one to flick it into a spin; Enter hops them and the arrow keys shove them from the keyboard.',
    changed:
      'The sticker letters are now fridge magnets with real depth, and the Fridge-magnet “Imo” card was merged into this one: the magnets spell “playing around”, not the name. They are stuck on one by one, and a drag now picks one up and moves it.',
    credits: 'Corben by Vernon Adams (OFL, Google Fonts).',
    Demo: MagnetLetters,
  },
]
