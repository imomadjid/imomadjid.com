import { spring, toMotion } from '#/lib/transition'

// How each of the Model Picker's wheels moves as it's turned (src/doohickeys/model-picker/hero.tsx):
// the hold on its row, the click on to the next, and the popover's lean, as a state machine with no
// DOM, timers or springs of its own (`advance`). `picker-wheels.ts` feeds it its wheel's scroll,
// wheel and `scrollend` events and a tick each frame while it's active, all in Motion's frame, and
// carries out what it answers: the snap's spring, the tick, the pick, the lean's spring. So every
// rule here runs, and is tested, without a browser (`wheel-motion.test.ts`). Its rules, and why
// each is there, are in notes.md.

/**
 * Where the browser has no `scrollend` event (Safari before 26.2), a scroll has ended once its
 * scroller has been still this long, in ms. The snap's own animation sends scroll events every
 * frame, so it counts as part of the scroll.
 */
const scrollQuiet = 120

/**
 * UIScrollView's rubber band, (1 - 1 / (x / d + 1)) d: as far as `x` at first, less and less the
 * further it goes, and never as far as `d`, either way. The hold's strain (`strained`), the push
 * past an end and the momentum's lean (`flungBy`) all go through it.
 */
const rubberBand = (x: number, d: number) => Math.sign(x) * d * (1 - 1 / (Math.abs(x) / d + 1))
/**
 * Past an end the wheel stays on its end row and the popover leans instead (Imo: "if its like the
 * first or last item there should also be a lean instead of the elastic that we made for the
 * wheel"), by how far the scroll has pushed past the end, through the rubber band with x scaled by
 * 0.55, as UIScrollView's is, and d `endReach` (rows): it holds while the fingers keep pushing and
 * goes no further than `endReach`. It springs back on the quicker `momentumSpring` once the push
 * stops.
 *
 * A wheel event has no phase, so the wheel reads one from the stream of them: a stream ends after
 * `streamGap` without an event, or turned back, and its push with it (a web page can't tell fingers
 * resting on the trackpad from lifted ones). Once its deltas fade it's momentum, whose pushes count
 * no more, as WebKit and Chrome do on macOS ("Ignore the rest of a momentum scroll, which would
 * otherwise fight the spring animation", WebKit's ScrollingEffectsController): it bumps the popover
 * out once instead, as far as it was going fast (`flungBy`), and springs it straight back after
 * `endBounce`, the rest of the momentum let go by (a stream that has let go carries on through a
 * stall of up to `tailStall`, unless an event comes bigger by `grownBy`: fingers again).
 *
 * It follows how far the fingers push, not how fast: a push that wore off as it came in showed
 * their speed, and on a long scroll fell back while they still pushed and pulsed with them (Imo:
 * "see if there's any jittering or there's any, you know, shivering in the popover lean"; see
 * notes.md).
 */
const endReach = 0.25
/**
 * How long a flick's momentum leans the popover past an end before it springs back, in ms: a bump
 * out on the quicker spring and straight home. Our own, by eye.
 */
const endBounce = 150
/**
 * The popover's lean, in rows of strain, with a wheel turning at `speed` rows a second, through the
 * rubber band to the same `endReach`: `detentTuning.momentumLean` rows a row a second at first,
 * less and less as it goes.
 */
const flungBy = (speed: number) => rubberBand(speed * detentTuning.momentumLean, endReach)
/** Wheel events further apart than this, in ms, are separate scrolls (WebKit and Chrome 100). */
const streamGap = 120
/** The longest stall, in ms, a stream that has let go carries on through. */
const tailStall = 1000
/** An event this much bigger than the one before has grown: fingers, not momentum. */
const grownBy = 1.1
/** A scroll with no event for this long, in ms, has stopped moving, ended or not. */
const scrollStall = 80
/** How quickly a stream's measured speed follows its events, a time constant in ms. */
const streamEase = 50
/** A stream is momentum once this many events in a row haven't grown, to under `fadeTo` of its biggest. */
const fadeRun = 5
const fadeTo = 0.75

/**
 * Each wheel is held on its row (Imo: "trying to get it off of the selected row for a wheel, it
 * seems heavier, like it takes more effort ... the more it's closer to the threshold, the more
 * it'll like quickly snap back, but after going past the threshold ... it should have a satisfying
 * snap to the next row ... when its heavy there should still be a like it slightly moving but like
 * just heavier"). The scroll still moves freely, on the browser's own snap; only what the wheel
 * shows of it changes, a function of the scroll with nothing chasing it, so none of the old
 * ratchet's catch-up returns (notes.md). Off its row the wheel moves `give` as far as the
 * scroll at first, through UIScrollView's rubber band up to `reach`, so it strains harder the
 * further it goes; let go there, the snap brings the scroll back and the wheel with it, the quicker
 * the further it was. Once the scroll is `breakaway` off the row, past the snap's own midpoint so a
 * hand resting there doesn't flicker between rows, the hold lets go and the wheel snaps on to the
 * next row on `snap`, right on its middle, and stays there, as a combination lock's wheel clicks
 * into place (Imo: "when I snap to the next row ... the next row is perfectly centered ... like
 * one of those combination locks, like bike locks, where they only snap to one place"), until the
 * scroll comes up to the row and strains on past it. A fast scroll (`fastFrom` to `fastTo`, rows a
 * second) wears the hold away, so a flick rolls through smoothly rather than row by row. Our own,
 * by eye: no app's wheel does this. They were tuned live in a DialKit panel on the dev tools, now
 * gone (Imo: "You can go ahead and remove dial kit for this component"): these are the values he
 * settled on.
 */
/** The snap on to the next row, for the essay's figure of the hold too (`detent-figure.tsx`). */
export const snapSpring = spring(0.18, 0.1)

export const detentTuning = {
  give: 0.45,
  reach: 0.3,
  breakaway: 0.58,
  fastFrom: 3,
  fastTo: 10,
  /** The snap on to the next row: quick, with a touch of give (the ratchet's, notes.md). */
  snap: toMotion(snapSpring),
  /**
   * How much scroll a row takes, in rows' height: the scroller's snap points are this far apart
   * (`WheelScroller` in hero.tsx). The browser's snap decides the row at half of it, so this, not `breakaway`, is how
   * far a hand has to go. Four, Imo's by feel: it was two, then six ("6 feels nice"), then three
   * ("Let's set it to 3"), then four ("Now set it to 4").
   */
  scrollPerRow: 4,
  /**
   * How far the whole popover leans with a wheel strained off its row, in points a row of strain
   * (Imo: "when we are attempting to scroll with the effort ... the whole glass popover should
   * slightly go in that direction, up or down, and then when it goes to the next position, it
   * should bounce back"): about 5.5 pt by the breakaway, where the strain is 0.14 row (Imo:
   * "make the popover lean 2x as far" than the first 20).
   */
  lean: 40,
  /**
   * The popover's spring as it follows the strain's lean: no bounce, the springing back is the bounce (Imo: "the snap to the return position is
   * already the bounce, so there shouldn't be another bounce on top"). It was 0.5, past its place
   * by about 1 pt and back.
   */
  leanSpring: toMotion(spring(0.35, 0)),
  /**
   * How far the popover leans with a wheel's momentum, in rows of strain a row a second (through
   * `flungBy`'s rubber band): about 6 pt at 10 rows a second (Imo: "initially a quick lean with
   * the first scroll then it doesnt immediately snap back but sort of lingers as the momentum slows
   * and it settles on a row"). Our own, by eye.
   */
  momentumLean: 0.04,
  /**
   * The spring the popover follows a wheel's momentum on, quicker than `leanSpring`, so a flick
   * leans it at once and the lean comes off as the momentum does, rather than trailing it (Imo:
   * "please make the momentum lean snappier"). The springs back, after a click on to a row and
   * after a push or a bump at an end, take it too ("make the push spring back snappier", "Make
   * in-list snappier"); only the strain's lean keeps `leanSpring`. Our own, by eye.
   */
  momentumSpring: toMotion(spring(0.2, 0)),
}
/** How quickly a scroll's measured speed falls back, a time constant in ms. */
const speedFalls = 80
/**
 * How long a flick's lean lingers as its momentum dies, a time constant in ms: kept from while the
 * hold is under half there (above 6.5 rows a second), so a slow scroll's strain and click are as
 * they were (Imo: "doesnt immediately snap back but sort of lingers as the momentum slows"). Our
 * own, by eye.
 */
const lingerFor = 400
/** How far a wheel held on its row shows `off` rows of scroll off it. */
const strained = (off: number) => rubberBand(off * detentTuning.give, detentTuning.reach)
/** How much a scroll at `speed` (rows a second) is held: 1 when slow, none when fast. */
export const holdAt = (speed: number) => {
  const { fastFrom, fastTo } = detentTuning
  const t = Math.min(Math.max((speed - fastFrom) / Math.max(fastTo - fastFrom, 0.01), 0), 1)
  return 1 - t * t * (3 - 2 * t)
}
/**
 * The row a wheel is held on, and `lock`, the way it last snapped on to it (1 down the list, -1
 * up, 0 once the scroll has come up to the row): while locked, the scroll is still on its way to
 * the row and the wheel sits right on the row's middle. A turn starts unlocked, so a scroll the
 * browser's snap landed a hair short of its row (its sizes are rounded) strains as usual next time.
 */
type Held = { row: number; lock: number }
/**
 * What a wheel `held` holds once its scroll is at `scroll` (rows), and where it shows, the hold
 * `hold` strong.
 */
export const detent = (scroll: number, held: Held, hold: number) => {
  let { row, lock } = held
  if (Math.abs(scroll - row) > detentTuning.breakaway) {
    const next = Math.round(scroll)
    lock = Math.sign(next - row)
    row = next
  } else if (lock && (scroll - row) * lock >= 0) lock = 0
  const now = { row, lock }
  return { held: now, shown: heldOn(scroll, now, hold) }
}
/** Where a wheel `held`, the hold `hold` strong, shows a scroll at `scroll`. */
export const heldOn = (scroll: number, { row, lock }: Held, hold: number) => {
  const off = scroll - row
  const shows = lock && off * lock < 0 ? 0 : strained(off)
  return row + off + (shows - off) * hold
}

/**
 * A wheel held at least this much (`holdAt`: 1 slow, 0 fast) as it clicks on to a row picks the
 * row there and then, turning the wheels after it (`step`). Half way, our own.
 */
const liveHold = 0.5

/** A tick at most this often, in ms, so a fast spin doesn't rattle. Our own tuning. */
export const tickEvery = 35

/** What a wheel's motion is told besides what happened to it. */
export type WheelContext = {
  reduceMotion: boolean
  /** The wheel's last row. */
  lastRow: number
  /** Whether the browser sends `scrollend` (Safari before 26.2 doesn't: `scrollQuiet`). */
  scrollEnd: boolean
}

/** What happens to a wheel, `at` ms (on `performance.now`'s clock). */
export type WheelInput =
  /**
   * Its scroller scrolled to `top` rows, past its ends while iOS stretches it, its last row at
   * `endRow`; the wheel shows `shown` rows, moving at `velocity` rows a second (a roll a turn
   * catches goes on from there).
   */
  | { kind: 'scroll'; at: number; top: number; endRow: number; shown: number; velocity: number }
  /**
   * A wheel event over it, `way` 1 down the list or -1 up, `pixels` big, `rows` of scroll, with the
   * scroller `atEnd`, the way it goes.
   */
  | { kind: 'wheel'; at: number; way: number; pixels: number; rows: number; atEnd: boolean }
  /** The browser's scroll has ended, at `top` rows. */
  | { kind: 'scrollend'; at: number; top: number }
  /** A frame, while it's active (`isActive`): what the timers did. */
  | { kind: 'frame'; at: number }

/** What a wheel's motion asks for. */
export type WheelOutput = {
  /** A turn starts: the wheel's on `target`, and its snap goes on from `from` at `velocity`. */
  begin?: { target: number; from: number; velocity: number }
  /** Where the hold shows the scroll now, in rows: the snap's offset adds to it. */
  target?: number
  /** A step in what the wheel shows that the scroll didn't make: it goes through the snap. */
  step?: number
  /** The hold let go on to `row`: it ticks, and picks it there and then if `live`. */
  click?: { row: number; forward: boolean; live: boolean }
  /** The popover's lean, in rows of strain, on the quicker spring if `quick`. */
  lean?: { rows: number; quick: boolean }
  /** The turn landed on `row`. */
  land?: number
}

/** A wheel's motion. */
export type WheelMotion = {
  turning: boolean
  /** The row it holds (`detent`), where that shows the scroll, and how strongly it held. */
  held: Held
  target: number
  lastHold: number
  /** Whether it clicked on to the row it's locked on held (a slow turn, not a flick). */
  lockHeld: boolean
  /** The scroll: where (rows, held to the ends), past the ends (iOS), when, which way, how fast. */
  raw: number
  over: number
  scrollAt: number
  way: number
  speed: number
  /** Whether the scroll has stalled since its last event (`scrollStall`). */
  stalled: boolean
  /** Whether this turn has been a flick, and its lean lingering (`lingerFor`). */
  flicked: boolean
  linger: { rows: number; at: number; way: number }
  /** The wheel events (`stream`), and the popover's lean past an end: a push or a bump, and when. */
  stream: Stream
  end: 'none' | 'push' | 'bump'
  endAt: number
}

/**
 * A stream of wheel events: its way, when its last event came, its last event's size, how many
 * events in a row have been no bigger than the one before and how many bigger by `grownBy`, its
 * biggest, whether it has let go (momentum), its speed (rows a second, eased over `streamEase`),
 * how far fingers have pushed past the end, in rows, and whether its momentum has bounced off it.
 */
type Stream = {
  way: number
  at: number
  last: number
  shrinking: number
  growing: number
  biggest: number
  letGo: boolean
  speed: number
  pushed: number
  bounced: boolean
}

export const wheelMotion = (): WheelMotion => ({
  turning: false,
  held: { row: 0, lock: 0 },
  target: 0,
  lastHold: 1,
  lockHeld: false,
  raw: 0,
  over: 0,
  scrollAt: 0,
  way: 0,
  speed: 0,
  stalled: true,
  flicked: false,
  linger: { rows: 0, at: 0, way: 0 },
  stream: {
    way: 0,
    at: -Infinity,
    last: 0,
    shrinking: 0,
    growing: 0,
    biggest: 0,
    letGo: false,
    speed: 0,
    pushed: 0,
    bounced: false,
  },
  end: 'none',
  endAt: 0,
})

/** Whether a wheel's motion needs frames: turning, or leaning past an end. */
export const isActive = (motion: WheelMotion) => motion.turning || motion.end !== 'none'

/** Moves `motion` on by `input`, and says what to do. */
export function advance(motion: WheelMotion, input: WheelInput, context: WheelContext) {
  const out: WheelOutput = {}
  if (input.kind === 'scroll') scrolled(motion, input, context, out)
  else if (input.kind === 'wheel') wheeled(motion, input, context, out)
  else if (input.kind === 'scrollend') {
    if (motion.turning) land(motion, input.top, input.at, context, out)
  } else ticked(motion, input.at, context, out)
  return out
}

function scrolled(
  m: WheelMotion,
  { at, top, endRow, shown, velocity }: Extract<WheelInput, { kind: 'scroll' }>,
  context: WheelContext,
  out: WheelOutput,
) {
  // A touch past an end: iOS Safari rubber-bands the scroller itself (`overscroll-contain` for a
  // coarse pointer) and reports a scroll before its start or past its end while it's stretched.
  // Read as rows, that broke the hold away on to a row before the first, a click and a blank row
  // halfway through the stretch and another click as it sprang back, and its quick spring back
  // read as a flick, throwing the lean the other way (Imo, on his iPhone: "I hear 2 clicks ...
  // whenever I scroll down like 50% down ... I hear a click, and then when I release my finger I
  // hear another click"). The wheel reads the scroll held to its ends, and what's past them leans
  // the popover, as a trackpad's push past an end does.
  const raw = Math.min(Math.max(top, 0), Math.max(endRow, 0))
  const over = top - raw
  // A turn starts held on the row its scroll is on, and from where the wheel is: a wheel caught
  // rolling to a pick, its scroller already on the new row, goes on from where the roll had it, at
  // the roll's speed, rather than breaking away at once from the row it was leaving.
  if (!m.turning) {
    m.turning = true
    m.linger.rows = 0
    m.flicked = false
    m.held = { row: Math.round(raw), lock: 0 }
    m.target = heldOn(raw, m.held, 1)
    m.lastHold = 1
    m.lockHeld = false
    m.speed = 0
    m.scrollAt = 0
    out.begin = { target: m.target, from: shown, velocity }
  }
  // The scroll's speed, rows a second: up at once with a quicker event, so a sudden fast move lets
  // go straight away, and down over about 80 ms, so a slowing one is held again gradually rather
  // than flickering between held and let go from one event to the next.
  if (raw !== m.raw) m.way = Math.sign(raw - m.raw)
  if (m.scrollAt) {
    const gap = Math.max(at - m.scrollAt, 1)
    const now = (Math.abs(raw - m.raw) * 1000) / gap
    m.speed = now > m.speed ? now : now + (m.speed - now) * Math.exp(-gap / speedFalls)
  }
  // The scroll's speed doesn't wear the hold away while it comes back to the row the wheel's held
  // on, as the browser's snap brings it once the fingers lift, however fast that goes:
  // - Unlocked, coming back toward the row: the wheel lurched away from its row by up to a sixth
  //   of a row.
  // - Locked on a row a slow turn clicked on to, the scroll still on its way to it: the snap's
  //   speed let the wheel slip back toward the scroll, half way to the row it had left, and spring
  //   back on to its row as the snap slowed (Imo: "why does it do this slow twitch after a slow
  //   scroll near the settle end"). A flick's clicks aren't held, so it still rolls on through.
  const returning = !m.held.lock && (raw - m.held.row) * (raw - m.raw) < 0
  const keep = returning || (m.held.lock !== 0 && m.lockHeld)
  m.scrollAt = at
  m.raw = raw
  m.over = over
  m.stalled = false
  const hold = context.reduceMotion ? 0 : keep ? 1 : holdAt(m.speed)
  const lean = step(m, raw, hold, at, out)
  if (over !== 0) {
    m.linger.rows = 0
    out.lean = { rows: rubberBand(over * 0.55, endReach), quick: false }
  } else out.lean = { rows: lean, quick: m.flicked || m.held.lock !== 0 }
}

/**
 * The hold at scroll `raw` (rows), `hold` strong: the row it holds, where it shows, a click on to a
 * new row, and what it didn't make of the scroll through the snap. Returns the popover's lean.
 */
function step(m: WheelMotion, raw: number, hold: number, at: number, out: WheelOutput) {
  const next = detent(raw, m.held, hold)
  // Where the wheel would show at this scroll as it was held at the last event: anything between
  // that and where it shows now the scroll didn't make, and it goes through the snap. That's the
  // snap on to the next row's middle as the hold lets go, and the hold coming or going with the
  // scroll's speed, which jumped the wheel by up to a third of a row in a frame. Taken at this
  // scroll, so as the hold wears away a fast scroll isn't trailed by it.
  const stayed = heldOn(raw, m.held, m.lastHold)
  // The hold lets go on to a new row: the wheel clicks on to it, and ticks once a row, here. It
  // used to tick as the row it showed came to the middle, and a slow scroll whose speed hovered
  // about where the hold starts to wear away (`holdAt`) carried the wheel back and forth over the
  // middle and ticked twice or three times a row (Imo: "When I scroll between rows slowly, I can
  // hear 2 clicks ... but its not all the time"); the hold lets go only past the breakaway, either
  // way, so it can't go back and forth. A slow scroll's click picks the row there and then, so the
  // wheels after it turn to match at once rather than once the scroll has ended, which waited for
  // the fingers to lift and the browser's snap to finish (Imo: "start them on the click when
  // slow"). A fast one picks only where it lands, so a flick across rows doesn't turn them at
  // every row.
  if (next.held.row !== m.held.row) {
    m.lockHeld = hold >= liveHold
    out.click = { row: next.held.row, forward: next.held.row > m.held.row, live: m.lockHeld }
  }
  m.target = next.shown
  m.held = next.held
  m.lastHold = hold
  out.target = m.target
  out.step = (out.step ?? 0) + stayed - m.target
  // The popover leans with the strain, none while the wheel is clicked on to its row (springing
  // back on the quicker spring, Imo: "Make in-list snappier"; it was `leanSpring`'s 0.35 s), and with the
  // wheel's speed as the hold wears away with it, while it's still a flick (the hold under half
  // there): a flick leans it at once. Once its momentum has slowed to where the hold takes over,
  // the flick's lean is gone at once and the popover springs back on the quicker spring: easing
  // off with the momentum's long tail, over a second and more, it crept home (Imo: "wayyy to like
  // mushy and not snappy at all near the end of a flick"). The rest of a flick's momentum clicks
  // the wheel on over its last rows, and leaned the popover again at each, a wobble once it had
  // sprung back: it stays home until the momentum has died (the stall).
  const strain = m.held.lock ? 0 : strained(raw - m.held.row) * hold
  const flinging = hold < liveHold
  m.flicked ||= flinging
  if (!flinging) {
    m.linger.rows = 0
    return m.flicked ? 0 : strain
  }
  let lean = strain + (1 - hold) * flungBy(m.way * m.speed)
  // While it's a flick its lean lingers, easing off as it goes, so a row clicked on to on the way
  // doesn't drop the lean to nothing and lean it again.
  const { linger } = m
  const lingering = linger.way === m.way ? linger.rows * Math.exp(-(at - linger.at) / lingerFor) : 0
  if (lean * m.way < lingering) lean = m.way * lingering
  m.linger = { rows: lean * m.way, at, way: m.way }
  return lean
}

/**
 * A turn lands on the row at `top`, and a snap still going carries on to it. The popover stops
 * leaning, unless a wheel stream is still coming: the scroll ends as it reaches an end, under
 * fingers or momentum still going, which lean it on past the end until the stream stops.
 */
function land(m: WheelMotion, top: number, at: number, context: WheelContext, out: WheelOutput) {
  const row = Math.min(Math.max(Math.round(top), 0), context.lastRow)
  m.turning = false
  m.stalled = true
  m.linger.rows = 0
  if (at - m.stream.at < streamGap) {
    if (m.end === 'none') {
      m.end = 'push'
      m.endAt = at
    }
  } else if (m.end === 'none') out.lean = { rows: 0, quick: true }
  m.target = row
  out.target = row
  out.land = row
}

/**
 * The stream past the end is over: the popover springs back on the quicker spring, after a push as
 * after a bump (Imo: "make the push spring back snappier"; it was `leanSpring`'s 0.35 s).
 */
function release(m: WheelMotion, out: WheelOutput) {
  if (m.end !== 'none') out.lean = { rows: 0, quick: true }
  m.end = 'none'
  m.stream.pushed = 0
}

/**
 * The browser stops a scroll at the wheel's ends (`overscroll-none`). A wheel event there, the way
 * the scroller can't go, leans the popover instead.
 */
function wheeled(
  m: WheelMotion,
  { at, way, pixels, rows, atEnd }: Extract<WheelInput, { kind: 'wheel' }>,
  context: WheelContext,
  out: WheelOutput,
) {
  if (way === 0) return
  const s = m.stream
  const gap = at - s.at
  // A momentum's tail can stall for a moment but never comes back bigger: a stream that has let go
  // carries on through a pause, unless the scroll pushes harder than its last event.
  const carriesOn = s.letGo && gap < tailStall && pixels <= s.last * grownBy
  // (A new stream's counts start again below, from no last event.)
  if (way !== s.way || (gap > streamGap && !carriesOn)) {
    s.way = way
    s.last = 0
    s.biggest = 0
    s.letGo = false
    s.speed = 0
    s.bounced = false
    release(m, out)
  }
  s.at = at
  s.shrinking = s.last > 0 && pixels <= s.last ? s.shrinking + 1 : 0
  s.growing = s.last > 0 && pixels > s.last * grownBy ? s.growing + 1 : 0
  // A new flick can start before the last one's momentum has died (Imo, flicking again and again
  // at an end: "it's extremely inconsistent"), with no pause between them: two events in a row
  // that each grow by a tenth are fingers again, as momentum only fades (Chrome's coalesced events
  // wobble, but rarely up twice running), and the push starts afresh.
  if (s.letGo && s.growing >= 2) {
    s.letGo = false
    s.biggest = 0
    s.pushed = 0
    s.bounced = false
  }
  s.last = pixels
  s.biggest = Math.max(s.biggest, pixels)
  // (A lone event's gap is the pause before it, so it counts for next to nothing.)
  const rate = rows / (Math.max(gap, 4) / 1000)
  s.speed += (rate - s.speed) * (1 - Math.exp(-gap / streamEase))
  // Fading: `fadeRun` events in a row, each no bigger than the one before, down to under `fadeTo`
  // of the stream's biggest. Momentum fades like that, smoothly, event after event; fingers wobble
  // (three in a row under 0.85 of the biggest took a push for momentum within 50 ms and dropped
  // it).
  if (s.shrinking >= fadeRun && pixels < fadeTo * s.biggest) s.letGo = true
  if (context.reduceMotion || !atEnd) return
  // Fingers lean it by how far they've pushed, and it holds while they push. Momentum bumps it
  // once, as far as it was going fast, and springs straight back (`endBounce`), the rest of the
  // momentum let go by: leaning with the momentum's speed as it died, it took over a second to
  // come home (Imo: "the momentum of the popover lean is still too mushy ... should we add a cap
  // or something?").
  if (s.letGo) {
    if (s.bounced) return
    s.bounced = true
    const bump = Math.max(Math.abs(flungBy(s.speed)), rubberBand(s.pushed * 0.55, endReach))
    out.lean = { rows: way * bump, quick: true }
    m.end = 'bump'
    m.endAt = at
    return
  }
  s.pushed += rows
  out.lean = { rows: way * rubberBand(s.pushed * 0.55, endReach), quick: false }
  m.end = 'push'
  m.endAt = at
}

/** A frame: the push past an end lets go, a stalled scroll is held again, a quiet one ends. */
function ticked(m: WheelMotion, at: number, context: WheelContext, out: WheelOutput) {
  if (m.end === 'push' && at - m.endAt >= streamGap) release(m, out)
  else if (m.end === 'bump' && at - m.endAt >= endBounce) release(m, out)
  if (!m.turning) return
  // A scroll that stops without ending (fingers resting, or at an end, where the scroller can't
  // go) sends no more events: its speed goes, and the strain stays, held again: after a fast drag
  // the wheel was left a third of the way to its next row, barely held. A finger resting on a
  // stretch past an end sends nothing more: the lean holds, and follows the stretch back as it
  // springs back.
  if (!m.stalled && at - m.scrollAt >= scrollStall) {
    m.stalled = true
    m.linger.rows = 0
    m.flicked = false
    if (m.over === 0) {
      m.speed = 0
      const lean = step(m, m.raw, context.reduceMotion ? 0 : 1, at, out)
      if (m.end === 'none') out.lean = { rows: lean, quick: false }
    }
  }
  if (!context.scrollEnd && at - m.scrollAt >= scrollQuiet) land(m, m.raw, at, context, out)
}
