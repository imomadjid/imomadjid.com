import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { logoStrokes } from './work-logo-strokes'
import { pillSketch, wobbleLine } from './work-sketch'
import { along, timelineDrawing, trackOf } from './work-timeline'
import type { WordBox } from './work-timeline'

const numbers = (d: string) => [...d.matchAll(/-?\d+(?:\.\d+)?/g)].map(Number)

void describe('pillSketch', () => {
  void test('draws the same pill the same way every time', () => {
    assert.deepEqual(pillSketch('docdraft', 102, 28, 3), pillSketch('docdraft', 102, 28, 3))
    assert.notDeepEqual(pillSketch('docdraft', 102, 28, 3), pillSketch('docdraft', 102, 28, 4))
  })

  void test('traces every stroke of the logo, inside the logo’s box', () => {
    for (const company of ['docdraft', 'meetingAi', 'apple'] as const) {
      assert.equal(pillSketch(company, 120, 28, 11).logo.length, logoStrokes[company].length)
      for (const stroke of logoStrokes[company]) {
        assert.equal(stroke.length % 2, 0)
        for (const value of stroke) assert.ok(value >= 0 && value <= 16.01, `${company}: ${value}`)
      }
    }
  })

  void test('keeps the outline round the pill', () => {
    const xs = numbers(pillSketch('apple', 200, 28, 23).outline[0]).filter((_, i) => i % 2 === 0)
    assert.ok(Math.min(...xs) > -4)
    assert.ok(Math.max(...xs) < 204)
  })
})

void test('a wobbling line starts and ends near its ends, and wavers between', () => {
  const values = numbers(wobbleLine([0, 10], [100, 10], 5, 2))
  const ys = values.filter((_, index) => index % 2 === 1)
  assert.ok(Math.abs(values[0]) <= 0.6)
  assert.ok(Math.abs((values.at(-2) ?? 0) - 100) <= 0.6)
  assert.ok(Math.abs(ys[0] - 10) <= 0.6 && Math.abs((ys.at(-1) ?? 0) - 10) <= 0.6)
  assert.ok(Math.max(...ys.map((y) => Math.abs(y - 10))) <= 3)
})

void describe('the timeline', () => {
  const word = (left: number, right: number, baseline: number): WordBox => ({
    left,
    right,
    baseline,
    size: 16,
  })

  void test('runs as one line under words that share one', () => {
    const words = [word(0, 50, 20), word(60, 110, 20), word(150, 190, 20)] as const
    const track = trackOf(words)
    assert.equal(track.oneLine, true)
    assert.equal(track.runs.length, 1)
    assert.equal(track.length, 191)
    assert.equal(timelineDrawing(words).segments.length, 3)
  })

  void test('runs under each word, end to end, when they wrap', () => {
    const words = [word(300, 350, 20), word(0, 50, 49), word(90, 130, 49)] as const
    const track = trackOf(words)
    assert.equal(track.oneLine, false)
    assert.deepEqual(
      track.runs.map((run) => run.start),
      [0, 50, 100],
    )
    // A letter of the second row is found on its own row, not the first.
    assert.equal(along(track, 10, 49 + 16 * 0.42), 60)
  })
})
