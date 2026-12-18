import { animate } from 'motion/react'
import type { AnimationPlaybackControls, MotionValue } from 'motion/react'

import { swiftui, toMotion } from '#/lib/transition'
import type { SpringConfig } from '#/lib/transition'

// How the Better Model Picker's wheels turn under a scroll (src/doohickeys/better-model-picker/
// hero.tsx), as a scroll snaps: a wheel's position is a motion value in rows, 0 the top row. A
// two-finger scroll, its momentum included, moves it straight along, `travel` rows' height of
// scroll a row, ticking as each row passes the middle; once the scroll stops it springs to the
// nearest row; at either end it bumps a little way out and springs back; a notched mouse wheel
// steps a row a notch on a spring; and any of it can be caught mid-turn. (It was a ratchet,
// each row catching the wheel like a detent, for a while: see notes.md.)

/**
 * The scroll has stopped once no event has come for this long, in ms. Shorter than the row's 150
 * (use-row-wheel.ts), which only decides where a gesture goes: here it is how long the wheel stands
 * still before it lands, so 150 ms showed as a stall. Events come every frame while the fingers
 * move or the momentum runs, so 60 ms (several frames) is a pause, and an event after it only
 * catches the landing wheel and carries on. Our own tuning.
 */
export const settleAfter = 60

/**
 * A scroll that comes back within this long (ms) of its last delta carries on from where it had
 * taken the wheel, though the wheel began to land in the pause: a slow turn, a Mac mouse wheel's
 * above all, sends its deltas further apart than `settleAfter`, and starting each from the row it
 * was landing back on, 3 px every 83 ms never moved a row. Longer, and it's a new start.
 */
const pauseKeeps = 250

/**
 * How fast, in rows a second, a wheel bumps out past an end before it springs back: a notch's or
 * a scroll's alike. As Motion's inertia bumps against its `min` and `max`.
 */
const bumpSpeed = 4

/**
 * A notch's step, a bump at an end, and a roll: SwiftUI's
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

/**
 * How much scroll a row takes, in row heights: at 1 the wheel would follow the fingers, and a light
 * flick of a trackpad, its momentum included, ran on a row too easily.
 */
const travel = 2

/**
 * How far past a row a scroll has to take the wheel to land on the next one, in rows: under a half,
 * so a scroll that stops between rows mostly lands on the way it was going, rather than as often
 * springing back. Our own tuning.
 */
const onward = 0.3

/**
 * The spring a wheel lands on its row with once the scroll stops: Motion's own visual duration, no
 * bounce. Our own tuning.
 */
export const snap = { type: 'spring', visualDuration: 0.25, bounce: 0 } satisfies SpringConfig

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
  /** Where the scroll has taken the wheel, which it shows unless a landing has moved it since. */
  private raw = 0
  private target = 0
  /** Which way the scroll last went: 1 down the list, -1 up it. */
  private going = 0
  /** Whether the wheel is landing from a scroll, which a scroll soon after carries on. */
  private landing = false
  /**
   * Which end the scroll bumped into (1 the last row, -1 the first): the rest of it that way is
   * ignored, its momentum above all.
   */
  private bounced = 0
  private stepped = 0
  private settleTimer = 0
  private turning = false

  constructor(options: Options) {
    this.options = options
  }

  /** Takes a wheel event over the wheel. The caller prevents its default. */
  wheel(event: WheelLike & Pick<WheelEvent, 'timeStamp'>) {
    const { position, count, pitch, reduceMotion } = this.options
    const now = event.timeStamp
    const since = now - this.lastTime
    const fresh = since > settleAfter
    this.lastTime = now
    if (fresh) {
      this.kind = isNotch(event) ? 'notch' : 'scroll'
      this.stepped = 0
      this.bounced = 0
    }
    window.clearTimeout(this.settleTimer)
    this.settleTimer = window.setTimeout(() => this.settle(), settleAfter)
    const rows = wheelPixels(event, pitch() * 3) / (pitch() * travel)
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
      const bump = to === from ? Math.sign(rows) * bumpSpeed : undefined
      const velocity = bump ?? position.getVelocity()
      this.motion = animate(position, to, seated(land, position.get(), to, velocity))
      return
    }

    // Once the scroll has bumped into an end, the rest of it that way does nothing; a scroll the
    // other way catches the wheel from where it shows.
    if (this.bounced !== 0) {
      if (Math.sign(rows) === this.bounced) return
      this.bounced = 0
      this.landing = false
    }
    // A scroll moves the wheel straight along, from where it shows if it was landing or rolling,
    // or from where the scroll had taken it if it's back within `pauseKeeps`.
    this.setTurning(true)
    if (this.motion || fresh) {
      const resumed = this.landing && since < pauseKeeps
      this.stop()
      if (!resumed) this.raw = position.get()
    }
    this.going = Math.sign(rows)
    this.raw += rows
    // A scroll that reaches past an end bumps into it, as a notch does and as Motion's inertia
    // does against its `min` and `max`: the wheel stops at the end row, springs out a little way
    // and back. Rubber-banded instead, it held over the empty end until the trackpad's momentum
    // ran out, for up to 2.4 s; telling the dying momentum apart from a finger, to spring back
    // sooner, made it shiver, as a momentum's deltas don't shrink evenly.
    const end = this.going > 0 ? Math.max(0, count() - 1) : 0
    if ((this.raw - end) * this.going > 0) {
      if ((position.get() - end) * this.going < 0) position.set(end)
      this.bounced = this.going
      this.land(end, this.going * bumpSpeed)
      return
    }
    // Set, not jumped, so the motion value keeps the scroll's speed for the landing.
    position.set(this.raw)
  }

  /** With reduced motion, a scroll steps a row each time it has moved a row's height. */
  private stepBy(rows: number) {
    this.stepped += rows
    const step = Math.trunc(this.stepped)
    this.stepped -= step
    return step
  }

  /**
   * The scroll has stopped: the wheel lands, with the scroll's speed, on the row ahead once it is
   * `onward` past the last, else back on that one.
   */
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
    if (this.kind === 'notch') {
      onSettle(this.target)
      void this.finished()
      return
    }
    // It bumped into an end and is springing back.
    if (this.bounced !== 0) return
    this.land(clampRow(Math.round(shown + this.going * (0.5 - onward)), count()))
  }

  /**
   * Lands the wheel on `row` with the scroll's speed, or bumps it out of `row` at `bump` rows a
   * second and back; past an end, it springs back.
   */
  private land(row: number, bump?: number) {
    const { position, count, onSettle } = this.options
    const shown = position.get()
    const velocity = bump ?? position.getVelocity()
    this.target = row
    this.stop()
    const past = bump !== undefined || shown < 0 || shown > count() - 1
    this.motion = animate(position, row, seated(past ? land : snap, shown, row, velocity))
    this.landing = true
    onSettle(row)
    void this.finished()
  }

  /**
   * Marks the wheel at rest once it shows its row, unless a scroll caught it: within 0.02 row,
   * well before its spring counts as at rest, as a roll does (picker-wheels.ts). Waiting for the
   * spring's rest left the picked line bent and its neighbours showing some 200 ms after the wheel
   * had visibly stopped, then flattening and fading as a second, late move.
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
    const quiet = this.bounced !== 0 || performance.now() - this.lastTime >= settleAfter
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
    this.landing = false
  }

  dispose() {
    this.stop()
    window.clearTimeout(this.settleTimer)
  }
}
