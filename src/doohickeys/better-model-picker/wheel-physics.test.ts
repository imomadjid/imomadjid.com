import { strict as assert } from 'node:assert'
import { test } from 'node:test'

import {
  banded,
  bandReach,
  held,
  isNotch,
  rubberBand,
  unband,
  unbanded,
  velocityOver,
  wheelPixels,
} from '#/doohickeys/better-model-picker/wheel-physics'

const close = (actual: number, expected: number, within = 1e-9) =>
  assert.ok(Math.abs(actual - expected) <= within, `${actual} is not ${expected}`)

void test('the rubber band gives less the further it is pulled and never reaches a row', () => {
  assert.equal(rubberBand(0), 0)
  close(rubberBand(1), 0.3548, 1e-4)
  assert.ok(rubberBand(2) - rubberBand(1) < rubberBand(1))
  assert.ok(rubberBand(1000) < bandReach)
})

void test('the rubber band turns round exactly', () => {
  for (const x of [0, 0.2, 1, 3]) close(unband(rubberBand(x)), x)
  for (const raw of [-2, -0.3, 0, 2.5, 4, 5.7]) close(unbanded(banded(raw, 5), 5), raw)
})

void test('within its rows a wheel follows the scroll exactly', () => {
  assert.equal(banded(2.4, 5), 2.4)
  close(banded(-1, 5), -rubberBand(1))
  close(banded(5, 5), 4 + rubberBand(1))
})

void test('a wheel held on its row gives like a rubber band, less the further it is pulled', () => {
  close(held(0), 0)
  close(held(-0.3), -held(0.3))
  for (let d = 0; d < 0.4; d += 0.01) assert.ok(held(d + 0.01) > held(d))
  // Just short of breaking away, it shows well short of halfway to the next row.
  assert.ok(held(0.39) < 0.12, `${held(0.39)}`)
  assert.ok(held(10) < 0.25)
})

void test('a notch is a delta in lines or pages, or a big one in whole notches of 120', () => {
  assert.equal(isNotch({ deltaMode: 1, deltaY: 3 }), true)
  assert.equal(isNotch({ deltaMode: 0, deltaY: 100, wheelDeltaY: -120 }), true)
  assert.equal(isNotch({ deltaMode: 0, deltaY: 4, wheelDeltaY: -12 }), false)
  assert.equal(isNotch({ deltaMode: 0, deltaY: 40, wheelDeltaY: -120 }), false)
  assert.equal(isNotch({ deltaMode: 0, deltaY: 60, wheelDeltaY: -180 }), false)
})

void test('deltas in lines and pages turn into pixels', () => {
  assert.equal(wheelPixels({ deltaMode: 0, deltaY: 7 }, 100), 7)
  assert.equal(wheelPixels({ deltaMode: 1, deltaY: 3 }, 100), 48)
  assert.equal(wheelPixels({ deltaMode: 2, deltaY: 1 }, 100), 100)
})

void test('the speed counts the pause after the last delta', () => {
  const samples = [
    { time: 0, rows: 0.5 },
    { time: 50, rows: 0.5 },
    { time: 90, rows: 0.5 },
  ]
  close(velocityOver(samples, 95), 15)
  close(velocityOver(samples, 160), 5)
  assert.equal(velocityOver(samples, 300), 0)
})
