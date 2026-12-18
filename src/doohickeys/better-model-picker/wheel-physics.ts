import type { DialConfig } from 'dialkit'
import { animate } from 'motion/react'
import type { AnimationPlaybackControls, MotionValue } from 'motion/react'

import { swiftui, toMotion } from '#/lib/transition'
import type { SpringConfig } from '#/lib/transition'

// How the Better Model Picker's wheels turn under a scroll (src/doohickeys/better-model-picker/
// hero.tsx). A wheel's position is a motion value in rows, 0 the top row: each row catches it like
// a ratchet's detent, so a two-finger scroll (momentum included) pulls it off its row, stiffer the
// further, until the catch lets go and it snaps on to the next, a row of scroll a row, and once the
// scroll stops it lands on the row it's caught on; past either end it stretches like a rubber band
// and springs back; a notched mouse wheel steps a row a notch on a spring; and any of it can be
// caught mid-turn.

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
 * A notch's step, a bump past an end, and a roll: SwiftUI's `.snappy` (0.5 s, damping
 * 0.85), which overshoots by under 1%, the give of a detent. Springing back from a stretch:
 * `.smooth` (0.5 s, no bounce), as UIScrollView's bounce doesn't overshoot back.
 */
export const land = toMotion(swiftui.snappy)
const bounceBack = toMotion(swiftui.smooth)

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
   * 1.2 times its visual duration), quick, with a little give.
   */
  snap: { type: 'spring', visualDuration: 0.25, bounce: 0.2 },
} satisfies DialConfig

export type RatchetTuning = {
  travel: number
  breakaway: number
  pull: number
  give: number
  snap: SpringConfig
}

const ratchet: RatchetTuning = {
  travel: ratchetDials.travel[0],
  breakaway: ratchetDials.breakaway[0],
  pull: ratchetDials.pull[0],
  give: ratchetDials.give[0],
  snap: ratchetDials.snap,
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
 * Past an end, the momentum dying away is let go after this many deltas in a row that each come
 * smaller, and the wheel springs back with its speed: followed to its end, the momentum held the
 * wheel stretched half a second. A finger's own deltas rarely shrink this many times running.
 */
const fadingRun = 4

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
  // Past an end: the size of the last delta, how many have shrunk in a row, and whether the dying
  // momentum is being let go (and which way it went).
  private lastSize = 0
  private shrinking = 0
  private lettingGo = 0

  constructor(options: Options) {
    this.options = options
  }

  /** Takes a wheel event over the wheel. The caller prevents its default. */
  wheel(event: WheelEvent) {
    const { position, count, pitch, reduceMotion } = this.options
    const now = event.timeStamp
    const fresh = now - this.lastTime > settleAfter
    this.lastTime = now
    if (fresh) {
      this.kind = isNotch(event) ? 'notch' : 'scroll'
      this.samples = []
      this.lastSize = 0
      this.shrinking = 0
      this.lettingGo = 0
      this.stepped = 0
    }
    this.setTurning(true)
    window.clearTimeout(this.settleTimer)
    this.settleTimer = window.setTimeout(() => this.settle(), settleAfter)
    // In rows of the ratchet's travel: a row takes `travel` rows' height of scroll.
    const rows = wheelPixels(event, pitch() * 3) / (pitch() * ratchet.travel)
    if (rows === 0) return

    if (reduceMotion()) {
      this.stop()
      const step = this.kind === 'notch' ? Math.sign(rows) : this.stepBy(rows)
      if (step !== 0) position.jump(clampRow(Math.round(position.get()) + step, count()))
      return
    }

    if (this.kind === 'notch') {
      const from = this.motion ? this.target : Math.round(position.get())
      const to = clampRow(from + Math.sign(rows), count())
      this.target = to
      this.stop()
      // A notch past an end bumps into it: it springs out a little way and back.
      const bump = to === from ? Math.sign(rows) * 4 : undefined
      this.motion = animate(position, to, bump === undefined ? land : { ...land, velocity: bump })
      return
    }

    // A scroll. The momentum let go past an end is ignored while it keeps dying away the same way;
    // a delta the other way, or a bigger one (fingers pushing again), catches the wheel.
    const size = Math.abs(rows)
    if (this.lettingGo !== 0) {
      if (Math.sign(rows) === this.lettingGo && size <= this.lastSize * 1.05) {
        this.lastSize = size
        return
      }
      this.lettingGo = 0
      this.shrinking = 0
    }
    // Caught mid-landing or mid-bounce, or a new scroll: take up from where the wheel shows, caught
    // on the nearest row.
    const caught = this.motion !== null
    this.motion?.stop()
    this.motion = null
    if (caught || fresh || this.samples.length === 0) {
      this.raw = unbanded(position.get(), count())
      this.at = clampRow(Math.round(this.raw), count())
      this.aim = position.get()
    }
    const before = this.aim
    this.raw += rows
    const shown = this.ratchet(count())
    this.aim = shown
    this.following = animate(position, shown, ratchet.snap)
    this.samples.push({ time: now, rows: shown - before })
    if (this.samples.length > 32) this.samples.shift()

    const past = shown < 0 ? -1 : shown > count() - 1 ? 1 : 0
    this.shrinking = past !== 0 && size < this.lastSize ? this.shrinking + 1 : 0
    this.lastSize = size
    if (past === Math.sign(rows) && this.shrinking >= fadingRun) {
      this.lettingGo = Math.sign(rows)
      const velocity = velocityOver(this.samples, now)
      this.stop()
      this.target = clampRow(Math.round(shown), count())
      this.motion = animate(position, this.target, { ...bounceBack, velocity })
    }
  }

  /**
   * Where the scroll so far shows the wheel: caught on a row and pulled off it (`held`), the catch
   * letting go to the next row once the scroll has gone `breakaway` from it; past an
   * end, where no row comes next, it rubber-bands as ever.
   */
  private ratchet(count: number) {
    const last = Math.max(0, count - 1)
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
    if (this.kind === 'notch' || this.lettingGo !== 0) {
      this.lettingGo = 0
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
    this.motion = animate(position, row, { ...(past ? bounceBack : ratchet.snap), velocity })
    onSettle(row)
    void this.finished()
  }

  /** Marks the wheel at rest once its landing has finished, unless a scroll caught it. */
  private async finished() {
    const motion = this.motion
    if (motion) await motion.finished.catch(() => {})
    if (motion === this.motion && performance.now() - this.lastTime >= settleAfter) {
      this.motion = null
      this.setTurning(false)
    }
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
    const motion = animate(position, row, { ...land, delay })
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
