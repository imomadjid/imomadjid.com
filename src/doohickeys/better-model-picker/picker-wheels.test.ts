import { strict as assert } from 'node:assert'
import { test } from 'node:test'

import { widthAt } from '#/doohickeys/better-model-picker/picker-wheels'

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
