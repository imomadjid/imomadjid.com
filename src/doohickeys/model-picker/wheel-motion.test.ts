import { strict as assert } from 'node:assert'
import { test } from 'node:test'

import {
  advance,
  detent,
  detentTuning,
  heldOn,
  holdAt,
  isActive,
  wheelMotion,
} from '#/doohickeys/model-picker/wheel-motion'
import type {
  WheelContext,
  WheelInput,
  WheelMotion,
  WheelOutput,
} from '#/doohickeys/model-picker/wheel-motion'

const on = (row: number) => ({ row, lock: 0 })

void test('a wheel held on its row moves less than its scroll, more slowly the further off', () => {
  const at = (off: number) => detent(2 + off, on(2), 1).shown - 2
  assert.equal(at(0), 0)
  let was = 0
  for (const off of [0.1, 0.2, 0.3, 0.4, 0.5, 0.57]) {
    const now = at(off)
    assert.ok(now > was && now < off * 0.5, `${off} shows ${now}`)
    assert.ok(now - was < 0.1 * 0.45 + 1e-9, 'each step moves it less than the first')
    was = now
  }
  assert.equal(detent(1.6, on(2), 1).held.row, 2, 'going back holds the same')
})

void test('past the breakaway it snaps right on to the next row and stays there, like a lock', () => {
  const before = detent(2.57, on(2), 1)
  const after = detent(2.6, on(2), 1)
  assert.equal(before.held.row, 2)
  assert.deepEqual(after.held, { row: 3, lock: 1 })
  assert.equal(after.shown, 3, 'on the middle of its row')
  // On the way up to the row it stays on its middle.
  let held = after.held
  for (const scroll of [2.7, 2.85, 2.99]) {
    const next = detent(scroll, held, 1)
    assert.equal(next.shown, 3, `${scroll}`)
    held = next.held
  }
  // Coming back a little doesn't let go again: no flicker about the snap's midpoint.
  assert.equal(detent(2.47, after.held, 1).held.row, 3)
  const back = detent(2.4, after.held, 1)
  assert.deepEqual(back.held, { row: 2, lock: -1 })
  assert.equal(back.shown, 2, 'snapping back lands on its middle too')
})

void test('once the scroll reaches the row it strains on past it as before', () => {
  const landed = detent(3, { row: 3, lock: 1 }, 1)
  assert.deepEqual(landed.held, on(3))
  const past = detent(3.2, landed.held, 1)
  assert.ok(past.shown > 3 && past.shown < 3.1, `${past.shown}`)
  const backAgain = detent(2.8, landed.held, 1)
  assert.ok(backAgain.shown < 3 && backAgain.shown > 2.9, `${backAgain.shown}`)
})

void test('a fast scroll wears the hold away, so the wheel follows it without a jump', () => {
  assert.equal(holdAt(0), 1)
  assert.equal(holdAt(3), 1)
  assert.equal(holdAt(10), 0)
  assert.ok(holdAt(6.5) > 0.4 && holdAt(6.5) < 0.6)
  for (const scroll of [2.1, 2.5, 2.59, 2.61, 3.4]) {
    const next = detent(scroll, on(2), 0)
    assert.equal(next.shown, scroll)
    // Letting go then is no step at all, so no snap trails the scroll.
    assert.equal(heldOn(scroll, on(2), 0) - next.shown, 0)
  }
})

// The wheel's motion, driven the way picker-wheels.ts drives it: scroll and wheel events, each
// followed by a frame, 60 frames a second, on a list of five rows.
const frameMs = 1000 / 60
const context: WheelContext = { reduceMotion: false, lastRow: 4, scrollEnd: true }

function wheel(row = 0, given: Partial<WheelContext> = {}) {
  const motion: WheelMotion = wheelMotion()
  const with_ = { ...context, ...given }
  let at = 1000
  let top = row
  const clicks: { row: number; live: boolean }[] = []
  const leans: { at: number; rows: number; quick: boolean }[] = []
  const lands: number[] = []
  const take = (out: WheelOutput) => {
    if (out.click) clicks.push({ row: out.click.row, live: out.click.live })
    if (out.lean) leans.push({ at, ...out.lean })
    if (out.land !== undefined) lands.push(out.land)
  }
  const send = (input: WheelInput) => take(advance(motion, input, with_))
  const frame = () => send({ kind: 'frame', at })
  const self = {
    motion,
    clicks,
    leans,
    lands,
    /** The lean last asked for, in rows. */
    get lean() {
      return leans.at(-1)?.rows ?? 0
    },
    /** Scrolls to `to` rows, one scroll event a frame. */
    scrollTo(to: number) {
      top = to
      send({ kind: 'scroll', at, top, endRow: with_.lastRow, shown: motion.target, velocity: 0 })
      frame()
    },
    /** Scrolls at `speeds` rows a second, one frame each. */
    drag(speeds: readonly number[]) {
      for (const speed of speeds) {
        at += frameMs
        self.scrollTo(top + speed / 60)
      }
    },
    /** Frames with no scroll, for `ms`. */
    wait(ms: number) {
      for (let end = at + ms; at < end;) {
        at += frameMs
        frame()
      }
    },
    /** The browser's scroll ends. */
    end() {
      send({ kind: 'scrollend', at, top })
      frame()
    },
    /** Wheel events past the first row, `sizes` in px, 8 ms apart, a row being 100 px. */
    push(sizes: readonly number[]) {
      for (const pixels of sizes) {
        at += 8
        send({ kind: 'wheel', at, way: -1, pixels, rows: pixels / 100, atEnd: true })
        frame()
      }
    },
  }
  return self
}
const times = (count: number, speed: number) => Array.from({ length: count }, () => speed)
/** Momentum's wheel events: from `from` px, each `decay` of the one before, for `count`. */
const momentum = (from: number, decay: number, count: number) =>
  Array.from({ length: count }, (_, i) => Math.max(from * decay ** i, 1))

void test('a slow drag strains the wheel and leans the popover, then clicks on to the next row once', () => {
  const w = wheel(2)
  w.drag(times(33, 1)) // 0.55 of a row at a row a second
  assert.deepEqual(w.clicks, [])
  const shown = w.motion.target - 2
  assert.ok(shown > 0.1 && shown < 0.15, `strained to ${shown}`)
  assert.ok(w.lean > 0.12 && w.lean < 0.15, `leans ${w.lean} rows`)
  w.drag(times(4, 1))
  assert.deepEqual(w.clicks, [{ row: 3, live: true }], 'one click, and it picks there and then')
  assert.equal(w.motion.target, 3, 'right on the next row')
  assert.equal(w.lean, 0, 'the popover springs back')
  assert.equal(w.leans.at(-1)?.quick, true, 'on the quicker spring')
  assert.ok(
    w.leans.slice(0, 33).every((lean) => !lean.quick),
    'the strain’s lean on the slower one',
  )
})

void test('a slow scroll whose speed hovers where the hold wears away still clicks once a row', () => {
  const w = wheel(1)
  w.drag(Array.from({ length: 50 }, (_, i) => (i % 2 ? 2.4 : 3.6)))
  assert.deepEqual(
    w.clicks.map((click) => click.row),
    [2, 3],
  )
})

void test('a flick rolls straight through the rows, picking none of them on the way', () => {
  const w = wheel(0)
  w.drag(times(12, 15))
  assert.ok(Math.abs(w.motion.target - w.motion.raw) < 0.02, 'the wheel follows its scroll')
  assert.ok(w.clicks.length >= 2 && w.clicks.every((click) => !click.live))
  assert.ok(w.lean > 0.1 && w.leans.at(-1)?.quick, 'it leans on the quicker spring')
})

void test('a flick’s lean springs home as soon as the hold takes over, and stays home', () => {
  const w = wheel(0)
  w.drag(Array.from({ length: 60 }, (_, i) => 12 * 0.95 ** i).filter((v) => v > 0.5))
  const slowed = w.leans.findIndex((lean, i) => i > 0 && lean.rows === 0)
  assert.ok(slowed > 0, 'it went home')
  assert.ok(
    w.leans.slice(slowed).every((lean) => lean.rows === 0 && lean.quick),
    'on the quicker spring, and the momentum’s last clicks don’t lean it again',
  )
})

void test('a wheel a slow drag clicked on stays on its row while the browser’s snap brings the scroll', () => {
  const w = wheel(2)
  w.drag(times(36, 1))
  assert.equal(w.motion.held.row, 3)
  // The fingers lift, and the snap carries the scroll the rest of the way, quickly.
  w.drag(times(2, 8))
  assert.ok(w.motion.raw < 3)
  assert.equal(w.motion.target, 3, 'no slipping back toward the scroll')
})

void test('a fast drag that stops is held again once the scroll has stalled', () => {
  const w = wheel(1)
  w.drag(times(4, 6))
  w.drag(times(4, 0)) // the same place, as fingers resting send nothing new
  w.wait(100)
  const off = w.motion.raw - 1
  assert.equal(w.motion.target, heldOn(w.motion.raw, { row: 1, lock: 0 }, 1))
  assert.ok(off > 0.2 && w.lean > 0 && w.lean < off, `strains ${w.lean} rows at ${off} off`)
})

void test('the scroll ends on a row, and the turn lands there', () => {
  const w = wheel(2)
  w.drag(times(6, 1))
  w.scrollTo(2)
  w.end()
  assert.deepEqual(w.lands, [2])
  assert.equal(w.lean, 0)
  assert.equal(isActive(w.motion), false)
})

void test('without scrollend, a scroll still for long enough ends', () => {
  const w = wheel(2, { scrollEnd: false })
  w.drag(times(6, 1))
  w.wait(100)
  assert.deepEqual(w.lands, [])
  w.wait(40)
  assert.deepEqual(w.lands, [2])
})

void test('fingers pushing past an end lean the popover by how far, hold, then spring back', () => {
  const w = wheel(0)
  w.push(times(40, 8))
  const held = w.lean
  assert.ok(held < -0.15 && held > -detentTuning.reach, `leans ${held} rows`)
  assert.ok(w.leans.every((lean) => !lean.quick))
  w.wait(100)
  assert.equal(w.lean, held, 'held while the stream may go on')
  w.wait(60)
  assert.equal(w.lean, 0, 'springs back once it has stopped')
  assert.equal(w.leans.at(-1)?.quick, true, 'on the quicker spring')
})

void test('momentum past an end bumps the popover once and springs straight back', () => {
  const w = wheel(0)
  w.push(momentum(60, 0.94, 150))
  // Its first few events are fingers still, until its deltas have faded.
  const bumps = w.leans.filter((lean) => lean.quick && lean.rows !== 0)
  assert.equal(bumps.length, 1, 'one bump')
  assert.ok(bumps[0].rows < -0.1)
  const after = w.leans.slice(w.leans.indexOf(bumps[0]) + 1)
  assert.deepEqual(after, [{ at: after[0]?.at, rows: 0, quick: true }], 'the rest let by')
  assert.ok(after[0].at - bumps[0].at <= 150 + 20, 'back after the bump')
})

void test('flick after flick at an end bumps it each time', () => {
  const w = wheel(0)
  for (let flick = 0; flick < 3; flick++) w.push([6, 12, 20, 30, 40, ...momentum(40, 0.95, 90)])
  assert.equal(w.leans.filter((lean) => lean.rows < 0 && lean.quick).length, 3)
})

void test('iOS’s stretch past the first row leans the popover, with no row before it and no click', () => {
  const w = wheel(0)
  for (const top of [-0.2, -0.5, -0.9, -0.5, -0.2, 0]) w.scrollTo(top)
  assert.deepEqual(w.clicks, [])
  assert.equal(w.motion.held.row, 0)
  assert.ok(Math.min(...w.leans.map((lean) => lean.rows)) < -0.1)
  assert.equal(w.lean, 0)
})

void test('with reduced motion the wheel follows its scroll and nothing leans past an end', () => {
  const w = wheel(2, { reduceMotion: true })
  w.drag(times(20, 1))
  assert.ok(Math.abs(w.motion.target - w.motion.raw) < 1e-9)
  const before = w.leans.length
  w.push(times(10, 8))
  assert.ok(w.leans.slice(before).every((lean) => lean.rows === 0))
})
