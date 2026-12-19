import { strict as assert } from 'node:assert'
import { test } from 'node:test'

import { gesturePath, planGesture } from '#/doohickeys/model-picker/demo'
import type { WheelKey } from '#/doohickeys/model-picker/picker-wheels'

// A seeded generator, so each run plans the same gestures.
const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) % 2 ** 32
  return seed / 2 ** 32
}

const lastRows = { lab: 2, tier: 4, version: 7, effort: 4 } satisfies Record<WheelKey, number>

void test('the demo turns only wheels with room, within their rows', () => {
  const random = seeded(7)
  for (let run = 0; run < 2000; run++) {
    const rows = {
      lab: Math.floor(random() * 3),
      tier: Math.floor(random() * 5),
      version: Math.floor(random() * 8),
      effort: Math.floor(random() * 5),
    } satisfies Record<WheelKey, number>
    const gesture = planGesture(
      (key) => rows[key],
      (key) => lastRows[key],
      random,
    )
    assert.ok(gesture)
    const to = rows[gesture.key] + gesture.rows
    assert.notEqual(gesture.rows, 0)
    assert.ok(to >= 0 && to <= lastRows[gesture.key])
    if (gesture.kind === 'flick') assert.ok(Math.abs(gesture.rows) >= 2)
    else assert.ok(gesture.speed >= 0.8 && gesture.speed <= 2.4)
  }
})

void test('the demo plans nothing when every wheel has one row', () => {
  assert.equal(
    planGesture(
      () => 0,
      () => 0,
      seeded(1),
    ),
    null,
  )
})

void test('a demo drag feints the way it goes, then ends exactly on its row', () => {
  const path = gesturePath({ key: 'tier', kind: 'drag', rows: 1, speed: 1, feint: 0.3 }, 2)
  assert.equal(path(0).top, 2)
  assert.ok(path(300).top > 2 && path(300).top < 2.31)
  assert.deepEqual(path(60_000), { top: 3, done: true })
})

void test('a demo flick runs off fast, slows, and ends exactly on its row', () => {
  const path = gesturePath({ key: 'effort', kind: 'flick', rows: -3, tau: 0.3 }, 4)
  const early = 4 - path(100).top
  const late = path(500).top - path(600).top
  assert.ok(early > 0.5)
  assert.ok(late < early)
  assert.deepEqual(path(60_000), { top: 1, done: true })
})
