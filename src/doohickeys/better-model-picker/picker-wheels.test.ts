import { strict as assert } from 'node:assert'
import { test } from 'node:test'

import { detent, heldOn, holdAt, widthAt } from '#/doohickeys/better-model-picker/picker-wheels'

void test('a wheel is as wide as its row at rest, and goes between two rows as it turns', () => {
  const rows = [40, 100, 60]
  assert.equal(widthAt(rows, 1), 100)
  // Half way from the long row to the short one, half way between their widths.
  assert.equal(widthAt(rows, 1.5), 80)
  assert.equal(widthAt(rows, 0.25), 55)
})

void test('a wheel stretched past an end keeps its end row’s width', () => {
  assert.equal(widthAt([40, 100], -0.4), 40)
  assert.equal(widthAt([40, 100], 1.3), 100)
})

void test('a wheel with no rows takes no room', () => {
  assert.equal(widthAt([], 0), 0)
})

void test('a wheel held on its row moves less than its scroll, more slowly the further off', () => {
  const at = (off: number) => detent(2 + off, 2, 1).shown - 2
  assert.equal(at(0), 0)
  let was = 0
  for (const off of [0.1, 0.2, 0.3, 0.4, 0.5, 0.57]) {
    const now = at(off)
    assert.ok(now > was && now < off * 0.5, `${off} shows ${now}`)
    assert.ok(now - was < 0.1 * 0.45 + 1e-9, 'each step moves it less than the first')
    was = now
  }
  assert.equal(detent(1.6, 2, 1).row, 2, 'going back holds the same')
})

void test('past the breakaway the hold lets go to the next row, which holds it from that side', () => {
  const before = detent(2.57, 2, 1)
  const after = detent(2.6, 2, 1)
  assert.equal(before.row, 2)
  assert.equal(after.row, 3)
  assert.ok(after.shown < 3 && after.shown > 2.8, `${after.shown}`)
  assert.ok(after.shown - before.shown > 0.6, 'it snaps most of a row')
  // Coming back a little doesn't let go again: no flicker about the snap's midpoint.
  assert.equal(detent(2.47, 3, 1).row, 3)
  assert.equal(detent(2.4, 3, 1).row, 2)
})

void test('a fast scroll wears the hold away, so the wheel follows it without a jump', () => {
  assert.equal(holdAt(0), 1)
  assert.equal(holdAt(3), 1)
  assert.equal(holdAt(10), 0)
  assert.ok(holdAt(6.5) > 0.4 && holdAt(6.5) < 0.6)
  for (const scroll of [2.1, 2.5, 2.59, 2.61, 3.4]) {
    assert.equal(detent(scroll, 2, 0).shown, scroll)
    // Letting go then is no step at all, so no snap trails the scroll.
    assert.equal(heldOn(scroll, 2, 0) - detent(scroll, 2, 0).shown, 0)
  }
})
