import { strict as assert } from 'node:assert'
import { test } from 'node:test'

import { skipsFrame } from './ambient-pace'

const intervals = [4.17, 6.94, 8.33, 11.1, 16.7]

/** Frames drawn in ten seconds on a display with `interval` milliseconds between frames. */
function drawnPerSecond(interval: number, lively: boolean) {
  const seconds = 10
  let drawn = 0
  let last = Number.NEGATIVE_INFINITY
  for (let frame = 0; frame * interval < seconds * 1000; frame += 1) {
    const now = frame * interval
    if (skipsFrame(now - last, lively)) continue
    last = now
    drawn += 1
  }
  return drawn / seconds
}

void test('only a frame of the drift alone, close behind the last, is skipped', () => {
  assert.deepEqual(
    intervals.map((interval) => skipsFrame(interval, false)),
    [true, true, true, false, false],
  )
  assert.ok(intervals.every((interval) => !skipsFrame(interval, true)))
})

void test('the drift settles at a steady rate on each display', () => {
  const rates = intervals.map((interval) => Math.round(drawnPerSecond(interval, false)))
  // 240 and 144 Hz draw every third and second frame, 120 Hz every second, 90 and 60 Hz all.
  assert.deepEqual(rates, [80, 72, 60, 90, 60])
})

void test('anything else moving draws every frame', () => {
  const rates = intervals.map((interval) => Math.round(drawnPerSecond(interval, true)))
  assert.deepEqual(rates, [240, 144, 120, 90, 60])
})
