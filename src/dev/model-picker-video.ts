import { gesturePath } from '#/doohickeys/model-picker/demo'
import type { Gesture } from '#/doohickeys/model-picker/demo'
import type { WheelKey } from '#/doohickeys/model-picker/picker-wheels'

/**
 * The Model Picker's demo video (`/dev/model-picker-video`, recorded by
 * `tools/model-picker-video/record.ts`): one choreographed loop of a hand on a trackpad, which
 * opens the picker, turns its wheels and closes it again, ending exactly where it starts. Each turn
 * goes into the wheel's real motion through `PickerWheels.drive`, as the homepage card's demo
 * (`demo.ts`) does; the pointer is a drawn macOS arrow that the page moves along `cursorAt`, and
 * hovers what's under it with pointer events of its own, so the picker opens, shows a wheel's
 * neighbours and keeps the wheel under the pointer as it would for a mouse.
 */

/** A push past a wheel's end, `rows` of scroll past it (negative past the top), and back. */
export type Push = { key: WheelKey; kind: 'push'; rows: number; ms: number }

/** Where the pointer goes: its resting place, the closed pill, or a point on a wheel's row. */
export type Target =
  | { at: 'home' }
  | { at: 'pill'; x: number; y: number }
  | { at: WheelKey; x: number; y: number }

export type Step =
  | { kind: 'rest'; ms: number }
  /** A move over `ms`, bowed `bow` of its length to its left, overshooting by `overshoot` px. */
  | { kind: 'move'; to: Target; ms: number; bow: number; overshoot: number }
  | { kind: 'turn'; gesture: Gesture | Push }

/**
 * The loop, from Claude Opus 5.5 at Medium (`firstPick`) back to it: in to the pill, which opens;
 * a slow drag of the tier, Opus to Sonnet, its hold and click and the popover widening around the
 * pointer; a flick back up to Fable, the version and effort waiting for it to settle; a push past
 * the top that leans the popover and springs back; Claude over to Gemini (Hydrogen 4, the name's
 * columns swapping) and back, which comes back to Fable as it was left; a slower drag down past
 * Mythos to Opus; and out, closing it.
 */
export const steps: readonly Step[] = [
  { kind: 'rest', ms: 450 },
  { kind: 'move', to: { at: 'pill', x: 0.6, y: 0.6 }, ms: 950, bow: 0.12, overshoot: 4 },
  { kind: 'rest', ms: 380 },
  { kind: 'move', to: { at: 'tier', x: 0.5, y: 0.62 }, ms: 500, bow: -0.18, overshoot: 2 },
  { kind: 'rest', ms: 300 },
  { kind: 'turn', gesture: { key: 'tier', kind: 'drag', rows: 1, speed: 1.25, feint: 0.24 } },
  { kind: 'rest', ms: 520 },
  { kind: 'turn', gesture: { key: 'tier', kind: 'flick', rows: -3, tau: 0.24 } },
  { kind: 'rest', ms: 400 },
  { kind: 'turn', gesture: { key: 'tier', kind: 'push', rows: -0.9, ms: 600 } },
  { kind: 'rest', ms: 320 },
  { kind: 'move', to: { at: 'lab', x: 0.5, y: 0.6 }, ms: 520, bow: 0.15, overshoot: 2 },
  { kind: 'rest', ms: 250 },
  { kind: 'turn', gesture: { key: 'lab', kind: 'drag', rows: 1, speed: 1.3, feint: 0 } },
  { kind: 'rest', ms: 800 },
  { kind: 'turn', gesture: { key: 'lab', kind: 'drag', rows: -1, speed: 1.5, feint: 0 } },
  { kind: 'rest', ms: 520 },
  { kind: 'move', to: { at: 'tier', x: 0.45, y: 0.6 }, ms: 500, bow: -0.16, overshoot: 2 },
  { kind: 'rest', ms: 250 },
  { kind: 'turn', gesture: { key: 'tier', kind: 'drag', rows: 2, speed: 1.7, feint: 0 } },
  { kind: 'rest', ms: 560 },
  { kind: 'move', to: { at: 'home' }, ms: 1050, bow: 0.1, overshoot: 0 },
  { kind: 'rest', ms: 650 },
]

/** How long a turn's scroll takes, in ms: when `gesturePath` says it's there. */
export function turnLength(gesture: Gesture | Push) {
  if (gesture.kind === 'push') return gesture.ms
  if (gesture.kind === 'flick') return gesture.tau * 1000 * Math.log(Math.abs(gesture.rows) / 0.02)
  const feint = gesture.feint > 0 ? (gesture.feint / gesture.speed) * 1600 : 0
  return feint * 2 + (Math.abs(gesture.rows) / gesture.speed) * 1000
}

const stepLength = (step: Step) => (step.kind === 'turn' ? turnLength(step.gesture) : step.ms)

/** Each step's start, in ms from the loop's, and the loop's length. */
export function timeline(all: readonly Step[] = steps) {
  const starts: number[] = []
  let at = 0
  for (const step of all) {
    starts.push(at)
    at += stepLength(step)
  }
  return { starts, length: at }
}

/** Where a turn has the scroll `t` ms in, from row `from`: a gesture's path, or a push's. */
export function turnPath(gesture: Gesture | Push, from: number) {
  if (gesture.kind !== 'push') return gesturePath(gesture, from)
  // Fingers press past the end and ease off: out over 45%, a moment's hold, back over 45%.
  return (t: number) => {
    const u = t / gesture.ms
    if (u >= 1) return { top: from, done: true }
    const out = u < 0.45 ? smooth(u / 0.45) : u < 0.55 ? 1 : smooth((1 - u) / 0.45)
    return { top: from + gesture.rows * out, done: false }
  }
}

type Point = { x: number; y: number }

/** Minimum jerk, 0 to 1 with no speed at either end: how a hand reaches. */
const smooth = (u: number) => {
  const v = Math.min(Math.max(u, 0), 1)
  return v * v * v * (10 + v * (-15 + 6 * v))
}

/**
 * Where a move from `from` to `to` has the pointer at `u` of the way (0 to 1): a reach that speeds
 * up early and slows long into its end, bowed to one side as a wrist's arc, a few px past the
 * target and back, as a hand lands.
 */
export function movePoint(
  from: Point,
  to: Point,
  u: number,
  { bow, overshoot }: { bow: number; overshoot: number },
): Point {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const length = Math.hypot(dx, dy)
  if (length < 1e-6) return to
  const along = { x: dx / length, y: dy / length }
  const past = { x: to.x + along.x * overshoot, y: to.y + along.y * overshoot }
  const reach = overshoot > 0 ? 0.84 : 1
  if (u >= 1) return to
  if (u >= reach) {
    const back = smooth((u - reach) / (1 - reach))
    return { x: past.x + (to.x - past.x) * back, y: past.y + (to.y - past.y) * back }
  }
  const s = smooth(Math.pow(u / reach, 0.82))
  const side = bow * length * Math.sin(Math.PI * s)
  return {
    x: from.x + (past.x - from.x) * s - along.y * side,
    y: from.y + (past.y - from.y) * s + along.x * side,
  }
}
