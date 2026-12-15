import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

import { springOf, stepSprings } from '#/lib/flight-springs'
import type { Spring } from '#/lib/flight-springs'
import { swiftui } from '#/lib/transition'

import { Lead, Para, aboutCopy } from '../kit'
import { useCalm, useLive } from '../work/live'
import { ChoiceChips, LAND_AT, Letters, cssVars, lettersOf } from './shared'

import './type-a.css'

// Play-dough: a phrase in dough's colours, a little heavy and soft. Letters near the pointer
// swell heavier, as a thumb pressed into dough, and now and then a sheen passes along the phrase
// by itself, so it looks like something to touch.

const SIGMA = 28
const REACH = 60
// The falloff at the reach, taken off so a letter's swell meets zero there rather than jumping.
const FLOOR = Math.exp(-(REACH * REACH) / (2 * SIGMA * SIGMA))
const falloff = (distance: number) =>
  Math.max(0, (Math.exp(-(distance * distance) / (2 * SIGMA * SIGMA)) - FLOOR) / (1 - FLOOR))
const press = springOf(swiftui.snappy)
const release = springOf(swiftui.smooth)
/** The entrance's one firm pass, and the sheen's slow ones: how long each takes to cross. */
const SWEEP_MS = 600
const SHEEN_MS = 2600
/** The pause between one sheen and the next. */
const SHEEN_EVERY = 3400
// The sheen is a soft band about four letters wide.
const sheenBand = (letters: number) => Math.exp(-(letters * letters) / (2 * 2.2 * 2.2))
// Dough's colours along the phrase: berry at its start through coral to tangerine at its end.
const HUES = { from: 350, to: 412 }

type Point = { x: number; y: number }

/**
 * The dough, run outside React. A letter has two numbers: how hard it is pressed (0 to 1, on a
 * spring toward what the pointer, or the entrance's invisible one, asks of it) and how much of the
 * passing sheen lies on it. Both are painted into the letter as `--p` and `--s`, which the
 * stylesheet turns into weight, fit and colour. It runs only while something moves.
 */
function createDough(count: number) {
  const letters: (HTMLSpanElement | null)[] = []
  const state = {
    values: Array.from({ length: count }, () => 0),
    velocities: Array.from({ length: count }, () => 0),
  }
  let centres: Point[] = []
  let pointer: Point | null = null
  let sweep: { from: number; start: number } | null = null
  let sheen: number | null = null
  let ambient = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let frame = 0
  let last = 0

  const measure = () => {
    centres = letters.map((el) => {
      const box = el?.getBoundingClientRect()
      return box ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : { x: 0, y: 0 }
    })
  }

  const paint = (sheens: number[]) => {
    for (const [index, el] of letters.entries()) {
      if (!el) continue
      const pressed = state.values[index] ?? 0
      const lit = sheens[index] ?? 0
      if (pressed < 0.002) el.style.removeProperty('--p')
      else el.style.setProperty('--p', pressed.toFixed(3))
      if (lit < 0.002) el.style.removeProperty('--s')
      else el.style.setProperty('--s', lit.toFixed(3))
    }
  }

  const wake = () => {
    if (!frame) frame = requestAnimationFrame(tick)
  }
  // The next sheen sets off once the last has gone and nothing has touched the phrase since.
  const queueSheen = (after: number) => {
    clearTimeout(timer)
    if (!ambient) return
    timer = setTimeout(() => {
      if (!ambient || pointer || sweep) return queueSheen(SHEEN_EVERY)
      sheen = performance.now()
      wake()
    }, after)
  }

  function tick(now: number) {
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60)
    last = now
    const first = centres[0]
    const final = centres.at(-1)
    const step =
      first && final && centres.length > 1
        ? Math.min(Math.max(Math.abs(final.x - first.x) / (centres.length - 1), 6), 10)
        : 8
    const sweepAt = sweep ? (now - sweep.start) / SWEEP_MS : 1
    if (sweepAt >= 1) sweep = null
    const targets = state.values.map((_, index) => {
      let target = 0
      const centre = centres[index]
      if (pointer && centre)
        target = falloff(Math.hypot(pointer.x - centre.x, pointer.y - centre.y))
      if (sweep) {
        // An invisible pointer passing along the letters in reading order, so it follows a
        // phrase that wraps; a little lighter than a real one, a breath.
        const at = sweep.from - 3 + (count + 6 - sweep.from) * sweepAt
        target = Math.max(target, 0.8 * falloff((index - at) * step))
      }
      return target
    })
    // The sheen is a place, not a spring: it glides at one speed and eases in and out at the
    // ends, where it is off the phrase anyway.
    let sheens: number[] = []
    if (sheen !== null) {
      const through = (now - sheen) / SHEEN_MS
      if (through >= 1 || pointer) {
        sheen = null
        queueSheen(SHEEN_EVERY)
      } else {
        const at = -5 + (count + 9) * through
        sheens = state.values.map((_, index) => sheenBand(index - at))
      }
    }
    const spring: Spring = pointer ? press : release
    const settled = stepSprings(
      state,
      targets,
      targets.map(() => spring),
      targets.map(() => 0.002),
      dt,
    )
    paint(sheens)
    if (settled && !pointer && !sweep && sheen === null) {
      frame = 0
      last = 0
      return
    }
    frame = requestAnimationFrame(tick)
  }

  return {
    letters,
    measure,
    point(next: Point | null) {
      if (next && !pointer) measure()
      pointer = next
      wake()
    },
    sweepFrom(from: number) {
      measure()
      sweep = { from, start: performance.now() }
      wake()
    },
    /** Lets the sheen pass by itself, or stops it where it is going next. */
    shimmer(on: boolean, first = SHEEN_EVERY) {
      if (on === ambient) return
      ambient = on
      if (on) queueSheen(first)
      else clearTimeout(timer)
    },
    nearest(x: number, y: number) {
      let best = 0
      let bestDistance = Infinity
      for (const [index, centre] of centres.entries()) {
        const distance = Math.hypot(centre.x - x, centre.y - y)
        if (distance < bestDistance) {
          best = index
          bestDistance = distance
        }
      }
      return best
    },
    pointing: () => pointer !== null,
    stop() {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
      ambient = false
      frame = 0
      last = 0
    },
  }
}

// The hidden copy that sets each word's box wears the letters' resting weight.
const restSizer = { fontVariationSettings: "'wght' 540, 'opsz' 16" }

export function Dough({ text }: { text: string }) {
  const reduced = useCalm()
  const count = lettersOf(text).length
  const [dough] = useState(() => createDough(count))
  const host = useRef<HTMLSpanElement>(null)
  const live = useLive(host)
  const down = useRef<{ x: number; y: number; at: number } | null>(null)

  useEffect(() => {
    if (reduced) return
    const timer = window.setTimeout(() => dough.sweepFrom(0), LAND_AT)
    const onScroll = () => {
      if (dough.pointing()) dough.measure()
    }
    window.addEventListener('scroll', onScroll, { passive: true, capture: true })
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('scroll', onScroll, { capture: true })
      dough.stop()
    }
  }, [dough, reduced])
  // The sheen passes only while the phrase is on screen; the first one soon after the entrance.
  useEffect(() => {
    dough.shimmer(live, LAND_AT + 1500)
    return () => dough.shimmer(false)
  }, [dough, live])

  const onPointerDown = (event: ReactPointerEvent<HTMLSpanElement>) => {
    if (event.pointerType === 'mouse') return
    event.currentTarget.setPointerCapture(event.pointerId)
    down.current = { x: event.clientX, y: event.clientY, at: performance.now() }
    dough.point({ x: event.clientX, y: event.clientY })
  }
  const onPointerMove = (event: ReactPointerEvent<HTMLSpanElement>) => {
    if (event.pointerType !== 'mouse' && !down.current) return
    dough.point({ x: event.clientX, y: event.clientY })
  }
  const onPointerEnd = (event: ReactPointerEvent<HTMLSpanElement>) => {
    const start = down.current
    down.current = null
    dough.point(null)
    // A tap sends one firm pass from the letter it landed on.
    if (
      event.type === 'pointerup' &&
      event.pointerType !== 'mouse' &&
      start &&
      Math.hypot(event.clientX - start.x, event.clientY - start.y) < 8 &&
      performance.now() - start.at < 350
    )
      dough.sweepFrom(dough.nearest(event.clientX, event.clientY))
  }
  // Without motion the phrase keeps its colours and its weight, and holds still.
  const handlers = reduced
    ? {}
    : {
        onPointerDown,
        onPointerMove,
        onPointerUp: onPointerEnd,
        onPointerCancel: onPointerEnd,
        onPointerLeave: (event: ReactPointerEvent<HTMLSpanElement>) => {
          if (event.pointerType === 'mouse') onPointerEnd(event)
        },
      }

  return (
    <span ref={host} className="type-dough touch-none" {...handlers}>
      <Letters
        text={text}
        align="center"
        sizer={restSizer}
        letter={(char, index) => (
          <span
            key={index}
            ref={(el) => {
              dough.letters[index] = el
            }}
            className="type-dough-letter"
            style={cssVars({
              '--h': String(
                Math.round(HUES.from + ((HUES.to - HUES.from) * index) / Math.max(1, count - 1)),
              ),
            })}
          >
            {char}
          </span>
        )}
      />
    </span>
  )
}

const cut = (text: string, phrase: string) => {
  const at = text.indexOf(phrase)
  return [text.slice(0, at), text.slice(at + phrase.length)] as const
}
const phrases = ['playing around with this site', 'design engineer'] as const
type Phrase = (typeof phrases)[number]

export function PlayDough() {
  const [phrase, setPhrase] = useState<Phrase>('playing around with this site')
  const [before, after] = cut(
    phrase === 'design engineer' ? aboutCopy.intro : aboutCopy.taste,
    phrase,
  )
  const dough = (
    <>
      {before}
      <Dough key={phrase} text={phrase} />
      {after}
    </>
  )
  return (
    <div>
      <div className="space-y-8">
        <Lead>{phrase === 'design engineer' ? dough : aboutCopy.intro}</Lead>
        <Para>{phrase === 'design engineer' ? aboutCopy.taste : dough}</Para>
      </div>
      <ChoiceChips label="Phrase" options={phrases} value={phrase} onChange={setPhrase} />
    </div>
  )
}
