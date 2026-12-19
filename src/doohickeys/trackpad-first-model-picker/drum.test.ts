import { strict as assert } from 'node:assert'
import { test } from 'node:test'

import {
  angleAt,
  drumReach,
  drumScale,
  drumY,
  horizon,
  glassPull,
  glassReach,
  scanlines,
} from '#/doohickeys/trackpad-first-model-picker/drum'

const close = (actual: number, expected: number, within = 1e-9) =>
  assert.ok(Math.abs(actual - expected) <= within, `${actual} is not ${expected}`)

void test('the drum faces the camera at full size and shrinks as it rolls away', () => {
  assert.equal(drumScale(0), 1)
  assert.ok(drumScale(1) < 1)
  assert.equal(drumY(0), 0)
})

void test('the drum shows nothing past where the camera’s view grazes it', () => {
  assert.ok(drumY(horizon) > drumY(horizon - 0.05))
  assert.ok(drumY(horizon) > drumY(horizon + 0.05))
})

void test('the drum finds the angle that shows at a height', () => {
  for (const angle of [-1.2, -0.4, 0, 0.3, 1.1]) close(angleAt(drumY(angle)), angle)
  close(angleAt(drumReach * 2), horizon)
})

void test('the drum’s lines run down its surface, squashed and dimmed toward the edges', () => {
  const lines = scanlines(80, 40)
  for (let line = 1; line < 80; line++) assert.ok(lines.arc[line] > lines.arc[line - 1])
  // Near the middle a line of the screen is a line of the surface; at the edges, several.
  close(lines.squash[40], 1, 0.05)
  assert.ok(lines.squash[0] > 3)
  assert.ok(lines.light[40] > 0.99)
  assert.ok(lines.light[0] < 0.25)
  // The drum is symmetrical about its middle.
  close(lines.arc[0], -lines.arc[79])
})

void test('the glass’s bevel pulls as the live glass’s fitted one does', () => {
  // The fitted knots: 22.9 pt at the edge, 4.95 pt 6 pt in, nothing from 14 pt in.
  close(glassPull(0), 22.9)
  close(glassPull(6), 4.95)
  assert.equal(glassReach, 14)
  assert.equal(glassPull(14), 0)
  assert.equal(glassPull(20), 0)
  // It falls smoothly all the way in, so the bevel has no seams.
  let last = glassPull(0)
  for (let d = 0.1; d < 14; d += 0.1) {
    const pull = glassPull(d)
    assert.ok(pull <= last + 1e-9)
    assert.ok(last - pull < 1)
    last = pull
  }
  // Its outer part folds over: a point there shows the drum from further in than one inside it.
  assert.ok(0 + glassPull(0) > 4 + glassPull(4))
  assert.ok(12 + glassPull(12) > 8 + glassPull(8))
})
