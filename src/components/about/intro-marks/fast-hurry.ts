import { springOf, stepSprings } from '#/lib/flight-springs'
import type { Spring } from '#/lib/flight-springs'
import { spring, swiftui } from '#/lib/transition'

// The lean the pointer adds to each letter of “fast-paced”, over the lean the word rests at in
// CSS: a dash on a press, and the pointer's own speed while it moves across the word. Each letter
// follows the lean asked for a beat behind the one before it, so a dash runs through the word.

const LEAN_LIMIT = 14
const dash = springOf(spring(0.24))
const chase = springOf(swiftui.interactive)
const brake = springOf(swiftui.snappy)
/** How far behind the letter before it each letter follows, in seconds. */
const STAGGER = 0.025

/** The word's weight at rest; a lean makes the letters heavier. */
export const FAST_WEIGHT = 650
export const fastWeight = (weight: number) => `'wght' ${Number(weight.toFixed(1))}`

type Ask = { at: number; lean: number; spring: Spring }

export function createHurry(count: number) {
  const letters: (HTMLSpanElement | null)[] = []
  const state = {
    values: Array.from({ length: count }, () => 0),
    velocities: Array.from({ length: count }, () => 0),
  }
  const reach = count * STAGGER * 1000
  // The lean asked for over time, in order, so each letter can follow it a beat behind.
  let history: Ask[] = []
  let frame = 0
  let last = 0
  let settledSince = 0

  const ask = (lean: number, spring: Spring, at = performance.now()) => {
    const now = performance.now()
    // Asks every letter has passed are done with, but for the newest of them, which still holds.
    const held = history.filter((each) => each.at <= now - reach).at(-1)
    history = history.filter((each) => each.at > now - reach)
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
      el.style.fontVariationSettings = fastWeight(FAST_WEIGHT + 150 * amount)
      el.style.letterSpacing = `${-0.04 * amount}em`
      el.style.textShadow = `${(0.07 + 0.08 * amount) * behind}em 0 0 color-mix(in srgb, currentColor ${26 + 10 * amount}%, transparent), ${(0.15 + 0.18 * amount) * behind}em 0 0 color-mix(in srgb, currentColor ${11 + 10 * amount}%, transparent)`
    }
  }

  function tick(now: number) {
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60)
    last = now
    const asks = state.values.map((_, index) => askedAt(now - index * STAGGER * 1000))
    const settled = stepSprings(
      state,
      asks.map((each) => each.lean),
      asks.map((each) => each.spring),
      asks.map(() => 0.02),
      dt,
    )
    paint()
    const newest = history.at(-1)
    if (settled && (!newest || now - newest.at > reach + 50)) {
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
      last = 0
    },
  }
}
