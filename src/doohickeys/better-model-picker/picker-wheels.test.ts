import { strict as assert } from 'node:assert'
import { test } from 'node:test'

import { endSlack, shownAt, widthAt } from '#/doohickeys/better-model-picker/picker-wheels'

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

void test('within its rows a wheel shows where its scroller is, past the slack before them', () => {
  assert.equal(shownAt(endSlack, 5), 0)
  assert.equal(shownAt(endSlack + 2.5, 5), 2.5)
  assert.equal(shownAt(endSlack + 4, 5), 4)
})

void test('past an end a wheel gives less the further it goes, up to half a row', () => {
  const past = (scroll: number) => 4 - shownAt(endSlack + 4 + scroll, 5)
  const before = (scroll: number) => shownAt(endSlack - scroll, 5)
  for (const at of [past, before]) {
    const quarter = -at(endSlack / 4)
    const half = -at(endSlack / 2)
    assert.ok(quarter > 0 && half > quarter)
    assert.ok(half - quarter < quarter, 'the second quarter gave as much as the first')
    assert.equal(-at(endSlack), 0.5)
    assert.equal(-at(endSlack * 3), 0.5)
  }
})
