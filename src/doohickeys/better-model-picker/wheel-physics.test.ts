import { strict as assert } from 'node:assert'
import { test } from 'node:test'

import { spring } from 'motion'

import {
  banded,
  bandReach,
  isNotch,
  land,
  rubberBand,
  seated,
  snap,
  unband,
  unbanded,
  wheelPixels,
} from '#/doohickeys/better-model-picker/wheel-physics'
import type { SpringConfig } from '#/lib/transition'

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

void test('a wheel seats on its row, whatever speed it carries in, passing it by its bounce at most', () => {
  // A row is about 50 px. `land` (`.snappy`) passes by under 1.5 px, and `snap`, with no bounce,
  // never.
  const most = new Map<SpringConfig, number>([
    [land, 0.03],
    [snap, 1e-3],
  ])
  for (const [config, within] of most) {
    for (let from = -1; from <= 1; from += 0.05) {
      if (Math.abs(from) < 1e-9) continue
      for (let velocity = -30; velocity <= 30; velocity += 0.5) {
        const { velocity: carried, ...rest } = seated(config, from, 0, velocity)
        const landing = spring({ ...rest, keyframes: [from, 0], velocity: carried })
        for (let t = 0; t < 2000; t += 4) {
          const past = -landing.next(t).value * Math.sign(from)
          assert.ok(past < within, `from ${from} at ${velocity} rows/s passed its row by ${past}`)
        }
      }
    }
  }
  // Speed away from the row, or a slow landing, is its own.
  assert.equal(seated(land, -0.5, 0, -4).velocity, -4)
  assert.equal(seated(land, -0.5, 0, 1).velocity, 1)
})
