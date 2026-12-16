import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { arrivesWith, chargeAt, freshInk, percentOf, turn } from './type-glow'

void describe('the glowing ink', () => {
  void test('holds the charge it arrived with until the wall is known', () => {
    assert.equal(chargeAt(freshInk(), 60_000), arrivesWith)
  })

  void test('charges on the light wall, quickly and then a trickle', () => {
    const ink = turn(freshInk(), false, 0)
    assert.ok(chargeAt(ink, 4000) > 0.6)
    assert.ok(chargeAt(ink, 10_000) > 0.8)
    assert.ok(chargeAt(ink, 60_000) <= 1)
  })

  void test('spends its glow on the dark wall, never below a faint floor', () => {
    const full = { level: 1, at: 0, dark: true, started: true }
    assert.ok(Math.abs(chargeAt(full, 12_000) - 0.5) < 1e-9)
    assert.equal(chargeAt(full, 600_000), 0.3)
  })

  void test('carries the charge across a turn of the wall', () => {
    const lit = turn(freshInk(), false, 0)
    const dark = turn(lit, true, 5000)
    assert.ok(Math.abs(chargeAt(dark, 5000) - chargeAt(lit, 5000)) < 1e-9)
  })

  void test('reads as a whole percentage', () => {
    assert.equal(percentOf(0.426), 43)
    assert.equal(percentOf(1.2), 100)
    assert.equal(percentOf(-1), 0)
  })
})
