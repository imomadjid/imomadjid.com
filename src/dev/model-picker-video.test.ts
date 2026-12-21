import assert from 'node:assert/strict'
import { test } from 'node:test'

import { movePoint } from '#/doohickeys/model-picker/pointer-path'

import { steps, timeline, turnLength, turnPath } from './model-picker-video'

const close = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-6)

void test('a move starts where the pointer is and lands on its target', () => {
  const from = { x: 400, y: 450 }
  const to = { x: 250, y: 270 }
  for (const reach of [
    { bow: 0.12, overshoot: 4 },
    { bow: -0.2, overshoot: 0 },
  ]) {
    assert.deepEqual(movePoint(from, to, 0, reach), from)
    const end = movePoint(from, to, 1, reach)
    close(end.x, to.x)
    close(end.y, to.y)
  }
})

void test('each turn ends on its row when its time is up', () => {
  for (const step of steps) {
    if (step.kind !== 'turn') continue
    const end = turnPath(step.gesture, 2)(turnLength(step.gesture) + 1)
    assert.equal(end.done, true)
    assert.equal(end.top, step.gesture.kind === 'push' ? 2 : 2 + step.gesture.rows)
  }
})

void test('the loop starts and ends at rest with the pointer home, in 8 to 15 seconds', () => {
  assert.equal(steps[0].kind, 'rest')
  assert.equal(steps.at(-1)?.kind, 'rest')
  const lastMove = steps.filter((step) => step.kind === 'move').at(-1)
  assert.equal(lastMove?.kind === 'move' && lastMove.to.at, 'home')
  const { length } = timeline()
  assert.ok(length > 8000 && length < 15000)
})
