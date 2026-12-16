import { play } from 'cuelume'
import { useReducedMotion } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'

import { springOf } from '#/lib/flight-springs'
import { wakeSound } from '#/lib/sound'
import { spring, swiftui } from '#/lib/transition'

import { faceFamily, loadFaces } from '../ink/faces'
import type { Face, Letter } from '../ink/faces'
import { createField, poseOf, setPose, setSpeed, stepLetter, useFrames } from '../ink/field'
import type { Pose } from '../ink/field'
import { LAND_AT, jitter, mulberry32, useCanHover } from '../ink/pen'

// “messy” in five typefaces (ink-messy-tidies), as the word alone. The concept's own component
// holds its whole paragraph, so this is that component with the paragraph taken off it and
// nothing else changed: its settings, its loop and its button are the concept's.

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

const MESSY = 'messy'
const messyLetters: readonly Letter[] = ['m', 'e', 's', 's', 'y']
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

export function MessyWord() {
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
  )
}
