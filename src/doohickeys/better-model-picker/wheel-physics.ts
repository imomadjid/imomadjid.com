import type { DialConfig } from 'dialkit'
import { animate } from 'motion/react'
import type { AnimationPlaybackControls, MotionValue } from 'motion/react'

import { swiftui, toMotion } from '#/lib/transition'
import type { SpringConfig } from '#/lib/transition'

// How the Better Model Picker's wheels turn under a scroll (src/doohickeys/better-model-picker/
// hero.tsx). A wheel's position is a motion value in rows, 0 the top row: each row catches it like
// a ratchet's detent, so a two-finger scroll pulls it off its row, stiffer the further, until the
// catch lets go and it snaps on to the next, `travel` rows' height of scroll a row; once the scroll
// stops it lands on the row it's caught on, and once its momentum is seen dying away it coasts at
// once to the row the rest would reach; past either end it stretches like a rubber band and
// springs back; a notched mouse wheel steps a row a notch on a spring; and any of it can be caught
// mid-turn.

/**
 * The scroll has stopped once no event has come for this long, in ms. Shorter than the row's 150
 * (use-row-wheel.ts), which only decides where a gesture goes: here it is how long the wheel stands
 * still before it lands, so 150 ms showed as a stall. Events come every frame while the fingers
 * move or the momentum runs, so 60 ms (several frames) is a pause, and an event after it only
 * catches the landing wheel and carries on. Our own tuning.
 */
export const settleAfter = 60

/** The speed a stretch springs back with is the scroll's over this long, in ms, pauses included. */
const velocityWindow = 100

/**
 * A notch's step, a bump past an end, a roll, and springing back from a stretch: SwiftUI's
 * `.snappy` (0.5 s, damping 0.85), which from rest overshoots by under 1%, a third of a pixel, the
 * give of a detent. It was `.smooth` (no bounce) for a while when Imo asked for no spring-back, but
 * that took 674 ms to settle a one-row roll against 382 ms: the spring-back he saw was the speed a
 * landing carried in (`seated`), not this.
 */
export const land = toMotion(swiftui.snappy)

/**
 * A spring passes its row if it carries enough speed into it, bounce or none: a fast flick's,
 * landing a few hundredths of a row short, sailed up to half a row past and came back. So a wheel
 * carries into a landing at most the speed `spring` can stop from within the distance left: a
 * critically damped spring, x = (x0 + (v0 + w x0) t) e^(-w t), never crosses its row while the
 * speed toward it is at most w x0, and one with a little bounce passes it by only that bounce's
 * share. Speed away from the row it keeps, as it goes out and comes back without crossing. A slow
 * landing is far under the cap, and a wheel following a scroll lags it by twice the speed over w,
 * so the cap only takes what would carry it past.
 */
export function seated(spring: SpringConfig, from: number, to: number, velocity: number) {
  const gap = to - from
  const most = rateOf(spring) * Math.abs(gap)
  const toward = Math.sign(velocity) === Math.sign(gap)
  return {
    ...spring,
    velocity: toward && Math.abs(velocity) > most ? Math.sign(velocity) * most : velocity,
  }
}

/** A spring's natural frequency (rad/s), as Motion sets it from a visual duration or physics. */
function rateOf(spring: SpringConfig) {
  if (spring.visualDuration !== undefined) return (2 * Math.PI) / (spring.visualDuration * 1.2)
  return Math.sqrt((spring.stiffness ?? 100) / (spring.mass ?? 1))
}

/**
 * UIScrollView's rubber band: pulled `x` past the end, the content moves (1 - 1 / (x c / d + 1)) d,
 * with c = 0.55, so it gives less the further it goes and never reaches `d`. Here `d` is a row:
 * however far the scroll pulls, the end row stays within a row of the middle.
 */
const bandConstant = 0.55
export const bandReach = 1

export const rubberBand = (x: number, reach = bandReach) =>
  (1 - 1 / ((x * bandConstant) / reach + 1)) * reach

/** How far the scroll pulled for the band to stretch `y`, `rubberBand` turned round. */
export const unband = (y: number, reach = bandReach) =>
  (reach / bandConstant) * (1 / (1 - Math.min(y, reach * 0.999) / reach) - 1)

/** Where a wheel of `count` rows shows when the scroll has taken it to `raw`. */
export function banded(raw: number, count: number) {
  const last = Math.max(0, count - 1)
  if (raw < 0) return -rubberBand(-raw)
  if (raw > last) return last + rubberBand(raw - last)
  return raw
}

/** Where the scroll has taken a wheel that shows at `shown`, `banded` turned round. */
export function unbanded(shown: number, count: number) {
  const last = Math.max(0, count - 1)
  if (shown < 0) return -unband(-shown)
  if (shown > last) return last + unband(shown - last)
  return shown
}

/**
 * Every row holds the wheel like a detent's catch, a ratchet: a scroll pulls the wheel off the row
 * it's caught on as a rubber band gives, stiffer the further it goes (`held`), until it has gone
 * far enough, when the catch lets go and the wheel snaps on to the next row, which catches it in
 * turn as far behind, so each row takes as much scroll, and going back takes as much as going on
 * (no flicker at the turn). The wheel springs after where that puts it, so a slow scroll clicks
 * row by row and a fast one rolls smooth. Our own tuning, by feel, and the one place it's set:
 * DialKit's "Model picker wheels" panel tunes it live on the dev tools (`src/dev/wheel-dials.ts`),
 * and its Save writes back here. Each number is its value, then the least, the most and the step
 * the panel allows.
 */
export const ratchetDials = {
  /**
   * How much scroll a row takes, in row heights: at 1 the wheel would follow the fingers, and a
   * light flick of a trackpad, its momentum included, ran on a row too easily.
   */
  travel: [2, 1, 5, 0.1],
  /** How far into that the catch lets go (0.5 to 1; going back takes as much). */
  breakaway: [0.6, 0.52, 0.95, 0.01],
  /** The most the wheel shows off its row while caught, in rows (0: it waits, then snaps). */
  pull: [0.25, 0, 0.5, 0.01],
  /** How far it shows off at first for the scroll, a share (UIScrollView's band is 0.55). */
  give: [0.55, 0.05, 1.5, 0.01],
  /**
   * The spring it follows and lands on: Motion's own, in DialKit's time mode (Apple's response is
   * 1.2 times its visual duration). Quick, so a click and a seat clack rather than drift in: at 0.25
   * s a critically damped spring took 260 ms to seat 0.07 row and 406 ms to click a row, as long
   * over the little as the lot; at 0.15 s with a bounce of 0.1, 128 and 168 ms, and with the speed
   * it carries capped (`seated`) it passes its row by 0.011 row at most, half a pixel.
   */
  snap: { type: 'spring', visualDuration: 0.15, bounce: 0.1 },
  /**
   * The spring a flick's momentum coasts to its row on, once it's seen dying away (`coastFrom`):
   * slower than `snap`, as it may have rows to go, and with no bounce.
   */
  coast: { type: 'spring', visualDuration: 0.3, bounce: 0 },
} satisfies DialConfig

export type RatchetTuning = {
  travel: number
  breakaway: number
  pull: number
  give: number
  snap: SpringConfig
  coast: SpringConfig
}

const ratchet: RatchetTuning = {
  travel: ratchetDials.travel[0],
  breakaway: ratchetDials.breakaway[0],
  pull: ratchetDials.pull[0],
  give: ratchetDials.give[0],
  snap: ratchetDials.snap,
  coast: ratchetDials.coast,
}

/** Tunes the ratchet from now on (DialKit's panel, on the dev tools). */
export function tuneRatchet(tuning: RatchetTuning) {
  Object.assign(ratchet, tuning)
}

/**
 * How far a wheel held on its row shows off it for `d` rows of scroll: UIScrollView's band, with
 * the ratchet's `give` and at most its `pull`.
 */
export function held(d: number) {
  const { pull, give } = ratchet
  if (pull <= 0) return 0
  return Math.sign(d) * (1 - 1 / ((Math.abs(d) * give) / pull + 1)) * pull
}

/**
 * The scroll that shows a held wheel `y` rows off its row, as `unbanded` is to `banded`: the pull
 * a scroll caught after a pause takes up from. At or past `pull` no scroll is enough: Infinity.
 */
export function unheld(y: number) {
  const { pull, give } = ratchet
  if (pull <= 0 || y === 0) return 0
  const share = Math.abs(y) / pull
  if (share >= 1) return Math.sign(y) * Infinity
  return Math.sign(y) * (pull / give) * (1 / (1 - share) - 1)
}

const clampRow = (row: number, count: number) => Math.min(Math.max(row, 0), Math.max(0, count - 1))

type WheelLike = Pick<WheelEvent, 'deltaMode' | 'deltaY'> & { wheelDeltaY?: number }

/**
 * Whether a wheel event is a mouse wheel's notch rather than a trackpad's scroll: a delta in lines
 * or pages (Firefox's mouse wheel), or a big one in whole notches of 120 (Chromium's and Safari's
 * on Windows and Linux). A Mac reports a mouse wheel in small, accelerated pixels like a trackpad's,
 * so there it is taken as a scroll and lands as one does. Decided by a gesture's first event,
 * since a trackpad's start small.
 */
export function isNotch(event: WheelLike) {
  if (event.deltaMode !== 0) return true
  const legacy = event.wheelDeltaY ?? 0
  return Math.abs(event.deltaY) >= 50 && legacy !== 0 && legacy % 120 === 0
}

/** A wheel event's vertical delta in CSS px; `page` is how far a page's delta goes. */
export function wheelPixels(event: Pick<WheelEvent, 'deltaMode' | 'deltaY'>, page: number) {
  if (event.deltaMode === 1) return event.deltaY * 16
  if (event.deltaMode === 2) return event.deltaY * page
  return event.deltaY
}

type Sample = { time: number; rows: number }

/** How fast the wheel moved over the `window` ms before `now`, in rows a second. */
export function velocityOver(samples: readonly Sample[], now: number, window = velocityWindow) {
  let rows = 0
  for (const sample of samples) if (sample.time > now - window) rows += sample.rows
  return rows / (window / 1000)
}

/**
 * A trackpad's momentum is let go once this many deltas in a row have each come smaller: the wheel
 * lands at once where the rest of it would carry it (`coastFrom`), and what's left of it is
 * ignored. Followed to its end, the momentum held the wheel caught off its row for up to a second
 * after it had all but stopped, and a late click on its last breath left it short of the next row
 * until the scroll ended: a flick took 1.3 to 1.7 s to seat, against about 0.6 s now. A finger's
 * own deltas rarely shrink this many times running, and a bigger one catches the wheel again.
 */
const fadingRun = 4

/**
 * A scroll that comes back within this long (ms) of its last delta takes up the pull it had, though
 * the wheel began to seat in the pause: a slow, deliberate drag can send its deltas further apart
 * than `settleAfter`, and taking up only the strain left on screen, 3 px every 83 ms never stepped
 * a row. Longer, and it's a new start. Our own tuning.
 */
const pauseKeeps = 250

/**
 * How much scroll a dying momentum has left, from its last delta and how each has shrunk: each
 * delta `r` times the last, so the rest sums to d r / (1 - r). `r` is the middle of the last three
 * ratios (four took in the step from fingers to momentum and fell a row short), and at most 0.97.
 */
export function coastFrom(delta: number, ratios: readonly number[]) {
  const last = ratios.slice(-3).sort((a, b) => a - b)
  const r = Math.min(0.97, last[Math.floor(last.length / 2)] ?? 0)
  return (delta * r) / (1 - r)
}

type Options = {
  position: MotionValue<number>
  /** How many rows the wheel has. */
  count: () => number
  /** How far a row moves on screen, in CSS px, which the scroll a row takes is counted in. */
  pitch: () => number
  reduceMotion: () => boolean
  /** The wheel is coming to rest on `row`: called as it starts to land. */
  onSettle: (row: number) => void
  /** Called as the wheel starts to turn under a scroll, and once it has landed. */
  onTurning: (turning: boolean) => void
  /** A scroll has moved the catch on to `row`: the click, as it lets go rather than later. */
  onStep?: (row: number, forward: boolean) => void
}

/** Turns one wheel's `position` under wheel events (`wheel`), and lands it. */
export class WheelTurner {
  private options: Options
  private motion: AnimationPlaybackControls | null = null
  private kind: 'scroll' | 'notch' | null = null
  private lastTime = -Infinity
  private raw = 0
  /** The row the wheel is caught on under a scroll (`ratchet`), and where that shows it. */
  private at = 0
  private aim = 0
  /** The spring after `aim`. */
  private following: AnimationPlaybackControls | null = null
  private samples: Sample[] = []
  private target = 0
  private stepped = 0
  private settleTimer = 0
  private turning = false
  // The size of the last delta, how many have shrunk in a row and by how much, and whether the
  // dying momentum is being let go (and which way it went).
  private lastSize = 0
  private shrinking = 0
  private ratios: number[] = []
  private lettingGo = 0

  constructor(options: Options) {
    this.options = options
  }

  /** Takes a wheel event over the wheel. The caller prevents its default. */
  wheel(event: WheelEvent) {
    const { position, count, pitch, reduceMotion } = this.options
    const now = event.timeStamp
    const since = now - this.lastTime
    const fresh = since > settleAfter
    this.lastTime = now
    if (fresh) {
      this.kind = isNotch(event) ? 'notch' : 'scroll'
      this.samples = []
      this.lastSize = 0
      this.shrinking = 0
      this.ratios = []
      this.lettingGo = 0
      this.stepped = 0
    }
    window.clearTimeout(this.settleTimer)
    this.settleTimer = window.setTimeout(() => this.settle(), settleAfter)
    // In rows of the ratchet's travel: a row takes `travel` rows' height of scroll.
    const rows = wheelPixels(event, pitch() * 3) / (pitch() * ratchet.travel)
    if (rows === 0) return

    if (reduceMotion()) {
      this.setTurning(true)
      this.stop()
      const step = this.kind === 'notch' ? Math.sign(rows) : this.stepBy(rows)
      if (step !== 0) position.jump(clampRow(Math.round(position.get()) + step, count()))
      return
    }

    if (this.kind === 'notch') {
      this.setTurning(true)
      const from = this.motion ? this.target : Math.round(position.get())
      const to = clampRow(from + Math.sign(rows), count())
      this.target = to
      this.stop()
      // A notch past an end bumps into it: it springs out a little way and back.
      const bump = to === from ? Math.sign(rows) * 4 : undefined
      const velocity = bump ?? position.getVelocity()
      this.motion = animate(position, to, seated(land, position.get(), to, velocity))
      return
    }

    // A scroll. The momentum let go is ignored while it keeps dying away the same way; a delta the
    // other way, or a bigger one (fingers pushing again), catches the wheel.
    const size = Math.abs(rows)
    if (this.lettingGo !== 0) {
      if (Math.sign(rows) === this.lettingGo && size <= this.lastSize * 1.05) {
        this.lastSize = size
        return
      }
      this.lettingGo = 0
      this.shrinking = 0
      this.ratios = []
    }
    this.setTurning(true)
    // Caught mid-landing, mid-roll or mid-bounce, or a new scroll: take up from where the wheel
    // shows. Within a row of where it was landing it's still caught on that row, so a pause of more
    // than `settleAfter` in a slow drag, or a stalled frame, doesn't catch it back on the row it was
    // leaving; with the pull it had if the pause was short (`pauseKeeps`), as the seat takes the
    // strain back within a pause and a slow drag's pull would leak away, else with the pull its
    // strain shows. Further off (a long roll or coast), on the nearest row; past an end, in the
    // rubber band.
    const caught = this.motion !== null
    this.motion?.stop()
    this.motion = null
    if (caught || fresh || this.samples.length === 0) {
      const shownNow = position.get()
      const last = Math.max(0, count() - 1)
      if (shownNow < 0 || shownNow > last) {
        this.raw = unbanded(shownNow, count())
        this.at = clampRow(Math.round(this.raw), count())
      } else {
        const near = caught && Math.abs(shownNow - this.target) < 1
        const kept = near && this.at === this.target && since < pauseKeeps
        this.at = near ? this.target : clampRow(Math.round(shownNow), count())
        const { breakaway } = ratchet
        const pulled = kept ? this.raw - this.at : unheld(shownNow - this.at)
        this.raw = this.at + Math.min(Math.max(pulled, -breakaway), breakaway)
      }
      this.aim = shownNow
    }
    const before = this.aim
    this.raw += rows
    const shown = this.ratchet(count(), true)
    this.aim = shown
    this.following = animate(
      position,
      shown,
      seated(ratchet.snap, position.get(), shown, position.getVelocity()),
    )
    this.samples.push({ time: now, rows: shown - before })
    if (this.samples.length > 32) this.samples.shift()

    // A run of shrinking deltas is the momentum dying away: land now where the rest of it would
    // carry the wheel, with its speed, and let it go.
    if (size < this.lastSize) {
      this.shrinking += 1
      this.ratios.push(size / this.lastSize)
    } else {
      this.shrinking = 0
      this.ratios = []
    }
    this.lastSize = size
    if (this.shrinking >= fadingRun) this.letGo(Math.sign(rows), coastFrom(rows, this.ratios))
  }

  /**
   * Lets the dying momentum go, `rest` rows of scroll before it would have run out: the wheel lands
   * on the row that would have caught it, on the coast's spring, or springs back on `land` if it's
   * stretched past an end. It has settled: the pick changes now, not once the momentum ends.
   */
  private letGo(direction: number, rest: number) {
    const { position, count, onSettle } = this.options
    this.lettingGo = direction
    this.raw += rest
    this.ratchet(count())
    const velocity = position.getVelocity()
    const shown = position.get()
    this.stop()
    this.target = this.at
    const back = (shown - this.target) * direction > 0
    this.motion = animate(
      position,
      this.target,
      seated(back ? land : ratchet.coast, shown, this.target, velocity),
    )
    onSettle(this.target)
    void this.finished()
  }

  /**
   * Where the scroll so far shows the wheel: caught on a row and pulled off it (`held`), the catch
   * letting go to the next row once the scroll has gone `breakaway` from it; past an
   * end, where no row comes next, it rubber-bands as ever.
   */
  private ratchet(count: number, clicks = false) {
    const last = Math.max(0, count - 1)
    const from = this.at
    let away = this.raw - this.at
    const { breakaway } = ratchet
    while (away > breakaway && this.at < last) {
      this.at += 1
      away -= 1
    }
    while (away < -breakaway && this.at > 0) {
      this.at -= 1
      away += 1
    }
    if (clicks && this.at !== from) this.options.onStep?.(this.at, this.at > from)
    const end = (away > 0 && this.at === last) || (away < 0 && this.at === 0)
    return this.at + (end ? Math.sign(away) * rubberBand(Math.abs(away)) : held(away))
  }

  /** With reduced motion, a scroll steps a row each time it has moved a row's height. */
  private stepBy(rows: number) {
    this.stepped += rows
    const step = Math.trunc(this.stepped)
    this.stepped -= step
    return step
  }

  /** The scroll has stopped: the wheel lands on the nearest row with the scroll's speed. */
  private settle() {
    const { position, count, reduceMotion, onSettle } = this.options
    const shown = position.get()
    if (reduceMotion()) {
      const row = clampRow(Math.round(shown), count())
      position.jump(row)
      onSettle(row)
      this.setTurning(false)
      return
    }
    if (this.lettingGo !== 0) {
      // It settled as the momentum was let go; that has now run out.
      this.lettingGo = 0
      return
    }
    if (this.kind === 'notch') {
      onSettle(this.target)
      void this.finished()
      return
    }
    // It lands on the row it's caught on, with the speed it has, on the catch's own spring; past
    // an end, it springs back.
    const row = this.at
    const velocity = position.getVelocity()
    this.target = row
    this.stop()
    const past = shown < 0 || shown > count() - 1
    this.motion = animate(position, row, seated(past ? land : ratchet.snap, shown, row, velocity))
    onSettle(row)
    void this.finished()
  }

  /**
   * Marks the wheel at rest once it shows its row, unless a scroll caught it: within 0.02 row,
   * well before its spring counts as at rest, as a roll does (picker-wheels.ts). Waiting for the
   * spring's rest left the picked line bent and its neighbours showing some 200 ms after the wheel
   * had visibly stopped, then flattening and fading as a second, late move. A momentum being let go
   * still sends deltas, but they're ignored and keep nothing turning.
   */
  private async finished() {
    const motion = this.motion
    if (!motion) return
    const { position } = this.options
    const target = this.target
    // A notch's bump starts on its row and goes out and back: that one waits for its spring.
    const away = Math.abs(position.get() - target) >= 0.02
    await new Promise<void>((resolve) => {
      const done = () => {
        stopWatching()
        resolve()
      }
      const stopWatching = position.on('change', (now) => {
        if (away && Math.abs(now - target) < 0.02) done()
      })
      void motion.finished.then(done, done)
    })
    const quiet = this.lettingGo !== 0 || performance.now() - this.lastTime >= settleAfter
    if (motion === this.motion && quiet) this.setTurning(false)
    await motion.finished.catch(() => {})
    if (motion === this.motion) this.motion = null
  }

  /**
   * Rolls the wheel to `row` on its own, as when a wheel before it changes what it shows: from
   * `from` (rows), or from where it is, after `delay` (s). Resolves once it has landed, or been
   * caught by a scroll or another roll.
   */
  async rollTo(row: number, from?: number, delay = 0) {
    const { position, reduceMotion } = this.options
    this.stop()
    if (reduceMotion()) {
      position.jump(row)
      return
    }
    if (from !== undefined) position.jump(from)
    this.target = row
    const motion = animate(position, row, {
      ...seated(land, position.get(), row, position.getVelocity()),
      delay,
    })
    this.motion = motion
    await motion.finished.catch(() => {})
    if (this.motion === motion) this.motion = null
  }

  private setTurning(turning: boolean) {
    if (turning === this.turning) return
    this.turning = turning
    this.options.onTurning(turning)
  }

  /** Stops the wheel where it is. */
  stop() {
    this.motion?.stop()
    this.motion = null
    this.following?.stop()
    this.following = null
  }

  dispose() {
    this.stop()
    window.clearTimeout(this.settleTimer)
  }
}
