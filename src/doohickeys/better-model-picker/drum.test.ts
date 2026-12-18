import { strict as assert } from 'node:assert'
import { test } from 'node:test'

import {
  angleAt,
  drumReach,
  drumScale,
  drumY,
  horizon,
  rimLean,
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

void test('the rim’s lens bends a line in and back out in one smooth curve', () => {
  const lines = scanlines(400, 40, 14, 0.05, 0.6)
  // The middle is outside the rim's band: no lens there.
  assert.equal(lines.edge[200], 0)
  assert.equal(lines.lens[200], 1)
  // Through the bottom band, the line's scale on screen (the drum's and the lens's together)
  // falls, turns once, and rises to the edge: no wobble.
  const net: number[] = []
  for (let line = 200; line < 400; line++)
    if (lines.edge[line] > 0) net.push(lines.scale[line] * lines.lens[line])
  const steps = net.slice(1).map((value, index) => Math.sign(value - net[index]))
  const turns = steps.slice(1).filter((step, index) => step !== steps[index])
  assert.equal(turns.length, 1)
  assert.ok(net.at(-1)! > Math.min(...net))
  // At its most, the lens leans the line in by `lean` of the band's inner side's scale.
  close(Math.min(...net) / net[0], 0.95, 0.005)
  close(rimLean(0, 0.05, 0.05, 0.6), 1)
  close(rimLean(0.6, 0.05, 0.05, 0.6), 0.95)
})
