import { strict as assert } from 'node:assert'
import { test } from 'node:test'

import {
  angleAt,
  drumReach,
  drumScale,
  drumY,
  horizon,
  scanlines,
} from '#/doohickeys/better-model-picker/drum'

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

void test('the rim’s lens leaves the middle alone and pulls toward it at the edges', () => {
  const lines = scanlines(80, 40, 14, 4)
  // The middle is outside the rim's band: no lens there.
  assert.equal(lines.edge[40], 0)
  close(lines.lensY[40], lines.y[40])
  // At the edges the line shows from nearer the middle, magnified.
  assert.ok(lines.edge[0] > 0.9)
  assert.ok(lines.lensY[0] > lines.y[0])
  assert.ok(lines.lensY[79] < lines.y[79])
  assert.ok(lines.lensStretch[0] < 1)
})
