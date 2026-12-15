import { play } from 'cuelume'
import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef } from 'react'
import type { KeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'

import { wakeSound } from '#/lib/sound'
import { swiftui, toMotion } from '#/lib/transition'

import { Para } from '../kit'
import { useBeat, useLive } from './ambient'
import { useAfter } from './shared'

// "wow" with a tin toy's brass key in its last letter. Winding the key (drag it round, hold it,
// or just click it) swells the "o": the more it is wound, the bigger the wow. Let go and the
// letters hop while the key runs down and the "o" shrinks back. Nothing around it moves: the
// letters grow and shift by transform inside the room the word already has.

const maxTurns = 4
/** How much larger the "o" gets, fully wound. */
const swell = 0.85
/** The "o"'s scale for a winding, in degrees: quick at first, so even one turn shows. */
const grown = (wound: number) => 1 + swell * Math.pow(wound / (maxTurns * 360), 0.6)

function WindUpWow() {
  const reduce = useReducedMotion()
  const out = useAfter(1000)
  const word = useRef<HTMLSpanElement>(null)
  const live = useLive(word)
  const bow = useRef<HTMLSpanElement>(null)
  const hub = useRef<HTMLButtonElement>(null)
  const glyphs = useRef<(HTMLSpanElement | null)[]>([])
  const tail = useRef<HTMLSpanElement>(null)
  const baseline = useRef<HTMLSpanElement>(null)
  // The key's turn in degrees; the turns stored are what's been wound and not yet run down.
  const angle = useRef(0)
  const wound = useRef(0)
  const held = useRef<{ last: number; pointer: number | null; at: number | null } | null>(null)
  const frame = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  // Whether a hand or the toy itself has it now, and whether it makes a sound (by itself, never).
  const busy = useRef(false)
  const quiet = useRef(false)

  const tick = () => {
    if (!quiet.current) play('tap', { emphasis: 'subtle' })
  }
  const paintKey = () => {
    if (bow.current) bow.current.style.transform = `rotateX(${angle.current}deg)`
  }
  /** Draws the word: the "o" at `scale` from its foot, what follows moved along, each letter hopped. */
  const paintWord = (scale: number, hop: (index: number) => number) => {
    const [first, middle, last] = glyphs.current
    if (!first || !middle || !last) return
    // The "o" grows from where it meets the baseline, on the side of the first "w".
    const foot = (baseline.current?.offsetTop ?? middle.offsetHeight * 0.7) - middle.offsetTop
    middle.style.transformOrigin = `0 ${foot}px`
    first.style.transform = `translateY(${-hop(0)}em)`
    middle.style.transform = `translateY(${-hop(1)}em) scale(${scale.toFixed(3)})`
    last.style.transform = `translateY(${-hop(2)}em)`
    if (tail.current)
      tail.current.style.transform = `translateX(${(middle.offsetWidth * (scale - 1)).toFixed(2)}px)`
  }
  const still = () => 0
  const rest = () => {
    for (const glyph of glyphs.current) if (glyph) glyph.style.transform = ''
    if (tail.current) tail.current.style.transform = ''
    busy.current = false
  }
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current)
      clearTimeout(timer.current)
    },
    [],
  )

  /** Adds `degrees` of winding, ticking each quarter turn, up to four turns. */
  const wind = (degrees: number) => {
    const before = wound.current
    wound.current = Math.max(0, Math.min(maxTurns * 360, wound.current + degrees))
    angle.current += wound.current - before
    if (Math.floor(wound.current / 90) !== Math.floor(before / 90)) tick()
    paintKey()
    paintWord(grown(wound.current), still)
  }

  const pointerAngle = (x: number, y: number) => {
    const box = hub.current?.getBoundingClientRect()
    if (!box) return 0
    return (
      (Math.atan2(y - (box.top + box.height / 2), x - (box.left + box.width / 2)) * 180) / Math.PI
    )
  }

  /** A hand takes the key: whatever was running stops where it is, and winding goes on from there. */
  const startHold = (pointer: number | null, x: number, y: number) => {
    cancelAnimationFrame(frame.current)
    clearTimeout(timer.current)
    busy.current = true
    quiet.current = false
    wakeSound()
    held.current = { last: pointerAngle(x, y), pointer, at: null }
    // Held still, it winds itself at a turn a second.
    const step = (now: number) => {
      const state = held.current
      if (!state) return
      if (state.at !== null) wind(((now - state.at) / 1000) * 360)
      state.at = now
      frame.current = requestAnimationFrame(step)
    }
    frame.current = requestAnimationFrame(step)
  }

  /** Lets the key go: the letters live for 1.5 s a turn while it unwinds, slowing as it runs down. */
  const run = () => {
    cancelAnimationFrame(frame.current)
    const turns = wound.current / 360
    if (turns < 0.05) return rest()
    if (reduce) {
      // No hopping: the "o" holds its size a moment, then the word is as it was.
      paintWord(grown(wound.current), still)
      wound.current = 0
      timer.current = setTimeout(rest, 900)
      return
    }
    const duration = Math.max(0.9, turns * 1.5)
    const startAngle = angle.current
    const startWound = wound.current
    let start: number | null = null
    const step = (now: number) => {
      start ??= now
      const time = (now - start) / 1000
      const t = Math.min(1, time / duration)
      const unwound = 1 - (1 - t) * (1 - t)
      angle.current = startAngle - startWound * unwound
      wound.current = startWound * (1 - unwound)
      paintKey()
      const energy = 1 - t
      // The "o" shrinks back with the spring, quivering a little while there's go in it.
      const scale = grown(wound.current) * (1 + Math.sin(time * 16) * 0.035 * energy)
      paintWord(scale, (index) => {
        const phase = time * 4.2 - index * 0.34
        return Math.max(0, Math.sin(phase * Math.PI)) * 0.17 * energy
      })
      if (t < 1) {
        frame.current = requestAnimationFrame(step)
        return
      }
      wound.current = 0
      lastHop()
    }
    frame.current = requestAnimationFrame(step)
  }

  /** A last little hop as the spring runs out, and a final tap. */
  const lastHop = () => {
    let start: number | null = null
    tick()
    const hop = (now: number) => {
      start ??= now
      const t = Math.min(1, (now - start) / 320)
      paintWord(1, () => Math.sin(t * Math.PI) * 0.08)
      if (t < 1) frame.current = requestAnimationFrame(hop)
      else rest()
    }
    frame.current = requestAnimationFrame(hop)
  }

  const release = () => {
    if (!held.current) return
    held.current = null
    // A click alone is a small wind: three quarters of a turn at least.
    if (wound.current < 270) wind(270 - wound.current)
    run()
  }

  // Every so often the key gives itself half a turn and lets go, silently: a small wow to show
  // what it does.
  useBeat(live, 9000, () => {
    if (busy.current) return
    busy.current = true
    quiet.current = true
    let start: number | null = null
    const step = (now: number) => {
      start ??= now
      const t = Math.min(1, (now - start) / 700)
      wind(200 * t - wound.current)
      if (t < 1) frame.current = requestAnimationFrame(step)
      else run()
    }
    frame.current = requestAnimationFrame(step)
  })

  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    startHold(event.pointerId, event.clientX, event.clientY)
  }
  const onPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const state = held.current
    if (!state || state.pointer !== event.pointerId) return
    const next = pointerAngle(event.clientX, event.clientY)
    let delta = next - state.last
    if (delta > 180) delta -= 360
    if (delta < -180) delta += 360
    state.last = next
    // Dragging round the hub turns it 1:1, either way (back unwinds).
    wind(delta)
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== ' ' && event.key !== 'Enter') return
    event.preventDefault()
    if (!held.current && !event.repeat) startHold(null, 0, 0)
  }
  const onKeyUp = (event: KeyboardEvent) => {
    if (event.key !== ' ' && event.key !== 'Enter') return
    event.preventDefault()
    release()
  }

  const glyph = (index: number) => (element: HTMLSpanElement | null) => {
    glyphs.current[index] = element
  }
  const letter = 'inline-block will-change-transform'
  return (
    <span ref={word} className="group relative inline-block whitespace-nowrap">
      <span className="font-semibold text-neutral-900 dark:text-neutral-100">
        <span ref={glyph(0)} className={letter}>
          w
        </span>
        <span ref={glyph(1)} className={letter}>
          o
        </span>
        {/* Marks the baseline, for the "o" to grow from. */}
        <span ref={baseline} aria-hidden="true" className="inline-block size-0" />
      </span>
      {/* What follows the "o" moves along as it grows: the last letter, its key and the stop. */}
      <span ref={tail} className="relative inline-block will-change-transform">
        <span className="relative mr-[0.58em] inline-block font-semibold text-neutral-900 dark:text-neutral-100">
          <span ref={glyph(2)} className={letter}>
            w
          </span>
          {/* The key: a stem out of the last letter and a brass bow that turns about it. */}
          <motion.span
            aria-hidden="true"
            className="absolute top-[58%] left-[calc(100%-0.12em)] z-0 block"
            initial={{ x: '-0.3em', rotate: 12, opacity: 0 }}
            animate={
              out || reduce
                ? { x: 0, rotate: 0, opacity: 1 }
                : { x: '-0.3em', rotate: 12, opacity: 0 }
            }
            transition={reduce ? { duration: 0 } : toMotion(swiftui.snappy)}
          >
            <span className="objects-key-stem absolute top-[-1.25px] left-0 block h-[2.5px] w-[0.3em] rounded-full" />
            <span className="absolute top-[-0.5em] left-[0.2em] block h-[1em] w-[0.42em] origin-left transition-transform duration-300 ease-out [perspective:40px] group-hover:scale-[1.18] group-hover:rotate-[8deg]">
              <span ref={bow} className="absolute inset-0 block [transform-style:preserve-3d]">
                <span className="objects-key-lobe absolute inset-x-0 top-0 block h-[46%] rounded-[50%]" />
                <span className="objects-key-lobe absolute inset-x-0 bottom-0 block h-[46%] rounded-[50%]" />
                <span className="objects-key-stem absolute top-1/2 left-1/2 block size-[0.18em] -translate-1/2 rounded-full" />
              </span>
            </span>
          </motion.span>
          <button
            ref={hub}
            type="button"
            aria-label="Wind up the wow: hold or drag to wind, let go to play"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={release}
            onPointerCancel={release}
            onKeyDown={onKeyDown}
            onKeyUp={onKeyUp}
            onBlur={release}
            className="absolute top-[58%] left-[calc(100%+0.02em)] z-20 block h-[1.2em] w-[0.8em] -translate-y-1/2 cursor-grab touch-none rounded-md outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring active:cursor-grabbing"
          />
        </span>
        .”
      </span>
    </span>
  )
}

function WindUpDemo() {
  return (
    <Para>
      I want you to guess my taste in design and engineering from just playing around with this
      site. I’m the type of guy who cares less about what I’m building and more <em>how</em> to make
      it leave a lasting impression, something that inspires people and genuinely makes them say “
      <WindUpWow />
    </Para>
  )
}

export const windUpDemo = WindUpDemo
