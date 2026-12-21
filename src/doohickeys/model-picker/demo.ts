import type { DemoPointer, PointerTarget } from '#/doohickeys/model-picker/demo-pointer'
import type { PickerWheels, WheelKey } from '#/doohickeys/model-picker/picker-wheels'
import { randomBetween } from '#/lib/seeded-random'
import type { Random } from '#/lib/seeded-random'

/**
 * The homepage card's demo: while the card is on screen, the picker opens and turns its wheels by
 * itself, now a slow drag, now a flick, then closes and rests, over and over (Imo: "it'll expand
 * and go through randomly ... randomized in whether it's slow or fast, so it seems super organic and
 * natural"). macOS 27's arrow plays the hand (`demo-pointer.ts`; Imo first chose none, then asked
 * for "cursors too ... actual macos 27 cursors"): it comes to the pill, whose hover opens it, goes
 * to each wheel before it turns, and drifts away as it closes. Each gesture is fed
 * into the wheel's real motion as a scroll would be (`PickerWheels.drive`), so it strains, clicks
 * on and leans as a hand's does, and stopping drops a turn under way and closes.
 */

/** A turn of one wheel: a drag at `speed` rows a second, first straining `feint` of a row the
 * same way and backing off if it isn't 0, or a flick whose momentum decays over `tau` seconds. */
export type Gesture =
  | { key: WheelKey; kind: 'drag'; rows: number; speed: number; feint: number }
  | { key: WheelKey; kind: 'flick'; rows: number; tau: number }

// How often each wheel turns: the tier and effort most, the lab least, as it changes everything.
const weights: readonly (readonly [WheelKey, number])[] = [
  ['tier', 0.34],
  ['effort', 0.3],
  ['version', 0.2],
  ['lab', 0.16],
]

/**
 * A gesture for a wheel with more than one row, from the row each shows (`row`) and its last
 * (`lastRow`), or none if no wheel can turn.
 */
export function planGesture(
  row: (key: WheelKey) => number,
  lastRow: (key: WheelKey) => number,
  random: Random,
): Gesture | null {
  const open = weights.filter(([key]) => lastRow(key) >= 1)
  if (open.length === 0) return null
  const total = open.reduce((sum, [, weight]) => sum + weight, 0)
  let draw = random() * total
  const [key] = open.find(([, weight]) => (draw -= weight) <= 0) ?? open[open.length - 1]
  const at = Math.round(row(key))
  const down = lastRow(key) - at
  const up = at
  // A way with room, either at random.
  const way = (random() < 0.5 && up > 0) || down === 0 ? -1 : 1
  const room = way > 0 ? down : up
  if (room >= 2 && random() < 0.35)
    return {
      key,
      kind: 'flick',
      rows: way * Math.min(room, 2 + Math.floor(random() * 3)),
      tau: randomBetween(0.22, 0.38, random),
    }
  return {
    key,
    kind: 'drag',
    rows: way * (room >= 2 && random() < 0.25 ? 2 : 1),
    speed: randomBetween(0.8, 2.4, random),
    feint: random() < 0.25 ? randomBetween(0.25, 0.45, random) : 0,
  }
}

const easeInOut = (u: number) => (1 - Math.cos(Math.PI * Math.min(Math.max(u, 0), 1))) / 2

/**
 * Where a gesture from row `from` has the scroll `t` ms in, in rows, and whether it's there: a drag
 * eases out and back for its feint and then over to its row with a little unevenness, as a hand
 * goes; a flick runs off fast and slows as momentum does, reaching its row as it all but stops.
 */
export function gesturePath(gesture: Gesture, from: number) {
  const target = from + gesture.rows
  if (gesture.kind === 'flick') {
    const tau = gesture.tau * 1000
    const span = Math.abs(gesture.rows)
    // Until it's a fiftieth of a row off, where the browser's snap would take it the rest.
    const end = tau * Math.log(span / 0.02)
    const reach = 1 - 0.02 / span
    return (t: number) =>
      t >= end
        ? { top: target, done: true }
        : { top: from + (gesture.rows * (1 - Math.exp(-t / tau))) / reach, done: false }
  }
  const way = Math.sign(gesture.rows)
  const feintTime = gesture.feint > 0 ? (gesture.feint / gesture.speed) * 1600 : 0
  const travel = (Math.abs(gesture.rows) / gesture.speed) * 1000
  return (t: number) => {
    if (t < feintTime * 2) {
      const out = t < feintTime ? t / feintTime : 2 - t / feintTime
      return { top: from + way * gesture.feint * easeInOut(out), done: false }
    }
    const u = (t - feintTime * 2) / travel
    if (u >= 1) return { top: target, done: true }
    const wobble = 0.03 * Math.sin(u * Math.PI * 3) * Math.sin(u * Math.PI)
    return { top: from + gesture.rows * easeInOut(u) + way * wobble, done: false }
  }
}

/**
 * Runs the demo on `wheels`, opening and closing the picker through `setOpen`, until stopped:
 * stopping closes it at once, and a wheel mid-turn rolls back to its row, picking nothing, so the
 * pick it leaves is the last one shown. `returned`: back from
 * the open doohickey, it first rests a while on what the visitor picked there ("it preserves
 * whatever I was playing with ... But naturally it starts the looping animation").
 */
export function runDemo(
  wheels: PickerWheels,
  setOpen: (open: boolean) => void,
  {
    returned = false,
    random = Math.random,
    pointer,
  }: { returned?: boolean; random?: Random; pointer?: DemoPointer } = {},
) {
  let live = true
  const timers = new Set<number>()
  const wait = (ms: number) =>
    new Promise<void>((done) => {
      const timer = window.setTimeout(() => {
        timers.delete(timer)
        done()
      }, ms)
      timers.add(timer)
    })
  const nextFrame = () => new Promise<number>((done) => requestAnimationFrame(done))

  // Feeds a gesture to its wheel a frame at a time; stopped, `wheels.halt` drops it.
  const perform = async (gesture: Gesture) => {
    const drive = wheels.drive(gesture.key)
    if (!drive) return
    const from = Math.round(wheels.rowOf(gesture.key))
    const path = gesturePath(gesture, from)
    const start = performance.now()
    for (;;) {
      const now = await nextFrame()
      if (!live) return
      const at = path(now - start)
      drive.scroll(at.top)
      if (at.done) {
        drive.end(at.top)
        return
      }
    }
  }

  // The drawn pointer goes to what's turned next, and the picker waits for it to arrive.
  const reach = async (to: PointerTarget) => {
    if (!pointer) return
    await pointer.move(to, random)
    await wait(randomBetween(60, 160, random))
  }

  const loop = async () => {
    await wait(returned ? randomBetween(2100, 3100, random) : randomBetween(700, 1300, random))
    while (live) {
      // The pointer comes to the pill, and its hover opens it.
      await reach('pill')
      if (!live) return
      setOpen(true)
      await wait(randomBetween(650, 950, random))
      const turns = 2 + Math.floor(random() * 4)
      for (let turn = 0; turn < turns && live; turn++) {
        const gesture = planGesture(
          (key) => wheels.rowOf(key),
          (key) => wheels.lastRow(key),
          random,
        )
        if (!gesture) break
        await reach(gesture.key)
        if (!live) return
        wheels.point(gesture.key)
        await wait(randomBetween(150, 380, random))
        if (!live) return
        await perform(gesture)
        await wait(randomBetween(300, 1200, random))
      }
      if (!live) return
      wheels.point(null)
      // It drifts away, and the picker closes as it leaves.
      const away = pointer?.move('home', random)
      if (away) await wait(randomBetween(90, 160, random))
      if (!live) return
      setOpen(false)
      await away
      await wait(randomBetween(1600, 3400, random))
    }
  }
  void loop()

  return () => {
    live = false
    for (const timer of timers) window.clearTimeout(timer)
    timers.clear()
    wheels.halt()
    wheels.point(null)
    setOpen(false)
  }
}
