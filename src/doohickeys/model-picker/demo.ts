import type { PickerWheels, WheelKey } from '#/doohickeys/model-picker/picker-wheels'

/**
 * The homepage card's demo: while the card is on screen, the picker opens and turns its wheels by
 * itself, now a slow drag, now a flick, then closes and rests, over and over (Imo: "it'll expand
 * and go through randomly ... randomized in whether it's slow or fast, so it seems super organic and
 * natural"). No cursor: the wheels' own hold, click and lean show the scroll. Each gesture is fed
 * into the wheel's real motion as a scroll would be (`PickerWheels.drive`), so it strains, clicks
 * on and leans as a hand's does, and stopping lands the wheel on its nearest row and closes.
 */

export type Random = () => number

/** A turn of one wheel: a drag at `speed` rows a second, first straining `feint` of a row the
 * same way and backing off if it isn't 0, or a flick whose momentum decays over `tau` seconds. */
export type Gesture =
  | { key: WheelKey; kind: 'drag'; rows: number; speed: number; feint: number }
  | { key: WheelKey; kind: 'flick'; rows: number; tau: number }

const between = (random: Random, low: number, high: number) => low + (high - low) * random()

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
      tau: between(random, 0.22, 0.38),
    }
  return {
    key,
    kind: 'drag',
    rows: way * (room >= 2 && random() < 0.25 ? 2 : 1),
    speed: between(random, 0.8, 2.4),
    feint: random() < 0.25 ? between(random, 0.25, 0.45) : 0,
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
    const reach = 1 - Math.exp(-end / tau)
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
 * stopping closes it at once and lands a wheel mid-turn on its nearest row. `returned`: back from
 * the open doohickey, it first rests a while on what the visitor picked there ("it preserves
 * whatever I was playing with ... But naturally it starts the looping animation").
 */
export function runDemo(
  wheels: PickerWheels,
  setOpen: (open: boolean) => void,
  { returned = false, random = Math.random }: { returned?: boolean; random?: Random } = {},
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

  // Feeds a gesture to its wheel a frame at a time; stopped, it eases to the nearest row and ends.
  const perform = async (gesture: Gesture) => {
    const drive = wheels.drive(gesture.key)
    if (!drive) return
    const from = Math.round(wheels.rowOf(gesture.key))
    const path = gesturePath(gesture, from)
    const start = performance.now()
    let top = from
    for (;;) {
      const now = await nextFrame()
      if (!live) break
      const at = path(now - start)
      top = at.top
      drive.scroll(top)
      if (at.done) {
        drive.end(top)
        return
      }
    }
    const landing = Math.round(top)
    const leaving = top
    const windStart = performance.now()
    for (;;) {
      const u = (performance.now() - windStart) / 140
      top = u >= 1 ? landing : leaving + (landing - leaving) * easeInOut(u)
      drive.scroll(top)
      if (u >= 1) break
      await nextFrame()
    }
    drive.end(landing)
  }

  const loop = async () => {
    let first = true
    while (live) {
      const rest = first
        ? returned
          ? between(random, 2600, 3600)
          : between(random, 700, 1300)
        : between(random, 1600, 3400)
      await wait(rest)
      first = false
      if (!live) return
      setOpen(true)
      await wait(between(random, 650, 950))
      const turns = 2 + Math.floor(random() * 4)
      for (let turn = 0; turn < turns && live; turn++) {
        const gesture = planGesture(
          (key) => wheels.rowOf(key),
          (key) => wheels.lastRow(key),
          random,
        )
        if (!gesture) break
        wheels.point(gesture.key)
        await wait(between(random, 150, 380))
        if (!live) return
        await perform(gesture)
        await wait(between(random, 300, 1200))
      }
      if (!live) return
      wheels.point(null)
      setOpen(false)
    }
  }
  void loop()

  return () => {
    live = false
    for (const timer of timers) window.clearTimeout(timer)
    timers.clear()
    wheels.point(null)
    setOpen(false)
  }
}
