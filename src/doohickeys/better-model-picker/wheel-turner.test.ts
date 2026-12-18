import { strict as assert } from 'node:assert'
import { test } from 'node:test'

import { motionValue } from 'motion'

import { WheelTurner } from '#/doohickeys/better-model-picker/wheel-physics'

const pitch = 50

// The turner times its landing with the window's timers, which Bun keeps on the global.
if (!('window' in globalThis)) Object.assign(globalThis, { window: globalThis })

/** A wheel of five rows from `start`, and a way to send it trackpad deltas a frame apart. */
const wheelFrom = (start: number) => {
  const position = motionValue(start)
  const turner = new WheelTurner({
    position,
    count: () => 5,
    pitch: () => pitch,
    reduceMotion: () => false,
    onSettle: () => {},
    onTurning: () => {},
  })
  let time = 0
  const send = (deltas: number[]) => {
    for (const deltaY of deltas) {
      time += 16
      turner.wheel({ deltaY, deltaMode: 0, timeStamp: time })
    }
  }
  return { position, send }
}

void test('a scroll that reaches past an end stops at the end row, and the rest of it does nothing', () => {
  const { position, send } = wheelFrom(3.5)
  send([20, 30, 40])
  assert.equal(position.get(), 4)
  // A momentum's tail, its deltas not shrinking evenly, as a trackpad's don't.
  send([40, 35, 38, 30, 33, 25, 28, 20, 22, 15, 18, 10])
  assert.equal(position.get(), 4)
})

void test('a scroll back catches a wheel that bumped into an end', () => {
  const { position, send } = wheelFrom(3.5)
  send([20, 30, 40])
  send([-20])
  assert.ok(position.get() < 4, 'the scroll back did nothing')
})
