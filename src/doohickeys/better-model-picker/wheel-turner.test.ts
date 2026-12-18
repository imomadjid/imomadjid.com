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

void test('a momentum dying past an end lets go of the wheel, and the rest of it is ignored', () => {
  const { position, send } = wheelFrom(3.5)
  send([20, 30, 40, 40, 35, 30, 25])
  const stretched = position.get()
  assert.ok(stretched > 4, `the wheel was not stretched past its last row: ${stretched}`)
  send([20, 15, 10, 5])
  assert.ok(position.get() <= stretched, 'the dying tail pulled the wheel further out')
})

void test('fingers dragging past an end, their deltas wobbling, keep hold of the wheel', () => {
  const { position, send } = wheelFrom(3.8)
  let last = position.get()
  for (const delta of [10, 12, 10, 8, 10, 12, 10, 8, 10, 12, 10, 8, 12]) {
    send([delta])
    // Each delta moves it on: once the wheel has let go, the deltas that follow are ignored.
    assert.ok(
      position.get() > last,
      `the wheel let go under a finger still dragging it, at ${last}`,
    )
    last = position.get()
  }
})
